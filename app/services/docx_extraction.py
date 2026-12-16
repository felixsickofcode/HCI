"""Import Word's semantic blocks without OCR or a Word/LibreOffice process."""
from __future__ import annotations

import base64
import io
import re
import zipfile
import zlib

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table, _Cell
from docx.text.paragraph import Paragraph
from lxml import etree
from PIL import Image, UnidentifiedImageError

from app.core.exceptions import FileTooLargeError, TextExtractionError, UnsupportedFileTypeError
from app.services.text_blocks import TextBlock, normalize_source_text

MAX_PACKAGE_FILES = 2048
MAX_EXPANDED_BYTES = 50 * 1024 * 1024
MAX_TEXT_CHARS = 200_000
MAX_BLOCKS = 5000
MAX_TABLE_CELLS = 20_000
MAX_IMAGES = 30
MAX_IMAGE_PIXELS = 20_000_000
MAX_IMAGE_OUTPUT_BYTES = 12 * 1024 * 1024
WORD_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'


def _validate_package(data: bytes) -> None:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as package:
            entries = package.infolist()
            if len(entries) > MAX_PACKAGE_FILES or sum(e.file_size for e in entries) > MAX_EXPANDED_BYTES:
                raise FileTooLargeError('Tài liệu Word quá lớn sau khi giải nén (tối đa 50 MB hoặc 2048 thành phần).')
            names = [entry.filename for entry in entries]
            if len(set(names)) != len(names):
                raise TextExtractionError('Tệp DOCX có thành phần trùng tên, không thể đọc an toàn.')
            if not {'[Content_Types].xml', '_rels/.rels', 'word/document.xml'}.issubset(names):
                raise UnsupportedFileTypeError('Tệp không phải tài liệu Word DOCX hợp lệ.')
            if any(entry.flag_bits & 1 for entry in entries):
                raise TextExtractionError('Tệp DOCX được mã hóa. Hãy bỏ mật khẩu rồi thử lại.')
            # Validate all XML before handing the package to the Office parser.
            # Never expand entities or retrieve external resources.
            content_types = None
            for entry in entries:
                if entry.filename.endswith(('.xml', '.rels')):
                    xml = package.read(entry)
                    root = etree.fromstring(xml, etree.XMLParser(resolve_entities=False, no_network=True))
                    if root.getroottree().docinfo.doctype:
                        raise TextExtractionError('Tệp DOCX có khai báo XML không được hỗ trợ.')
                    if entry.filename == '[Content_Types].xml':
                        content_types = root
            if content_types is None or not any(
                node.get('PartName') == '/word/document.xml' and node.get('ContentType') == WORD_CONTENT_TYPE
                for node in content_types
            ):
                raise UnsupportedFileTypeError('Chỉ hỗ trợ tài liệu Word .docx; hãy lưu .doc/.docm thành .docx trước.')
    except (zipfile.BadZipFile, etree.XMLSyntaxError, KeyError, OSError, RuntimeError, NotImplementedError, EOFError, zlib.error):
        raise TextExtractionError('Tệp DOCX bị hỏng hoặc không đọc được. Hãy mở và lưu lại bằng Word.') from None


def _blocks_in(element, parent):
    """Also handle block content controls and the final view of tracked changes."""
    for child in element:
        if child.tag == qn('w:p'):
            yield Paragraph(child, parent)
        elif child.tag == qn('w:tbl'):
            yield Table(child, parent)
        elif child.tag in {qn('w:sdt'), qn('w:sdtContent'), qn('w:ins'), qn('w:moveTo'), qn('w:customXml')}:
            yield from _blocks_in(child, parent)


def _style_chain(paragraph: Paragraph):
    style = paragraph.style
    seen = set()
    while style is not None and style.style_id not in seen:
        seen.add(style.style_id)
        yield style
        style = style.base_style


class _Importer:
    def __init__(self, document):
        self.document = document
        self.blocks: list[TextBlock] = []
        self.warnings: list[str] = []
        self.char_count = 0
        self.image_count = 0
        self.image_bytes = 0
        self.cell_count = 0

    def warn(self, message: str) -> None:
        if message not in self.warnings:
            self.warnings.append(message)

    def add(self, kind: str, text: str, **extra) -> None:
        text = normalize_source_text(text)
        if not text and kind != 'snapshot':
            return
        self.char_count += len(text)
        if self.char_count > MAX_TEXT_CHARS or len(self.blocks) >= MAX_BLOCKS:
            raise FileTooLargeError('Tài liệu Word quá dài (tối đa 200.000 ký tự hoặc 5.000 khối nội dung).')
        self.blocks.append(TextBlock(id=f'word-{len(self.blocks) + 1}', type=kind, text=text, **extra))

    def paragraph_kind(self, paragraph: Paragraph):
        styles = list(_style_chain(paragraph))
        properties = [paragraph._p.pPr] + [style.element.pPr for style in styles]
        for prop in properties:
            outline = prop.find(qn('w:outlineLvl')) if prop is not None else None
            if outline is not None:
                level = int(outline.get(qn('w:val'), '9'))
                if level < 9:
                    return 'heading', {'heading_level': min(6, level + 1)}
                break
        for style in styles:
            match = re.fullmatch(r'Heading\s*([1-9])', style.name or '', re.I)
            if match:
                return 'heading', {'heading_level': min(6, int(match[1]))}
            if style.name == 'Title':
                return 'heading', {'heading_level': 1}

        for prop in properties:
            numbering = prop.find(qn('w:numPr')) if prop is not None else None
            if numbering is None:
                continue
            num_id = numbering.find(qn('w:numId'))
            if num_id is None:
                continue
            number = num_id.get(qn('w:val'))
            if number == '0':
                break
            level_node = numbering.find(qn('w:ilvl'))
            level = level_node.get(qn('w:val'), '0') if level_node is not None else '0'
            if level != '0':
                self.warn('Danh sách nhiều cấp được hiển thị thành danh sách một cấp trong chế độ đọc.')
            try:
                root = self.document.part.numbering_part.element
            except (NotImplementedError, KeyError, AttributeError):
                root = None
            if root is not None:
                nums = root.xpath(f'./w:num[@w:numId="{int(number)}"]/w:abstractNumId')
                formats = root.xpath(
                    f'./w:abstractNum[@w:abstractNumId="{int(nums[0].val)}"]/w:lvl[@w:ilvl="{int(level)}"]/w:numFmt'
                ) if nums else []
                fmt = formats[0].get(qn('w:val')) if formats else None
            else:
                fmt = None
            if fmt not in ('bullet', 'decimal'):
                self.warn('Kiểu đánh số đặc biệt được hiển thị bằng số thứ tự thông thường trong chế độ đọc.')
            return 'listItem', {'list_kind': 'unordered' if fmt == 'bullet' else 'ordered'}
        if any('quote' in (style.name or '').lower() for style in styles):
            return 'quote', {}
        return 'paragraph', {}

    def inline(self, element):
        tag = element.tag
        if tag in {qn('w:pPr'), qn('w:rPr'), qn('w:del'), qn('w:moveFrom'), qn('w:instrText')}:
            return
        if tag == qn('w:t'):
            yield 'text', element.text or ''
            return
        if tag == qn('w:tab'):
            yield 'text', ' '
            return
        if tag in {qn('w:br'), qn('w:cr')}:
            yield 'text', '\n' if element.get(qn('w:type'), 'textWrapping') == 'textWrapping' else ' '
            return
        if tag in {qn('w:drawing'), qn('w:pict')}:
            if next(element.iter(qn('w:txbxContent')), None) is not None:
                self.warn('Textbox trong Word chưa được chuyển vào luồng đọc; hãy chuyển nội dung textbox thành đoạn văn thường.')
            for image in element.iter(qn('a:blip'), '{urn:schemas-microsoft-com:vml}imagedata'):
                relationship = image.get(qn('r:embed')) or image.get(qn('r:id'))
                if relationship:
                    yield 'image', relationship
                else:
                    self.warn('Ảnh liên kết bên ngoài không được tải; hãy nhúng ảnh vào tệp Word.')
            return
        if tag == qn('w:object'):
            self.warn('Đối tượng nhúng trong Word chưa được hỗ trợ trong chế độ đọc.')
            return
        # AlternateContent carries a choice and a fallback of the same picture.
        if tag == '{http://schemas.openxmlformats.org/markup-compatibility/2006}AlternateContent':
            branch = next(iter(element), None)
            if branch is not None:
                yield from self.inline(branch)
            return
        if tag.startswith('{http://schemas.openxmlformats.org/officeDocument/2006/math}'):
            self.warn('Công thức Word chưa được chuyển thành văn bản; hãy đối chiếu tài liệu gốc.')
            return
        for child in element:
            yield from self.inline(child)

    def image(self, relationship: str) -> None:
        self.image_count += 1
        self.warn('Ảnh trong Word được giữ để xem; bản nhập DOCX này chưa nhận diện chữ bên trong ảnh.')
        if self.image_count > MAX_IMAGES:
            self.warn('Chỉ hiển thị tối đa 30 ảnh đầu tiên trong tài liệu Word.')
            return
        try:
            rel = self.document.part.rels[relationship]
            if rel.is_external:
                self.warn('Ảnh liên kết bên ngoài không được tải; hãy nhúng ảnh vào tệp Word.')
                return
            with Image.open(io.BytesIO(rel.target_part.blob)) as original:
                if original.width * original.height > MAX_IMAGE_PIXELS:
                    raise ValueError('image too large')
                original.thumbnail((1600, 1600))
                with original.convert('RGBA') as image:
                    output = io.BytesIO()
                    image.save(output, 'PNG')
                    png = output.getvalue()
                    width, height = image.size
            if self.image_bytes + len(png) > MAX_IMAGE_OUTPUT_BYTES:
                self.warn('Một số ảnh bị bỏ qua vì tổng dung lượng ảnh hiển thị vượt 12 MB.')
                return
            self.image_bytes += len(png)
            self.add('snapshot', '', snapshot_kind='image', caption='Hình trong tài liệu Word',
                     image_src='data:image/png;base64,' + base64.b64encode(png).decode('ascii'),
                     image_width=width, image_height=height)
        except (KeyError, AttributeError, ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError):
            self.warn('Một ảnh trong Word không đọc được hoặc quá lớn; nội dung chữ vẫn được giữ lại.')

    def paragraph(self, paragraph: Paragraph) -> None:
        kind, extra = self.paragraph_kind(paragraph)
        pieces = []
        for event, value in self.inline(paragraph._p):
            if event == 'text':
                pieces.append(value)
            else:
                self.add(kind, ''.join(pieces), **extra)
                pieces = []
                self.image(value)
                # Text after an inline picture continues without a second list marker.
                kind, extra = 'paragraph', {}
        self.add(kind, ''.join(pieces), **extra)

    def cell_text(self, cell: _Cell) -> str:
        self.cell_count += 1
        if self.cell_count > MAX_TABLE_CELLS:
            raise FileTooLargeError('Tài liệu Word có quá nhiều ô bảng (tối đa 20.000).')
        parts = []
        for block in _blocks_in(cell._tc, cell):
            if isinstance(block, Paragraph):
                fragments = []
                for event, value in self.inline(block._p):
                    if event == 'text':
                        fragments.append(value)
                    else:
                        self.warn('Ảnh bên trong ô bảng chưa được hiển thị; hãy đối chiếu tệp Word gốc.')
                parts.append(''.join(fragments))
            else:
                self.warn('Bảng lồng trong ô được chuyển thành văn bản theo hàng.')
                parts.extend(' | '.join(self.cell_text(_Cell(tc, block)) for tc in tr.tc_lst) for tr in block._tbl.tr_lst)
        return normalize_source_text('\n'.join(part for part in parts if part.strip()))

    def table(self, table: Table) -> None:
        rows = []
        complex_table = False
        for tr in table._tbl.tr_lst:
            row = []
            for tc in tr.tc_lst:
                cell = _Cell(tc, table)
                if cell.grid_span > 1 or tc.vMerge is not None:
                    complex_table = True
                if tc.vMerge == 'continue':
                    continue
                row.append(self.cell_text(cell))
            rows.append(row)
        if not rows or not any(cell for row in rows for cell in row):
            return
        text = '\n'.join(' | '.join(row) for row in rows)
        if complex_table or len({len(row) for row in rows}) > 1:
            self.warn('Bảng có ô gộp hoặc hàng không đều được chuyển thành văn bản theo hàng; bố cục bảng gốc chưa được giữ nguyên.')
            self.add('paragraph', text)
            return
        header = table._tbl.tr_lst[0].find('./' + qn('w:trPr') + '/' + qn('w:tblHeader'))
        has_header = header is not None and header.get(qn('w:val'), '1').lower() not in ('0', 'false', 'off')
        self.add('table', text, rows=rows, has_header=has_header)


def extract_docx(data: bytes) -> tuple[list[TextBlock], list[str]]:
    _validate_package(data)
    try:
        document = Document(io.BytesIO(data))
        importer = _Importer(document)
        if document.element.xpath('.//w:ins | .//w:del | .//w:moveFrom | .//w:moveTo'):
            importer.warn('Tài liệu có theo dõi thay đổi; bản đọc lấy phần chữ mới và bỏ phần chữ đã xóa. Thay đổi cấu trúc/bố cục có thể chưa được thể hiện đầy đủ.')
        if document.element.xpath('.//w:footnoteReference | .//w:endnoteReference | .//w:altChunk'):
            importer.warn('Chú thích chân trang/cuối tài liệu và nội dung nhúng nâng cao chưa được đưa vào luồng đọc; hãy đối chiếu tệp Word gốc.')
        for block in _blocks_in(document.element.body, document):
            if isinstance(block, Paragraph):
                importer.paragraph(block)
            else:
                importer.table(block)
        if not importer.blocks:
            raise TextExtractionError('Tệp DOCX không có chữ hoặc ảnh có thể đọc được.')
        return importer.blocks, importer.warnings
    except (etree.LxmlError, zipfile.BadZipFile, KeyError, ValueError, TypeError, AttributeError, RecursionError, NotImplementedError):
        raise TextExtractionError('Tệp DOCX có cấu trúc không được hỗ trợ hoặc bị hỏng. Hãy lưu lại bằng Word rồi thử lại.') from None
