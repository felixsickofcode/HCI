"""Opt-in smoke test using self-authored text, never an uploaded document."""
import asyncio
import os
import json

import pytest


@pytest.mark.no_db
@pytest.mark.skipif(os.environ.get('RUN_READING_QUESTIONS_LIVE') != '1', reason='Opt in to a real Groq request')
def test_reading_questions_live():
    from app.core.config import settings
    from app.schemas.reading_questions import ReadingQuestionsRequest
    from app.services.llm_provider import GroqProvider
    from app.services.reading_questions_service import validate_questions

    if not settings.GROQ_API_KEY:
        pytest.skip('GROQ_API_KEY is not configured')
    request = ReadingQuestionsRequest.model_validate({
        'documentId': 'smoke-test', 'contentVersion': 'a' * 64,
        'segments': [
            {'id': 'p1', 'text': 'Mỗi chiều, Lan tưới rau ở vườn trường. Lan chỉ tưới khi mặt đất khô để tránh làm úng rễ. Lan trồng rau cải trong luống nhỏ. Buổi sáng, bạn nhổ cỏ bằng tay. Cây mới trồng được che nắng trong ba ngày đầu. Nước tưới được đựng trong một thùng màu xanh.'},
            {'id': 'p2', 'text': 'Hôm trời mưa, đất còn ướt nên Lan không tưới. Bạn đo chiều cao của cây bằng thước rồi ghi vào sổ. Minh sửa hàng rào để gà không vào vườn. Cả lớp cùng thu hoạch rau vào sáng thứ bảy. Rau được mang tới bếp ăn của trường. Cô giáo hướng dẫn các bạn rửa tay trước khi thu hoạch.'},
        ], 'slots': [{'slotId': 'q1', 'segmentId': 'p1', 'kind': 'main_idea'}] + [
            {'slotId': f'q{i}', 'segmentId': 'p1' if i <= 5 else 'p2', 'kind': 'detail'}
            for i in range(2, 11)
        ],
        'readingCompleted': True, 'consent': True,
    })
    provider = GroqProvider(settings.GROQ_API_KEY, settings.GROQ_MODEL, max(60, settings.GROQ_TIMEOUT_SECONDS))
    raw = asyncio.run(provider.reading_questions(request))
    result = validate_questions(raw, request)
    print(json.dumps({'accepted': [q.id for q in result.questions]}, ensure_ascii=True))
    assert any(q.kind == 'main_idea' for q in result.questions)
    assert any(q.kind != 'main_idea' and q.evidence[0].segment_id == 'p1' for q in result.questions)
    assert len(result.questions) == 10, f'Only {len(result.questions)}/10 grounded questions accepted'
    print(f'Live Groq: {len(result.questions)} grounded questions accepted')
