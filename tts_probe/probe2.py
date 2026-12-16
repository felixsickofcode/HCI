"""Thử đọc chậm cho tiếng ngắn và vài cách viết cho "quờ". Chạy 1 lần, khoảng 2 phút.

    cd /d D:\\Project\\HCI
    python tts_probe\\probe2.py
"""

import asyncio
from pathlib import Path

import edge_tts

OUT = Path(__file__).resolve().parent / "out2"
VOICE = "vi-VN-HoaiMyNeural"
JOBS = []
for word in ["xờ", "ắc", "úc", "ích", "ắp", "sờ", "hờ"]:
    for rate in ["+0%", "-30%", "-50%"]:
        JOBS.append((f"{word}_{rate.strip('+%-') or '0'}", f"{word}, rồi nghỉ.", rate))
for name, text in [
    ("quo_a", "quờ, rồi nghỉ."),
    ("quo_b", "Quờ, rồi nghỉ."),
    ("quo_c", "quơ, rồi nghỉ."),
    ("quo_d", "cuờ, rồi nghỉ."),
    ("quo_e", "quờ quạng, rồi nghỉ."),
    ("quo_f", "qu, quờ, rồi nghỉ."),
]:
    for rate in ["+0%", "-30%"]:
        JOBS.append((f"{name}_{rate.strip('+%-') or '0'}", text, rate))


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, text, rate in JOBS:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, VOICE, rate=rate).save(str(OUT / f"{name}.mp3"))
                break
            except Exception as exc:
                print(f"lỗi {name}: {exc}, thử lại")
                await asyncio.sleep(5 * (attempt + 1))
        await asyncio.sleep(1)
        print("xong", name)
    print(f"Xong ở {OUT}")


if __name__ == "__main__":
    asyncio.run(main())
