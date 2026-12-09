import jwt
from datetime import datetime, timedelta, timezone

from pwdlib import PasswordHash
from app.core.config import settings

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return password_hash.verify(plain, hashed)


def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


def decode_token(token: str) -> int:
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
    return int(payload["sub"])


_google_jwk_client = jwt.PyJWKClient("https://www.googleapis.com/oauth2/v3/certs")


def verify_google_id_token(token: str) -> dict:
    """Xác minh ID token Google: chữ ký, hạn dùng, audience và issuer."""
    if not settings.GOOGLE_CLIENT_ID:
        raise jwt.InvalidTokenError("Google login is not configured")
    signing_key = _google_jwk_client.get_signing_key_from_jwt(token)
    return jwt.decode(
        token,
        signing_key.key,
        algorithms=["RS256"],
        audience=settings.GOOGLE_CLIENT_ID,
        issuer=["https://accounts.google.com", "accounts.google.com"],
    )