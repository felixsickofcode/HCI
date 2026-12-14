"""Tạo sẵn MP3 cho Phonics bằng edge-tts (miễn phí, không cần key), mỗi giọng một thư mục.

Chạy ở gốc dự án (sau khi kích hoạt .venv):
    python scripts/generate_phonics_audio.py
    python scripts/generate_phonics_audio.py --voices hoaimy
    python scripts/generate_phonics_audio.py --dry-run   # chỉ đếm, không tạo file

Cần mạng và gói `edge-tts` (đã có trong requirements.txt của backend).
Script chạy lại được: file đã có sẽ bỏ qua.

Kết quả:
    frontend/public/assets/audio/phonics/<voice>/<hash>.mp3
    frontend/public/assets/audio/phonics/manifest.json  (chữ -> hash, giọng nào đã đủ file)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import asyncio
import unicodedata
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "frontend" / "public" / "assets" / "audio" / "phonics"
SOURCES = [
    *sorted((ROOT / "frontend" / "src" / "data" / "lessons").glob("*")),
    *sorted((ROOT / "frontend" / "src" / "data" / "phonics").glob("*")),
    ROOT / "app" / "data" / "phonics_word_practice.json",
]
EXTRA_FILE = ROOT / "scripts" / "phonics_audio_extra.txt"
# Các trường trong dữ liệu bài học được đưa vào usePhonicsAudio để đọc.
SPOKEN_KEYS = ("word", "readAs", "answer", "example", "result")
FIELD_RE = re.compile(r'"?(%s)"?\s*:\s*[\'"]([^\'"\n]{1,300})[\'"]' % "|".join(SPOKEN_KEYS))

# Tên ngắn dùng làm thư mục -> giọng edge-tts.
VOICES = {
    "hoaimy": "Nữ miền Bắc",
    "namminh": "Nam miền Bắc",
}
EDGE_VOICE_IDS = {
    "hoaimy": "vi-VN-HoaiMyNeural",
    "namminh": "vi-VN-NamMinhNeural",
}
DEFAULT_VOICES = list(VOICES)


def normalize(text: str) -> str:
    """Phải khớp với `normalizePhonicsText` trong frontend/src/lib/phonics-voice.ts."""
    return unicodedata.normalize("NFC", text.strip())


def text_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]


def blending_phrases() -> list[str]:
    """Câu đánh vần mục 2 ("cờ, a, ca."), lấy từ dữ liệu bài học TypeScript qua Node."""
    helper = ROOT / "scripts" / "export_phonics_phrases.cjs"
    try:
        result = subprocess.run(
            ["node", str(helper)], cwd=ROOT, capture_output=True, check=True, timeout=60
        )
    except (OSError, subprocess.SubprocessError) as exc:
        print(f"Cảnh báo: không lấy được câu đánh vần mục 2 ({exc}). Cần cài Node.", file=sys.stderr)
        return []
    lines = result.stdout.decode("utf-8").splitlines()
    return [normalize(line) for line in lines if line.strip()]


def collect_texts() -> list[str]:
    texts: set[str] = set()
    for path in SOURCES:
        if not path.is_file():
            continue
        content = path.read_text(encoding="utf-8")
        for match in FIELD_RE.finditer(content):
            value = normalize(match.group(2))
            if value and not value.startswith("/"):
                texts.add(value)
    texts.update(blending_phrases())
    if EXTRA_FILE.is_file():
        for line in EXTRA_FILE.read_text(encoding="utf-8").splitlines():
            value = normalize(line)
            if value and not value.startswith("#"):
                texts.add(value)
    return sorted(texts)


# Edge hay ngắt kết nối (close code 1006) khi gọi dồn dập: nghỉ giữa các lượt,
# thử lại với thời gian chờ tăng dần.
DELAY_BETWEEN = 1.5
RETRY_WAITS = (5, 15, 30, 60, 120)
LONG_PAUSE_AFTER_FAILS = 5
LONG_PAUSE = 180


def _variants(text: str) -> list[str]:
    # Một số tiếng đứng riêng ("rồ", "uếch") bị dịch vụ từ chối; thêm dấu câu thường qua được
    # mà cách đọc không đổi.
    return [text, f"{text}.", f"{text}!"]


async def _replace_with_retry(src: Path, dst: Path) -> None:
    # WinError 32: antivirus hoặc Explorer đang giữ file vừa ghi; đợi rồi thử lại.
    for attempt in range(10):
        try:
            src.replace(dst)
            return
        except PermissionError:
            await asyncio.sleep(0.5 * (attempt + 1))
    src.replace(dst)


async def synthesize_once(voice: str, text: str, path: Path) -> None:
    import edge_tts

    tmp = path.with_name(f"{path.stem}.{os.getpid()}.part")
    try:
        await edge_tts.Communicate(text, EDGE_VOICE_IDS[voice]).save(str(tmp))
        if not tmp.is_file() or tmp.stat().st_size < 500:
            raise RuntimeError("audio rỗng")
        await _replace_with_retry(tmp, path)
    finally:
        try:
            tmp.unlink(missing_ok=True)
        except PermissionError:
            pass


async def synthesize(voice: str, text: str, path: Path) -> None:
    variants = _variants(text)
    last_error: Exception | None = None
    for attempt in range(len(RETRY_WAITS) + 1):
        try:
            await synthesize_once(voice, variants[min(attempt, len(variants) - 1)], path)
            return
        except Exception as exc:
            last_error = exc
            if attempt < len(RETRY_WAITS):
                wait = RETRY_WAITS[attempt]
                print(f"  lỗi '{text}', thử lại sau {wait}s ({type(exc).__name__})", file=sys.stderr)
                await asyncio.sleep(wait)
    assert last_error is not None
    raise last_error


async def generate(voices: list[str], texts: list[str]) -> int:
    made = 0
    for voice in voices:
        folder = OUT_DIR / voice
        folder.mkdir(parents=True, exist_ok=True)
        todo = [t for t in texts if not (folder / f"{text_hash(t)}.mp3").is_file()]
        print(f"[{voice}] còn {len(todo)} file")
        fails_in_row = 0
        for index, text in enumerate(todo, 1):
            try:
                await synthesize(voice, text, folder / f"{text_hash(text)}.mp3")
                made += 1
                fails_in_row = 0
            except Exception as exc:  # hết lượt thử: bỏ qua, lần chạy sau tạo tiếp
                fails_in_row += 1
                print(f"  bỏ qua '{text}': {exc}", file=sys.stderr)
                if fails_in_row >= LONG_PAUSE_AFTER_FAILS:
                    print(f"  lỗi liên tục, nghỉ {LONG_PAUSE}s cho dịch vụ hết chặn", file=sys.stderr)
                    await asyncio.sleep(LONG_PAUSE)
                    fails_in_row = 0
            if index % 25 == 0:
                print(f"  {index}/{len(todo)}")
            await asyncio.sleep(DELAY_BETWEEN)
    return made


def write_manifest(texts: list[str]) -> None:
    complete = [
        voice
        for voice in VOICES
        if all((OUT_DIR / voice / f"{text_hash(t)}.mp3").is_file() for t in texts)
    ]
    available = {
        voice: sorted(
            text_hash(t) for t in texts if (OUT_DIR / voice / f"{text_hash(t)}.mp3").is_file()
        )
        for voice in VOICES
        if (OUT_DIR / voice).is_dir()
    }
    manifest = {
        "provider": "edge-tts",
        "voices": [{"id": v, "label": VOICES[v], "complete": v in complete} for v in available],
        "texts": {t: text_hash(t) for t in texts},
        "available": available,
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8"
    )


def prune_unused(voices: list[str], texts: list[str]) -> int:
    keep = {f"{text_hash(t)}.mp3" for t in texts}
    removed = 0
    for voice in voices:
        folder = OUT_DIR / voice
        if not folder.is_dir():
            continue
        for mp3 in folder.glob("*.mp3"):
            if mp3.name not in keep:
                mp3.unlink()
                removed += 1
    print(f"Đã xoá {removed} file mp3 cũ.")
    return removed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--voices", nargs="+", default=DEFAULT_VOICES, choices=list(VOICES))
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--prune", action="store_true")
    args = parser.parse_args()

    texts = collect_texts()
    print(f"{len(texts)} chữ/câu, {sum(len(t) for t in texts)} ký tự mỗi giọng.")
    if args.dry_run:
        return 0

    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print("Chưa cài edge-tts: python -m pip install -r requirements.txt", file=sys.stderr)
        return 1

    made = 0
    try:
        made = asyncio.run(generate(args.voices, texts))
    except KeyboardInterrupt:
        print("Đã dừng, chạy lại để tạo tiếp.", file=sys.stderr)
    finally:
        if args.prune:
            prune_unused(args.voices, texts)
        write_manifest(texts)
        print(f"Đã tạo {made} file. Manifest: {OUT_DIR / 'manifest.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
