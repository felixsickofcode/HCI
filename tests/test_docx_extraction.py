import io
import zipfile
import zlib
from types import SimpleNamespace

import pytest
from docx import Document
from docx.oxml import OxmlElement
from docx.shared import Inches
from PIL import Image

from app.core.exceptions import AppError, FileTooLargeError, TextExtractionError, UnsupportedFileTypeError
from app.services import docx_extraction
from app.services.text_extraction_service import TextExtractionService

pytestmark = pytest.mark.no_db


def save_document(document):
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


def make_word_fixture(*, has_header=True):
    document = Document()
    document.add_heading('Đọc theo nhịp của bạn', level=1)
    paragraph = document.add_paragraph('🌱 Em học ')
    paragraph.add_run('sinh học').bold = True
    paragraph.add_run(' mỗi ngày.\nĐây là dòng ngắt thủ công.')
    document.add_paragraph('Xin chào mọi người')
    document.add_paragraph('Ý thứ nhất', 'List Bullet')
    document.add_paragraph('Ý thứ hai', 'List Bullet')
    document.add_paragraph('Bước đầu tiên', 'List Number')
    table = document.add_table(rows=2, cols=2)
    for cell, text in zip(table.rows[0].cells, ['Khái niệm', 'Ý nghĩa']):
        cell.text = text
    for cell, text in zip(table.rows[1].cells, ['Sinh học', 'Khoa học về sự sống']):
        cell.text = text
    if has_header:
        header = OxmlElement('w:tblHeader')
        table.rows[0]._tr.get_or_add_trPr().append(header)
    document.add_paragraph('Đoạn sau bảng vẫn đúng vị trí.')
    picture = io.BytesIO()
    with Image.new('RGB', (80, 40), '#d8eadd') as image:
        image.save(picture, 'PNG')
    picture.seek(0)
    paragraph = document.add_paragraph('Nội dung trước ảnh.')
    paragraph.add_run().add_picture(picture, width=Inches(1))
    paragraph.add_run('Nội dung sau ảnh.')
    return save_document(document)


def service():
    return TextExtractionService(SimpleNamespace(TESSERACT_CMD=None))


def rewrite_part(data, name, transform):
    output = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as original, zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as modified:
        for entry in original.infolist():
            content = original.read(entry)
            modified.writestr(entry.filename, transform(content) if entry.filename == name else content)
    return output.getvalue()


def test_word_preserves_semantics_order_unicode_and_images_without_ocr(monkeypatch):
    extractor = service()
    monkeypatch.setattr(extractor, '_ocr', lambda *args: pytest.fail('DOCX must not require OCR'))
    result = extractor.extract(make_word_fixture())
    assert result.source == 'word' and result.page_count is None and not result.ocr_used
    assert [b.type for b in result.blocks] == [
        'heading', 'paragraph', 'paragraph', 'listItem', 'listItem', 'listItem',
        'table', 'paragraph', 'paragraph', 'snapshot', 'paragraph',
    ]
    assert result.blocks[0].heading_level == 1
    assert result.blocks[1].text == '🌱 Em học sinh học mỗi ngày.\nĐây là dòng ngắt thủ công.'
    assert result.blocks[2].type == 'paragraph'  # No short-line heading heuristic.
    assert [b.list_kind for b in result.blocks[3:6]] == ['unordered', 'unordered', 'ordered']
    assert result.blocks[6].rows == [['Khái niệm', 'Ý nghĩa'], ['Sinh học', 'Khoa học về sự sống']]
    assert result.blocks[6].has_header is True
    assert result.blocks[9].image_src.startswith('data:image/png;base64,')
    assert result.blocks[9].image_width == 80
    assert result.blocks[10].text == 'Nội dung sau ảnh.'
    assert len({b.id for b in result.blocks}) == len(result.blocks)
    assert all(b.page_number is None for b in result.blocks)
    assert any('chưa nhận diện chữ' in warning for warning in result.warnings)


def test_table_without_header_and_merged_cells_do_not_invent_or_duplicate_content():
    document = Document()
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = 'A'
    table.cell(0, 1).text = 'B'
    merged = document.add_table(rows=2, cols=2)
    merged.cell(0, 0).merge(merged.cell(1, 1)).text = 'Chỉ xuất hiện một lần'
    result = service().extract(save_document(document))
    assert result.blocks[0].has_header is False
    assert result.blocks[1].type == 'paragraph'
    assert result.text.count('Chỉ xuất hiện một lần') == 1
    assert any('ô gộp' in warning for warning in result.warnings)


def test_hyperlink_and_tracked_changes_use_visible_final_text():
    document = Document()
    paragraph = document.add_paragraph('Trước ')
    hyperlink = OxmlElement('w:hyperlink')
    run = OxmlElement('w:r')
    text = OxmlElement('w:t')
    text.text = 'liên kết'
    run.append(text)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)
    for name, value in [('del', 'ĐÃ XÓA'), ('ins', ' đã thêm.')]:
        change = OxmlElement('w:' + name)
        run = OxmlElement('w:r')
        text = OxmlElement('w:t')
        text.text = value
        run.append(text)
        change.append(run)
        paragraph._p.append(change)
    result = service().extract(save_document(document))
    assert result.text == 'Trước liên kết đã thêm.'
    assert any('theo dõi thay đổi' in warning for warning in result.warnings)


def test_nested_table_keeps_inner_text_at_the_cell_position():
    document = Document()
    table = document.add_table(rows=1, cols=1)
    cell = table.cell(0, 0)
    cell.text = 'Trước'
    cell.add_table(rows=1, cols=1).cell(0, 0).text = 'Bên trong'
    cell.add_paragraph('Sau')
    result = service().extract(save_document(document))
    assert result.blocks[0].rows == [['Trước\nBên trong\nSau']]
    assert any('Bảng lồng' in warning for warning in result.warnings)


@pytest.mark.parametrize('data', [b'PK\x03\x04broken', b'PK\x03\x04'])
def test_corrupt_package_returns_readable_error(data):
    with pytest.raises(TextExtractionError, match='DOCX'):
        service().extract(data)


def test_generic_zip_macro_package_and_empty_document_are_rejected():
    output = io.BytesIO()
    with zipfile.ZipFile(output, 'w') as package:
        package.writestr('not-a-word-file.txt', 'hello')
    with pytest.raises(UnsupportedFileTypeError):
        service().extract(output.getvalue())
    macro = rewrite_part(make_word_fixture(), '[Content_Types].xml', lambda xml: xml.replace(
        docx_extraction.WORD_CONTENT_TYPE.encode(), b'application/vnd.ms-word.document.macroEnabled.main+xml',
    ))
    with pytest.raises(UnsupportedFileTypeError):
        service().extract(macro)
    with pytest.raises(TextExtractionError, match='không có chữ'):
        service().extract(save_document(Document()))


def test_size_and_xml_entity_limits(monkeypatch):
    fixture = make_word_fixture()
    monkeypatch.setattr(docx_extraction, 'MAX_EXPANDED_BYTES', 10)
    with pytest.raises(FileTooLargeError):
        service().extract(fixture)
    monkeypatch.setattr(docx_extraction, 'MAX_EXPANDED_BYTES', 50 * 1024 * 1024)
    entity = rewrite_part(fixture, 'word/document.xml', lambda xml: xml.replace(
        b'?>', b'?><!DOCTYPE document [<!ENTITY x "hello">]>', 1,
    ))
    with pytest.raises(TextExtractionError, match='XML'):
        service().extract(entity)
    monkeypatch.setattr(docx_extraction, 'MAX_TEXT_CHARS', 5)
    with pytest.raises(FileTooLargeError):
        service().extract(fixture)


def test_corrupt_compressed_xml_returns_422_instead_of_unhandled_decompression_error(monkeypatch):
    fixture = make_word_fixture()

    def broken_read(*args, **kwargs):
        raise zlib.error('invalid compressed data')

    monkeypatch.setattr(zipfile.ZipFile, 'read', broken_read)
    with pytest.raises(TextExtractionError, match='DOCX'):
        service().extract(fixture)


def test_docx_http_contract_and_vocabulary_source():
    from fastapi import FastAPI, Request
    from fastapi.responses import JSONResponse
    from fastapi.testclient import TestClient
    from app.api.deps import get_gamification_service, get_optional_current_user, get_text_extraction_service
    from app.api.v1.endpoints.text_extraction import router
    from app.schemas.vocabulary import VocabularyWrite

    app = FastAPI()
    app.include_router(router, prefix='/api/v1')
    app.dependency_overrides[get_text_extraction_service] = service
    app.dependency_overrides[get_optional_current_user] = lambda: SimpleNamespace(id=1)
    app.dependency_overrides[get_gamification_service] = lambda: SimpleNamespace(
        record_pdf_upload=lambda *args: pytest.fail('Word uploads must not award PDF achievements'),
    )

    @app.exception_handler(AppError)
    async def handle_error(_: Request, error: AppError):
        return JSONResponse(status_code=error.status_code, content={'detail': error.message})

    with TestClient(app) as client:
        # The importer identifies actual contents rather than trusting a filename.
        response = client.post('/api/v1/documents/extract-text', files={
            'file': ('renamed.pdf', make_word_fixture(), 'application/octet-stream'),
        })
        assert response.status_code == 200, response.text
        body = response.json()
        assert body['source'] == 'word' and body['pageCount'] is None
        assert body['blocks'][6]['hasHeader'] is True
        assert body['pdfUploadCount'] is None and body['awardedXp'] == 0
        assert client.post('/api/v1/documents/extract-text', files={
            'file': ('broken.docx', b'PK\x03\x04broken'),
        }).status_code == 422
    text = body['blocks'][1]['text']
    start = len(text[:text.index('sinh học')].encode('utf-16-le')) // 2
    draft = VocabularyWrite(term='sinh học', context_text=text, source_kind='word',
                            segment_id=body['blocks'][1]['id'], start=start, end=start + 8)
    assert draft.source_kind == 'word'
