"""Tạo sẵn MP3 cho Phonics bằng edge-tts (miễn phí, không cần key), giọng nữ hoaimy.

Chạy ở gốc dự án (sau khi kích hoạt .venv):
    python scripts/generate_phonics_audio.py
    python scripts/generate_phonics_audio.py --prune
    python scripts/generate_phonics_audio.py --dry-run   # chỉ đếm, không tạo file

Cần mạng, gói `edge-tts` (đã có trong requirements.txt) và `imageio-ffmpeg`
(chỉ dùng cho script: `python -m pip install imageio-ffmpeg`).
Script chạy lại được: file đã có sẽ bỏ qua.

Kết quả:
    frontend/public/assets/audio/phonics/hoaimy/<hash>.mp3
    frontend/public/assets/audio/phonics/manifest.json  (chữ -> hash, giọng nào đã đủ file)
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import unicodedata
from array import array
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "frontend" / "public" / "assets" / "audio" / "phonics"
SOURCES = [
    *sorted((ROOT / "frontend" / "src" / "data" / "lessons").glob("*")),
    *sorted((ROOT / "frontend" / "src" / "data" / "phonics").glob("*")),
    ROOT / "app" / "data" / "phonics_word_practice.json",
]
EXTRA_FILE = ROOT / "scripts" / "phonics_audio_extra.txt"
REVIEW_FILE = ROOT / "scripts" / "phonics_audio_review.txt"
# Các trường trong dữ liệu bài học được đưa vào usePhonicsAudio để đọc.
SPOKEN_KEYS = ("word", "readAs", "answer", "example", "result")
FIELD_RE = re.compile(r'"?(%s)"?\s*:\s*[\'"]([^\'"\n]{1,300})[\'"]' % "|".join(SPOKEN_KEYS))

# Tên ngắn dùng làm thư mục -> giọng edge-tts (chỉ giữ giọng nữ hoaimy).
VOICES = {
    "hoaimy": "Nữ miền Bắc",
}
EDGE_VOICE_IDS = {
    "hoaimy": "vi-VN-HoaiMyNeural",
}
DEFAULT_VOICES = list(VOICES)

# Câu mồi để edge-tts đọc đủ âm đầu và nguyên âm rồi cắt lấy đoạn đầu.
CARRIERS = [
    "{text}, rồi nghỉ.",
    "{text}, là âm này.",
    "{text}, nhé.",
]

# Bảng ngoại lệ cho chữ TTS đọc sai khi đứng đầu câu (segment tính từ 0).
SPECIAL: dict[str, dict[str, object]] = {
    "quờ": {"carrier": "qu, quờ, rồi nghỉ.", "segment": 1, "rate": "-30%"},
}

# Tham số giải mã / cắt / mã hoá PCM 24 kHz mono 16-bit.
SAMPLE_RATE = 24000
FRAME_MS = 10
FRAME_SAMPLES = SAMPLE_RATE * FRAME_MS // 1000
RMS_THRESHOLD_RATIO = 0.03
LEAD_BACK_MS = 20
SILENCE_MIN_MS = 120
SILENCE_FRAMES = SILENCE_MIN_MS // FRAME_MS
TAIL_KEEP_MS = 30
FADE_OUT_MS = 8
PAD_START_MS = 50
PAD_END_MS = 100
MIN_GOOD_DURATION_S = 0.25
MAX_VALID_DURATION_S = 1.2
REVIEW_THRESHOLD_S = 0.2


def normalize(text: str) -> str:
    """Phải khớp với `normalizePhonicsText` trong frontend/src/lib/phonics-voice.ts."""
    return unicodedata.normalize("NFC", text.strip())


def text_hash(text: str) -> str:
    return hashlib.sha1(f"v2|{text}".encode("utf-8")).hexdigest()[:16]


def blending_segments() -> list[str]:
    """Từng đoạn text đánh vần mục 2 ("hờ", "ô", "hô", "huyền", "hồ"...), lấy từ TS qua Node."""
    helper = ROOT / "scripts" / "export_phonics_phrases.cjs"
    try:
        result = subprocess.run(
            ["node", str(helper)], cwd=ROOT, capture_output=True, check=True, timeout=60
        )
    except (OSError, subprocess.SubprocessError) as exc:
        print(f"Cảnh báo: không lấy được các đoạn đánh vần mục 2 ({exc}). Cần cài Node.", file=sys.stderr)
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
    texts.update(blending_segments())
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


def decode_mp3_to_pcm(ffmpeg_exe: str, mp3_bytes: bytes) -> array:
    """Giải mã MP3 sang PCM 16-bit signed little-endian mono 24 kHz."""
    proc = subprocess.run(
        [
            ffmpeg_exe,
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            "pipe:0",
            "-ac",
            "1",
            "-ar",
            str(SAMPLE_RATE),
            "-f",
            "s16le",
            "pipe:1",
        ],
        input=mp3_bytes,
        capture_output=True,
        check=True,
    )
    samples = array("h")
    samples.frombytes(proc.stdout)
    if sys.byteorder == "big":
        samples.byteswap()
    return samples


def encode_pcm_to_mp3(ffmpeg_exe: str, samples: array, out_path: Path) -> None:
    """Ghi PCM mono 24 kHz sang MP3 48 kbps mono 24 kHz."""
    pcm = array("h", samples)
    if sys.byteorder == "big":
        pcm.byteswap()
    subprocess.run(
        [
            ffmpeg_exe,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ac",
            "1",
            "-ar",
            str(SAMPLE_RATE),
            "-i",
            "pipe:0",
            "-ac",
            "1",
            "-ar",
            str(SAMPLE_RATE),
            "-b:a",
            "48k",
            "-f",
            "mp3",
            str(out_path),
        ],
        input=pcm.tobytes(),
        capture_output=True,
        check=True,
    )


def trim_first_utterance(samples: array, segment_index: int = 0) -> tuple[array, float]:
    """Cắt đoạn có tiếng thứ `segment_index` (tính từ 0) từ PCM câu mồi theo RMS khung 10 ms.

    Trả về (pcm_đã_cắt_và_đệm, thời_lượng_phần_có_tiếng_giây).
    """
    n_frames = len(samples) // FRAME_SAMPLES
    if n_frames == 0:
        return array("h"), 0.0

    rms: list[float] = []
    for frame_idx in range(n_frames):
        offset = frame_idx * FRAME_SAMPLES
        chunk = samples[offset : offset + FRAME_SAMPLES]
        energy = sum(s * s for s in chunk)
        rms.append(math.sqrt(energy / FRAME_SAMPLES))

    peak = max(rms)
    if peak <= 0.0:
        return array("h"), 0.0

    threshold = peak * RMS_THRESHOLD_RATIO
    segments: list[tuple[int, int]] = []
    pos = 0
    while pos < n_frames:
        while pos < n_frames and rms[pos] <= threshold:
            pos += 1
        if pos >= n_frames:
            break
        seg_start = pos
        silence_run = 0
        seg_end = n_frames
        while pos < n_frames:
            if rms[pos] <= threshold:
                silence_run += 1
                if silence_run >= SILENCE_FRAMES:
                    seg_end = pos - SILENCE_FRAMES + 1
                    pos += 1
                    break
            else:
                silence_run = 0
            pos += 1
        segments.append((seg_start, seg_end))

    if segment_index < 0 or segment_index >= len(segments):
        return array("h"), 0.0

    start_frame, silence_start_frame = segments[segment_index]

    voiced_duration = max(0.0, (silence_start_frame - start_frame) * (FRAME_MS / 1000.0))

    start_ms = max(0, start_frame * FRAME_MS - LEAD_BACK_MS)
    end_ms = silence_start_frame * FRAME_MS + TAIL_KEEP_MS
    start_sample = start_ms * SAMPLE_RATE // 1000
    end_sample = min(len(samples), end_ms * SAMPLE_RATE // 1000)

    trimmed = array("h", samples[start_sample:end_sample])

    # Fade-out 8 ms ở cuối đoạn cắt để không bị tiếng tách.
    fade_samples = min(SAMPLE_RATE * FADE_OUT_MS // 1000, len(trimmed))
    if fade_samples > 0:
        fade_start = len(trimmed) - fade_samples
        for k in range(fade_samples):
            factor = (fade_samples - 1 - k) / fade_samples
            trimmed[fade_start + k] = int(round(trimmed[fade_start + k] * factor))

    pad_start = array("h", [0] * (SAMPLE_RATE * PAD_START_MS // 1000))
    pad_end = array("h", [0] * (SAMPLE_RATE * PAD_END_MS // 1000))
    return pad_start + trimmed + pad_end, voiced_duration


async def _replace_with_retry(src: Path, dst: Path) -> None:
    # WinError 32: antivirus hoặc Explorer đang giữ file vừa ghi; đợi rồi thử lại.
    for attempt in range(10):
        try:
            src.replace(dst)
            return
        except PermissionError:
            await asyncio.sleep(0.5 * (attempt + 1))
    src.replace(dst)


async def fetch_edge_tts_bytes(voice: str, carrier_text: str, rate: str = "+0%") -> bytes:
    """Tổng hợp câu mồi thành bytes MP3, chỉ thử lại khi gặp lỗi mạng/dịch vụ."""
    import edge_tts

    last_error: Exception | None = None
    for attempt in range(len(RETRY_WAITS) + 1):
        try:
            chunks: list[bytes] = []
            communicate = edge_tts.Communicate(carrier_text, EDGE_VOICE_IDS[voice], rate=rate)
            async for message in communicate.stream():
                if message["type"] == "audio":
                    chunks.append(message["data"])
            data = b"".join(chunks)
            if len(data) < 500:
                raise RuntimeError("audio rỗng")
            return data
        except Exception as exc:
            last_error = exc
            if attempt < len(RETRY_WAITS):
                wait = RETRY_WAITS[attempt]
                print(
                    f"  lỗi '{carrier_text}', thử lại sau {wait}s ({type(exc).__name__})",
                    file=sys.stderr,
                )
                await asyncio.sleep(wait)
    assert last_error is not None
    raise last_error


def _pick_best_candidate(candidates: list[tuple[array, float]]) -> tuple[array, float]:
    valid = [c for c in candidates if c[1] <= MAX_VALID_DURATION_S]
    if valid:
        return max(valid, key=lambda item: item[1])
    return min(candidates, key=lambda item: item[1])


async def synthesize(voice: str, text: str, path: Path, ffmpeg_exe: str) -> float:
    """Tổng hợp text qua SPECIAL (nếu có) hoặc CARRIERS, cắt đoạn cần lấy và ghi ra path."""
    candidates: list[tuple[array, float]] = []
    last_error: Exception | None = None

    special = SPECIAL.get(text)
    if special is not None:
        carrier_text = str(special["carrier"])
        segment_index = int(special.get("segment", 0))
        rate = str(special.get("rate", "+0%"))
        raw_mp3 = await fetch_edge_tts_bytes(voice, carrier_text, rate=rate)
        pcm = decode_mp3_to_pcm(ffmpeg_exe, raw_mp3)
        trimmed, duration = trim_first_utterance(pcm, segment_index=segment_index)
        candidates.append((trimmed, duration))
    else:
        for idx, template in enumerate(CARRIERS):
            carrier_text = template.format(text=text)
            try:
                raw_mp3 = await fetch_edge_tts_bytes(voice, carrier_text)
                pcm = decode_mp3_to_pcm(ffmpeg_exe, raw_mp3)
                trimmed, duration = trim_first_utterance(pcm)
                candidates.append((trimmed, duration))
                if idx == 0 and MIN_GOOD_DURATION_S <= duration <= MAX_VALID_DURATION_S:
                    break
            except Exception as exc:
                last_error = exc
                if idx < len(CARRIERS) - 1:
                    await asyncio.sleep(DELAY_BETWEEN)
            else:
                if idx < len(CARRIERS) - 1:
                    await asyncio.sleep(DELAY_BETWEEN)

    if not candidates:
        assert last_error is not None
        raise last_error

    best_pcm, best_duration = _pick_best_candidate(candidates)
    tmp = path.with_name(f"{path.stem}.{os.getpid()}.part.mp3")
    try:
        encode_pcm_to_mp3(ffmpeg_exe, best_pcm, tmp)
        if not tmp.is_file() or tmp.stat().st_size < 200:
            raise RuntimeError("mp3 sau khi cắt rỗng")
        await _replace_with_retry(tmp, path)
    finally:
        try:
            tmp.unlink(missing_ok=True)
        except PermissionError:
            pass
    return best_duration


async def generate(voices: list[str], texts: list[str], ffmpeg_exe: str) -> tuple[int, list[tuple[str, str, float]]]:
    made = 0
    review_items: list[tuple[str, str, float]] = []
    for voice in voices:
        folder = OUT_DIR / voice
        folder.mkdir(parents=True, exist_ok=True)
        todo = [t for t in texts if not (folder / f"{text_hash(t)}.mp3").is_file()]
        print(f"[{voice}] còn {len(todo)} file")
        fails_in_row = 0
        for index, text in enumerate(todo, 1):
            digest = text_hash(text)
            try:
                duration = await synthesize(voice, text, folder / f"{digest}.mp3", ffmpeg_exe)
                made += 1
                fails_in_row = 0
                if duration < REVIEW_THRESHOLD_S:
                    review_items.append((text, digest, duration))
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
    return made, review_items


def write_review_list(review_items: list[tuple[str, str, float]]) -> None:
    if not review_items:
        return
    lines = [f"{text}\t{digest}\t{duration:.3f}s" for text, digest, duration in review_items]
    REVIEW_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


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

    try:
        import imageio_ffmpeg
    except ImportError:
        print("python -m pip install imageio-ffmpeg", file=sys.stderr)
        return 1

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    made = 0
    review_items: list[tuple[str, str, float]] = []
    try:
        made, review_items = asyncio.run(generate(args.voices, texts, ffmpeg_exe))
    except KeyboardInterrupt:
        print("Đã dừng, chạy lại để tạo tiếp.", file=sys.stderr)
    finally:
        if args.prune:
            prune_unused(args.voices, texts)
        write_manifest(texts)
        write_review_list(review_items)
        print(f"Đã tạo {made} file. Manifest: {OUT_DIR / 'manifest.json'}")
        if review_items:
            print(f"CẦN NGHE LẠI ({len(review_items)} mục): {REVIEW_FILE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
