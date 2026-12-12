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
    if EXTRA_FILE.is_file():
        for line in EXTRA_FILE.read_text(encoding="utf-8").splitlines():
            value = normalize(line)
            if value and not value.startswith("#"):
                texts.add(value)
    return sorted(texts)


async def synthesize(voice: str, text: str, path: Path) -> None:
    import edge_tts

    tmp = path.with_suffix(".part")
    await edge_tts.Communicate(text, EDGE_VOICE_IDS[voice]).save(str(tmp))
    if not tmp.is_file() or tmp.stat().st_size < 500:
        tmp.unlink(missing_ok=True)
        raise RuntimeError("audio rỗng")
    tmp.replace(path)


async def generate(voices: list[str], texts: list[str]) -> int:
    made = 0
    for voice in voices:
        folder = OUT_DIR / voice
        folder.mkdir(parents=True, exist_ok=True)
        todo = [t for t in texts if not (folder / f"{text_hash(t)}.mp3").is_file()]
        print(f"[{voice}] còn {len(todo)} file")
        for index, text in enumerate(todo, 1):
            try:
                await synthesize(voice, text, folder / f"{text_hash(text)}.mp3")
                made += 1
            except Exception as exc:  # mạng chập chờn: bỏ qua, lần chạy sau tạo tiếp
                print(f"  bỏ qua '{text}': {exc}", file=sys.stderr)
            if index % 25 == 0:
                print(f"  {index}/{len(todo)}")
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


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--voices", nargs="+", default=DEFAULT_VOICES, choices=list(VOICES))
    parser.add_argument("--dry-run", action="store_true")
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
        write_manifest(texts)
        print(f"Đã tạo {made} file. Manifest: {OUT_DIR / 'manifest.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
