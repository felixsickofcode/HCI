"""Thử vài cách đưa text cho edge-tts để tìm cách đọc âm đơn rõ nhất. Chạy 1 lần, ~1 phút.

    cd /d D:\\Project\\HCI
    python tts_probe\\probe.py

Kết quả nằm ở tts_probe/out/. Không đụng tới thư mục audio của app. Xong có thể xoá cả tts_probe.
"""

import asyncio
import json
from pathlib import Path

import edge_tts

OUT = Path(__file__).resolve().parent / "out"
VOICES = {"hoaimy": "vi-VN-HoaiMyNeural", "namminh": "vi-VN-NamMinhNeural"}
WORDS = ["hờ", "sờ", "xờ", "bờ", "cờ", "ô", "hô", "hồ", "huyền"]
# tên biến thể -> (text, rate). {w} là chữ cần đọc.
VARIANTS = {
    "plain": ("{w}", "+0%"),
    "slow25": ("{w}", "-25%"),
    "dot_slow25": ("{w}.", "-25%"),
    "carrier": ("Đọc là {w}, rồi nghỉ.", "+0%"),
    "carrier_slow25": ("Đọc là {w}, rồi nghỉ.", "-25%"),
}


async def synth(voice: str, text: str, rate: str, path: Path) -> list[dict]:
    kwargs = {"rate": rate}
    try:
        communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary", **kwargs)
    except TypeError:  # edge-tts bản cũ không có tham số boundary
        communicate = edge_tts.Communicate(text, voice, **kwargs)
    marks: list[dict] = []
    with path.open("wb") as fh:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                marks.append({"type": chunk["type"], "text": chunk["text"],
                              "offset": chunk["offset"], "duration": chunk["duration"]})
    return marks


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    for vid, voice in VOICES.items():
        for i, word in enumerate(WORDS):
            for name, (template, rate) in VARIANTS.items():
                path = OUT / f"{vid}_{i:02d}_{name}.mp3"
                for attempt in range(4):
                    try:
                        marks = await synth(voice, template.format(w=word), rate, path)
                        index[path.name] = {"word": word, "variant": name, "marks": marks}
                        break
                    except Exception as exc:  # dịch vụ hay ngắt, thử lại
                        print(f"lỗi {path.name}: {exc}, thử lại")
                        await asyncio.sleep(5 * (attempt + 1))
                await asyncio.sleep(1)
            print(f"{vid}: xong '{word}'")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Xong {len(index)} file ở {OUT}")


if __name__ == "__main__":
    asyncio.run(main())
