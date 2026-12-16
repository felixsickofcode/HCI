from app.core.security import hash_password
from app.models.user import User


def test_register_normalizes_email_and_truncates_fallback_name(client):
    long_local = "a" * 110
    res = client.post(
        "/api/v1/auth/register",
        json={"email": f"  {long_local}@Example.COM  ", "password": "password123"},
    )
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["email"] == f"{long_local}@example.com"
    assert len(body["fullName"]) == 100

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": f"{long_local.upper()}@example.com", "password": "password123"},
    )
    assert dup.status_code == 409


def test_login_case_insensitive_rejects_google_password_inactive_and_oversized(client):
    from app.db.session import SessionLocal

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "Reader@Example.com", "fullName": "Reader", "password": "password123"},
    )
    assert reg.status_code == 201

    ok = client.post("/api/v1/auth/login", json={"email": "reader@example.com", "password": "password123"})
    assert ok.status_code == 200
    token = ok.json()["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "reader@example.com"

    bad = client.post("/api/v1/auth/login", json={"email": "reader@example.com", "password": "wrong"})
    assert bad.status_code == 401

    oversized = client.post("/api/v1/auth/login", json={"email": "reader@example.com", "password": "x" * 129})
    assert oversized.status_code == 422

    with SessionLocal() as db:
        google_user = User(email="google-only@example.com", full_name="Google User", hashed_password=None)
        inactive_user = User(
            email="inactive@example.com",
            full_name="Inactive",
            hashed_password=hash_password("password123"),
            is_active=False,
        )
        db.add_all([google_user, inactive_user])
        db.commit()

    google_pw = client.post("/api/v1/auth/login", json={"email": "google-only@example.com", "password": "password123"})
    assert google_pw.status_code == 401

    inactive_login = client.post("/api/v1/auth/login", json={"email": "inactive@example.com", "password": "password123"})
    assert inactive_login.status_code == 401


def test_user_patch_ignores_null_prevents_idor_and_self_deactivation(client, create_user):
    user1_id, headers1 = create_user(email="u1@example.com")
    user2_id, headers2 = create_user(email="u2@example.com")

    patched = client.patch(
        f"/api/v1/users/{user1_id}",
        headers=headers1,
        json={"fullName": "Updated Name", "email": None, "password": None},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["fullName"] == "Updated Name"

    # Attempting to self-deactivate via PATCH should not disable the account.
    client.patch(f"/api/v1/users/{user1_id}", headers=headers1, json={"isActive": False})
    assert client.get("/api/v1/auth/me", headers=headers1).json()["isActive"] is True

    assert client.patch(f"/api/v1/users/{user2_id}", headers=headers1, json={"fullName": "Hack"}).status_code == 404
    assert client.delete(f"/api/v1/users/{user2_id}", headers=headers1).status_code == 404
    assert client.delete(f"/api/v1/users/{user1_id}", headers=headers1).status_code == 204
    assert client.get("/api/v1/auth/me", headers=headers2).status_code == 200


def test_optional_auth_allows_expired_token_and_health_ready(client):
    feedback = client.post(
        "/api/v1/feedback",
        headers={"Authorization": "Bearer invalid-or-expired-token"},
        json={"kind": "experience", "feature": "reading", "easeRating": 5},
    )
    assert feedback.status_code == 201
    ready = client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ok"}
