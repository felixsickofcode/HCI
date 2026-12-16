from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.display_settings_repository import DisplaySettingsRepository
from app.repositories.feedback_repository import FeedbackRepository
from app.repositories.user_repository import UserRepository
from app.services.display_settings_service import DisplaySettingsService
from app.services.feedback_service import FeedbackService
from app.services.user_service import UserService
from app.services.text_extraction_service import TextExtractionService
from app.repositories.vocabulary_repository import VocabularyRepository
from app.services.vocabulary_service import VocabularyService
from app.services.summary_service import SummaryService
from app.services.llm_assist_service import LLMAssistService
from app.services.llm_provider import GroqProvider
from app.repositories.gamification_repository import GamificationRepository
from app.services.gamification_service import GamificationService
from app.services.tts_service import EdgeTtsProvider, TtsService
from app.repositories.learning_result_repository import LearningResultRepository
from app.services.learning_result_service import LearningResultService
from app.services.groq_asr_provider import GroqAsrProvider
from app.services.wav2vec2_asr_provider import Wav2Vec2AsrProvider
from app.services.azure_pronunciation_provider import AzurePronunciationProvider
from app.services.word_reading_service import WordReadingService

DbSession = Annotated[Session, Depends(get_db)]

bearer_scheme = HTTPBearer(auto_error=False)


def get_user_service(db: DbSession) -> UserService:
    return UserService(UserRepository(db))


UserServiceDep = Annotated[UserService, Depends(get_user_service)]


def get_display_settings_service(db: DbSession) -> DisplaySettingsService:
    return DisplaySettingsService(DisplaySettingsRepository(db))


DisplaySettingsServiceDep = Annotated[
    DisplaySettingsService, Depends(get_display_settings_service)
]


def get_feedback_service(db: DbSession) -> FeedbackService:
    return FeedbackService(FeedbackRepository(db))


FeedbackServiceDep = Annotated[FeedbackService, Depends(get_feedback_service)]


def get_text_extraction_service() -> TextExtractionService:
    return TextExtractionService(settings)


TextExtractionServiceDep = Annotated[
    TextExtractionService, Depends(get_text_extraction_service)
]

def get_summary_service() -> SummaryService:
    summary_provider = GroqProvider(
        settings.GROQ_API_KEY,
        settings.GROQ_MODEL,
        settings.GROQ_TIMEOUT_SECONDS,
    )
    return SummaryService(settings, summary_provider)


SummaryServiceDep = Annotated[SummaryService, Depends(get_summary_service)]

_llm_assist_service = LLMAssistService(
    GroqProvider(settings.GROQ_API_KEY, settings.GROQ_MODEL, settings.GROQ_TIMEOUT_SECONDS),
    settings.ASSIST_HOURLY_LIMIT,
)


def get_llm_assist_service() -> LLMAssistService:
    return _llm_assist_service


LLMAssistServiceDep = Annotated[LLMAssistService, Depends(get_llm_assist_service)]

def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized

    try:
        user_id = decode_token(credentials.credentials)
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = UserRepository(db).get_by_id(user_id)
    if not user or not user.is_active:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_optional_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User | None:
    if credentials is None:
        return None
    try:
        user_id = decode_token(credentials.credentials)
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = UserRepository(db).get_by_id(user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


OptionalCurrentUser = Annotated[User | None, Depends(get_optional_current_user)]


def get_vocabulary_service(db: DbSession) -> VocabularyService:
    return VocabularyService(VocabularyRepository(db))


VocabularyServiceDep = Annotated[VocabularyService, Depends(get_vocabulary_service)]


def get_gamification_service(db: DbSession) -> GamificationService:
    return GamificationService(GamificationRepository(db))


GamificationServiceDep = Annotated[GamificationService, Depends(get_gamification_service)]
def _build_tts_service() -> TtsService:
    voices = [name.strip() for name in settings.TTS_VOICES.split(",") if name.strip()]
    default_voice = settings.TTS_DEFAULT_VOICE
    if default_voice not in voices:
        voices.insert(0, default_voice)
    return TtsService(
        EdgeTtsProvider(settings.TTS_TIMEOUT_SECONDS),
        voices=voices,
        default_voice=default_voice,
        max_chars=settings.TTS_MAX_CHARS,
        hourly_limit=settings.TTS_HOURLY_LIMIT,
        cache_items=settings.TTS_CACHE_ITEMS,
        cache_bytes=settings.TTS_CACHE_BYTES,
    )


_tts_service = _build_tts_service()


def get_tts_service() -> TtsService:
    return _tts_service


TtsServiceDep = Annotated[TtsService, Depends(get_tts_service)]


def get_learning_result_service(db: DbSession) -> LearningResultService:
    return LearningResultService(LearningResultRepository(db))


LearningResultServiceDep = Annotated[LearningResultService, Depends(get_learning_result_service)]

def _build_asr_provider() -> GroqAsrProvider | Wav2Vec2AsrProvider:
    if settings.WORD_READING_PROVIDER == "wav2vec2":
        # Model tải lazy ở lần thu đầu, không chặn khởi động app.
        return Wav2Vec2AsrProvider(settings.WAV2VEC2_MODEL_ID, settings.WAV2VEC2_REVISION)
    return GroqAsrProvider(
        settings.GROQ_API_KEY, timeout=settings.GROQ_ASR_TIMEOUT_SECONDS, model=settings.GROQ_ASR_MODEL,
    )


_word_reading_service = WordReadingService(
    _build_asr_provider(),
    hourly_limit=settings.ASR_HOURLY_LIMIT,
    pronunciation_provider=AzurePronunciationProvider(
        settings.AZURE_SPEECH_KEY, settings.AZURE_SPEECH_REGION,
        endpoint=settings.AZURE_SPEECH_ENDPOINT, timeout=settings.AZURE_SPEECH_TIMEOUT_SECONDS,
    ) if settings.WORD_READING_PROVIDER == "azure" else None,
    pronunciation_min_accuracy=settings.AZURE_PRONUNCIATION_MIN_ACCURACY,
)


def get_word_reading_service() -> WordReadingService:
    return _word_reading_service


WordReadingServiceDep = Annotated[WordReadingService, Depends(get_word_reading_service)]
