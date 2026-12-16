"""Reading-oriented PDF/OCR audit with deterministic, non-private fixtures.

OCR output is stubbed deliberately: these tests check routing, layout preservation
and post-processing, not Tesseract recognition accuracy. Known gaps are strict
xfails; use --runxfail to reproduce their desired-contract assertion failures.
All PDF geometry cases exercise the fallback currently available on this machine.
"""

from __future__ import annotations

import base64
import io
import json
import shutil
from contextlib import contextmanager
from dataclasses import asdict
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject, NumberObject

from app.services.layout_pdf import _join, parse_layout_pdf, pdf_ocr_page_indices
from app.services.text_extraction_service import TextExtractionService
from app.core.exceptions import OcrUnavailableError
from tests.test_layout_pdf import make_pdf

pytestmark = pytest.mark.no_db

OCR_PARAGRAPH = (
    "Đây là dòng đầu của cùng một đoạn văn\n"
    "và đây là dòng tiếp theo của đoạn đó."
)
OCR_TABLE_PAGE = (
    "BẢNG KẾT QUẢ\n\n"
    "Tên Giá trị\nAn 42\nBình 99\n\n"
    "Sơ đồ minh họa\n\n"
    "Đây là phần giải thích bên dưới hình ảnh."
)


def service() -> TextExtractionService:
    return TextExtractionService(SimpleNamespace(
        MAX_PDF_PAGES=100, MAX_OCR_PAGES=10,
        OCR_LANGUAGES="vie+eng", TESSERACT_CMD=None,
    ))


@contextmanager
def fallback_geometry():
    with patch("app.services.layout_pdf.extract_structure", return_value=[]):
        yield


def _text(x: float, y: float, text: str, size: int = 12) -> str:
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    return f"BT /F1 {size} Tf {x} {y} Td ({escaped}) Tj ET"


def _grid(top: int, name: str, value: str, right: int = 550) -> list[str]:
    bottom = top - 60
    return [
        *[f"50 {y} m {right} {y} l S" for y in (top, top - 30, bottom)],
        *[f"{x} {top} m {x} {bottom} l S" for x in (50, 300, right)],
        _text(60, top - 20, "Name"), _text(310, top - 20, "Value"),
        _text(60, top - 50, name), _text(310, top - 50, value),
    ]


def two_table_pdf(*, same_width: bool = False) -> bytes:
    return make_pdf([[
        _text(50, 730, "The original page has two independent data tables."),
        _text(50, 710, "Body prose should remain selectable outside each individual table."),
        *_grid(620, "TABLE_ALPHA", "42"),
        _text(50, 450, "This paragraph separates the two tables."),
        *_grid(320, "TABLE_BETA", "99", right=550 if same_width else 500),
    ]])


def add_full_page_background(data: bytes) -> bytes:
    reader = PdfReader(io.BytesIO(data))
    writer = PdfWriter()
    writer.add_page(reader.pages[0])
    page = writer.pages[0]
    image = DecodedStreamObject()
    image.set_data(bytes([245, 248, 252]))
    image.update({
        NameObject("/Type"): NameObject("/XObject"),
        NameObject("/Subtype"): NameObject("/Image"),
        NameObject("/Width"): NumberObject(1),
        NameObject("/Height"): NumberObject(1),
        NameObject("/ColorSpace"): NameObject("/DeviceRGB"),
        NameObject("/BitsPerComponent"): NumberObject(8),
    })
    xobjects = DictionaryObject()
    xobjects[NameObject("/AuditBG")] = writer._add_object(image)
    page["/Resources"][NameObject("/XObject")] = xobjects
    content = DecodedStreamObject()
    content.set_data(b"q 600 0 0 800 0 0 cm /AuditBG Do Q\n" + page.get_contents().get_data())
    page[NameObject("/Contents")] = writer._add_object(content)
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def scan_image() -> Image.Image:
    image = Image.new("RGB", (1200, 1600), "white")
    draw = ImageDraw.Draw(image)
    font_candidates = (
        Path(r"C:\Windows\Fonts\arial.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
        Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
    )
    font_path = next((candidate for candidate in font_candidates if candidate.is_file()), None)
    font = ImageFont.truetype(str(font_path), 29) if font_path else ImageFont.load_default(size=28)
    draw.text((100, 100), "BẢNG KẾT QUẢ", fill="black", font=font)
    for y in (240, 310, 380, 450):
        draw.line((100, y, 1100, y), fill="black", width=3)
    for x in (100, 600, 1100):
        draw.line((x, 240, x, 450), fill="black", width=3)
    for y, left, right in ((255, "Tên", "Giá trị"), (325, "An", "42"), (395, "Bình", "99")):
        draw.text((125, y), left, fill="black", font=font)
        draw.text((625, y), right, fill="black", font=font)
    draw.text((100, 560), "Sơ đồ minh họa", fill="black", font=font)
    draw.rounded_rectangle((180, 650, 490, 790), radius=12, fill="#D9E2FF", outline="#094CB2", width=4)
    draw.rounded_rectangle((700, 650, 1010, 790), radius=12, fill="#E8F3EB", outline="#315B42", width=4)
    draw.text((260, 700), "Đầu vào", fill="black", font=font)
    draw.text((775, 700), "Kết quả", fill="black", font=font)
    draw.line((490, 720, 700, 720), fill="black", width=4)
    draw.polygon([(700, 720), (680, 708), (680, 732)], fill="black")
    draw.text((100, 960), "Đây là phần giải thích bên dưới hình ảnh.", fill="black", font=font)
    return image


def scan_pdf() -> bytes:
    output = io.BytesIO()
    with scan_image() as image:
        image.save(output, format="PDF", resolution=144)
    return output.getvalue()


def hybrid_scan_long_header_pdf() -> bytes:
    reader = PdfReader(io.BytesIO(scan_pdf()))
    overlay = PdfReader(io.BytesIO(make_pdf([[
        _text(30, 775, "This digitally added document header contains more than eighty nonspace" , 9),
        _text(30, 762, "characters while the actual body and table below exist only as a scanned image.", 9),
    ]])))
    reader.pages[0].merge_page(overlay.pages[0])
    writer = PdfWriter()
    writer.add_page(reader.pages[0])
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def mixed_spacing_pdf() -> bytes:
    return make_pdf([
        [_text(50, 710 - index * 12, f"Dense line {index} continues the same paragraph.") for index in range(9)],
        [_text(50, 710 - index * 28, f"Spaced line {index} continues the same paragraph.") for index in range(5)],
    ])


def borderless_table_pdf() -> bytes:
    return make_pdf([[
        _text(50, 720, "A borderless table with aligned columns follows."),
        _text(50, 640, "Name"), _text(330, 640, "Value"),
        _text(50, 616, "ALPHA"), _text(330, 616, "42"),
        _text(50, 592, "BETA"), _text(330, 592, "99"),
    ]])


def test_control_digital_wrapped_paragraph_is_reflowed():
    with fallback_geometry():
        result = service().extract(make_pdf([[
            _text(50, 700, "This paragraph wraps on the printed page"),
            _text(50, 684, "and should flow naturally in the reader."),
        ]]))
    assert len(result.blocks) == 1
    assert result.blocks[0].text == "This paragraph wraps on the printed page and should flow naturally in the reader."
    assert not result.ocr_used


def test_control_two_ruled_tables_remain_separate_without_background():
    with fallback_geometry():
        blocks = parse_layout_pdf(two_table_pdf())
    tables = [block for block in blocks if block.snapshot_kind == "table"]
    assert len(tables) == 2
    assert tables[0].rows == [["Name", "Value"], ["TABLE_ALPHA", "42"]]
    assert tables[1].rows == [["Name", "Value"], ["TABLE_BETA", "99"]]
    assert any(block.type == "paragraph" and "separates" in block.text for block in blocks)


def test_control_short_scan_footer_still_routes_to_ocr():
    from tests.test_text_extraction_service import scanned_pdf
    data = scanned_pdf(digital_footer=True)
    text = PdfReader(io.BytesIO(data)).pages[0].extract_text()
    assert pdf_ocr_page_indices(data, [text]) == [0]


def test_control_two_column_reading_order_on_real_pdf():
    data = make_pdf([[
        _text(50, 700 - index * 16, f"LEFT column line {index}.") for index in range(3)
    ] + [
        _text(330, 700 - index * 16, f"RIGHT column line {index}.") for index in range(3)
    ]])
    with fallback_geometry():
        blocks = parse_layout_pdf(data)
    joined = " ".join(block.text for block in blocks)
    assert joined.index("LEFT column line 2") < joined.index("RIGHT column line 0")


def test_control_normal_word_hyphenation_is_repaired():
    assert _join("Improve accessi-", "bility for readers.") == "Improve accessibility for readers."


def test_real_tesseract_vietnamese_clean_image_smoke_when_available():
    """Real OCR, never stubbed: explicitly skip if the external engine/data are absent."""
    from app.core.config import settings

    command = settings.TESSERACT_CMD or shutil.which("tesseract")
    if not command:
        pytest.skip("Real OCR not measured: Tesseract executable is not configured or on PATH")
    extractor = service()
    extractor.settings.TESSERACT_CMD = command
    # Recreate so the configured executable is applied, just as the API does.
    extractor = TextExtractionService(extractor.settings)
    try:
        with scan_image() as image:
            text = extractor._ocr(image).casefold()
    except OcrUnavailableError as error:
        pytest.skip(f"Real OCR not measured: {error}")
    for expected in ("bảng", "kết", "quả", "42", "99"):
        assert expected in text, text


@pytest.mark.xfail(strict=True, reason="AUDIT-01: an overlapping full-page background absorbs independent tables and prose")
def test_background_image_must_not_collapse_two_tables_into_one():
    with fallback_geometry():
        blocks = parse_layout_pdf(add_full_page_background(two_table_pdf()))
    tables = [block for block in blocks if block.snapshot_kind == "table"]
    assert len(tables) == 2, [(block.source_bbox, block.rows) for block in tables]
    assert any(block.type == "paragraph" and "separates" in block.text for block in blocks)


@pytest.mark.xfail(strict=True, reason="AUDIT-01: booktabs fallback merges same-width tables across a prose paragraph")
def test_same_width_tables_with_intervening_prose_remain_separate():
    with fallback_geometry():
        blocks = parse_layout_pdf(two_table_pdf(same_width=True))
    tables = [block for block in blocks if block.snapshot_kind == "table"]
    assert len(tables) == 2, [(block.source_bbox, block.rows) for block in tables]
    assert any(block.type == "paragraph" and "separates" in block.text for block in blocks)


@pytest.mark.xfail(strict=True, reason="AUDIT-01: snapshot contains text from table B while rows retain only table A")
def test_table_snapshot_and_semantic_rows_cover_the_same_table():
    with fallback_geometry():
        blocks = parse_layout_pdf(add_full_page_background(two_table_pdf()))
    for block in blocks:
        if block.snapshot_kind != "table" or not block.rows:
            continue
        rows_text = " ".join(cell for row in block.rows for cell in row)
        for marker in ("TABLE_ALPHA", "TABLE_BETA"):
            assert (marker in block.text) == (marker in rows_text), {
                "snapshot_text": block.text, "rows": block.rows,
            }


@pytest.mark.xfail(strict=True, reason="AUDIT-02: >=80 digital characters suppress OCR even when the entire body is a scan")
def test_scan_body_with_long_digital_header_still_requires_ocr():
    data = hybrid_scan_long_header_pdf()
    text = PdfReader(io.BytesIO(data)).pages[0].extract_text()
    assert len("".join(text.split())) >= 80
    assert pdf_ocr_page_indices(data, [text]) == [0]


@pytest.mark.xfail(strict=True, reason="AUDIT-03: successful page OCR skips the entire PDF layout, dropping figure/table snapshots")
def test_successful_scan_ocr_preserves_the_page_figure():
    extractor = service()
    with fallback_geometry(), patch.object(extractor, "_ocr", return_value=OCR_TABLE_PAGE):
        result = extractor.extract(scan_pdf())
    assert result.ocr_used
    assert any(block.image_src for block in result.blocks), [block.type for block in result.blocks]


@pytest.mark.xfail(strict=True, reason="AUDIT-04: image OCR keeps printed line breaks while PDF OCR flattens them")
def test_same_ocr_output_reflows_consistently_for_image_and_pdf():
    image_bytes = io.BytesIO()
    with scan_image() as image:
        image.save(image_bytes, format="PNG")
    extractor = service()
    with fallback_geometry(), patch.object(extractor, "_ocr", return_value=OCR_PARAGRAPH):
        image_result = extractor.extract(image_bytes.getvalue())
        pdf_result = extractor.extract(scan_pdf())
    assert [block.text for block in image_result.blocks] == [block.text for block in pdf_result.blocks]


@pytest.mark.xfail(strict=True, reason="AUDIT-05: document-wide leading splits every line on a page with different line spacing")
def test_mixed_line_spacing_keeps_each_page_paragraph_intact():
    with fallback_geometry():
        blocks = parse_layout_pdf(mixed_spacing_pdf())
    page_two = [block for block in blocks if block.page_number == 2 and block.type == "paragraph"]
    assert len(page_two) == 1, [block.text for block in page_two]


@pytest.mark.xfail(strict=True, reason="AUDIT-06: plain OCR parser detaches wrapped list continuation from its item")
def test_ocr_wrapped_list_continuation_remains_in_its_item():
    extractor = service()
    text = "- Đây là mục có nội dung khá dài\nvà phần tiếp tục của cùng mục."
    with fallback_geometry(), patch.object(extractor, "_ocr", return_value=text):
        result = extractor.extract(scan_pdf())
    items = [block for block in result.blocks if block.type == "listItem"]
    assert len(items) == 1
    assert "phần tiếp tục" in items[0].text


@pytest.mark.xfail(strict=True, reason="AUDIT-07: heuristic dehyphenation deletes meaningful compound-word hyphens")
def test_real_compound_word_keeps_its_hyphen_at_line_end():
    assert _join("Use cost-", "effective methods.") == "Use cost-effective methods."


@pytest.mark.xfail(strict=True, reason="AUDIT-08: borderless tables are flattened into prose/columns without semantic rows")
def test_borderless_table_retains_rows_and_columns():
    with fallback_geometry():
        blocks = parse_layout_pdf(borderless_table_pdf())
    tables = [block for block in blocks if block.rows]
    assert len(tables) == 1, [(block.type, block.text) for block in blocks]
    assert tables[0].rows == [["Name", "Value"], ["ALPHA", "42"], ["BETA", "99"]]


def export_artifacts(destination: Path) -> None:
    """Create source PDFs/PNGs, normalized JSON and exact extracted snapshots."""
    destination.mkdir(parents=True, exist_ok=True)
    cases = {
        "digital_two_tables": two_table_pdf(),
        "digital_same_width_tables": two_table_pdf(same_width=True),
        "digital_two_tables_background": add_full_page_background(two_table_pdf()),
        "scanned_table_figure": scan_pdf(),
        "hybrid_scan_long_header": hybrid_scan_long_header_pdf(),
        "mixed_line_spacing": mixed_spacing_pdf(),
        "borderless_table": borderless_table_pdf(),
    }
    with scan_image() as image:
        image.save(destination / "scanned_table_figure.png")
    manifest = []
    for name, data in cases.items():
        (destination / f"{name}.pdf").write_bytes(data)
        extractor = service()
        stub = OCR_TABLE_PAGE if name == "scanned_table_figure" else None
        with fallback_geometry():
            if stub:
                with patch.object(extractor, "_ocr", return_value=stub):
                    result = extractor.extract(data)
            else:
                result = extractor.extract(data)
        serialized = asdict(result)
        for block in serialized["blocks"]:
            image_src = block.pop("image_src", None)
            if image_src:
                file_name = f"{name}-{block['id']}-snapshot.png"
                (destination / file_name).write_bytes(base64.b64decode(image_src.split(",", 1)[1]))
                block["snapshot_file"] = file_name
        serialized["audit_ocr_stub"] = stub
        (destination / f"{name}.json").write_text(json.dumps(serialized, ensure_ascii=False, indent=2), encoding="utf-8")
        manifest.append({"name": name, "ocr_stubbed": bool(stub), "blocks": len(result.blocks), "types": [block.type for block in result.blocks]})
    extractor = service()
    with patch.object(extractor, "_ocr", return_value=OCR_PARAGRAPH):
        image_output = extractor.extract((destination / "scanned_table_figure.png").read_bytes())
        with fallback_geometry():
            pdf_output = extractor.extract(scan_pdf())
    (destination / "image_pdf_linebreak_comparison.json").write_text(json.dumps({
        "same_stubbed_ocr": OCR_PARAGRAPH,
        "image_blocks": [{"type": block.type, "text": block.text} for block in image_output.blocks],
        "pdf_blocks": [{"type": block.type, "text": block.text} for block in pdf_output.blocks],
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    (destination / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    export_artifacts(Path("output/ocr-audit-2026-12-02/fixtures"))
