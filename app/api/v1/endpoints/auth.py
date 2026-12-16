from fastapi import APIRouter, HTTPException, status

import jwt

from app.api.deps import CurrentUser, GamificationServiceDep, UserServiceDep
from app.core.config import settings
from app.core.security import create_access_token, verify_google_id_token
from app.schemas.auth import GoogleLoginRequest, LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserCreate, UserRead

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, service: UserServiceDep):
    full_name = ((data.full_name or "").strip() or data.email.split("@")[0])[:100]
    return service.create_user(
        UserCreate(email=data.email, full_name=full_name, password=data.password)
    )


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, service: UserServiceDep, gamification: GamificationServiceDep):
    user = service.authenticate(data.email, data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )
    gamification.record_login(user.id)
    return TokenResponse(access_token=create_access_token(user.id))


@router.post("/google", response_model=TokenResponse)
def google_login(data: GoogleLoginRequest, service: UserServiceDep, gamification: GamificationServiceDep):
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google login is not configured",
        )
    try:
        claims = verify_google_id_token(data.id_token)
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not verify Google token right now",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token",
        )
    if not claims.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google email is not verified",
        )
    email = claims.get("email")
    if not isinstance(email, str) or not email.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account has no email",
        )
    user = service.get_or_create_google_user(email, claims.get("name"))
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is inactive",
        )
    gamification.record_login(user.id)
    return TokenResponse(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserRead)
def read_current_user(current_user: CurrentUser):
    return current_user
