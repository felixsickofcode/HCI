from fastapi import APIRouter

from app.api.v1.endpoints import (
    achievements,
    auth,
    display_settings,
    feedback,
    llm_assist,
    reading_events,
    summary,
    text_extraction,
    tts,
    users,
    vocabulary,
    learning_results,
    word_reading,
    reading_lessons,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(display_settings.router)
api_router.include_router(feedback.router)
api_router.include_router(text_extraction.router)
api_router.include_router(vocabulary.router)
api_router.include_router(summary.router)
api_router.include_router(llm_assist.router)
api_router.include_router(reading_events.router)
api_router.include_router(achievements.router)
api_router.include_router(tts.router)
api_router.include_router(learning_results.router)
api_router.include_router(word_reading.router)
api_router.include_router(reading_lessons.router)
