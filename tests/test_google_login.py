"""Test đăng nhập bằng Google (ID token được mock, không gọi Google thật)."""

from unittest.mock import patch

import jwt
import pytest


GOOGLE_CLAIMS = {
    "email": "google.user@gmail.com",
    "name": "Google User",
    "email_verified": True,
}


@pytest.fixture
def mock_verify():
    with patch("app.api.v1.endpoints.auth.verify_google_id_token", return_value=GOOGLE_CLAIMS):
        yield


@pytest.fixture
def google_enabled():
    from app.core.config import settings

    old = settings.GOOGLE_CLIENT_ID
    settings.GOOGLE_CLIENT_ID = "test-client-id"
    yield
    settings.GOOGLE_CLIENT_ID = old


def _post_google(client, id_token="some-token"):
    return client.post("/api/v1/auth/google", json={"idToken": id_token})


def test_google_login_creates_user_and_returns_token(client, mock_verify, google_enabled):
    response = _post_google(client)
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "google.user@gmail.com"
    assert me.json()["fullName"] == "Google User"


def test_google_login_reuses_existing_email_account(client, mock_verify, google_enabled):
    register = client.post(
        "/api/v1/auth/register",
        json={"email": "google.user@gmail.com", "full_name": "Password User", "password": "password123"},
    )
    assert register.status_code == 201, register.text
    password_id = register.json()["id"]

    response = _post_google(client)
    assert response.status_code == 200
    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {response.json()['access_token']}"},
    )
    assert me.json()["id"] == password_id
    assert me.json()["fullName"] == "Password User"


def test_google_login_rejects_unverified_email(client, google_enabled):
    with patch(
        "app.api.v1.endpoints.auth.verify_google_id_token",
        return_value={"email": "a@gmail.com", "email_verified": False},
    ):
        response = _post_google(client)
    assert response.status_code == 401


def test_google_login_rejects_bad_token(client, google_enabled):
    with patch(
        "app.api.v1.endpoints.auth.verify_google_id_token",
        side_effect=jwt.InvalidTokenError("invalid signature"),
    ):
        response = _post_google(client)
    assert response.status_code == 401


def test_google_login_disabled_without_client_id(client, mock_verify):
    from app.core.config import settings

    if settings.GOOGLE_CLIENT_ID:
        pytest.skip("Máy này đang cấu hình GOOGLE_CLIENT_ID")
    response = _post_google(client)
    assert response.status_code == 503
