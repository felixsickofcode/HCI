from sqlalchemy.exc import IntegrityError

from app.core.exceptions import EmailAlreadyExistsError, UserNotFoundError
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate, UserUpdate


class UserService:
    def __init__(self, repo: UserRepository):
        self.repo = repo

    def get_user(self, user_id: int) -> User:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise UserNotFoundError()
        return user

    def list_users(self, skip: int, limit: int) -> list[User]:
        return self.repo.list(skip, limit)

    def create_user(self, data: UserCreate) -> User:
        normalized_email = data.email.strip().lower()
        if self.repo.get_by_email(normalized_email):
            raise EmailAlreadyExistsError()
        user = User(
            email=normalized_email,
            full_name=data.full_name,
            hashed_password=hash_password(data.password),
        )
        try:
            return self.repo.create(user)
        except IntegrityError:
            raise EmailAlreadyExistsError()

    def update_user(self, user_id: int, data: UserUpdate) -> User:
        user = self.get_user(user_id)
        changes = data.model_dump(exclude_unset=True, exclude_none=True)

        new_email = changes.get("email")
        if new_email:
            new_email = new_email.strip().lower()
            changes["email"] = new_email
            if new_email != user.email and self.repo.get_by_email(new_email):
                raise EmailAlreadyExistsError()

        if "password" in changes:
            user.hashed_password = hash_password(changes.pop("password"))

        for field, value in changes.items():
            setattr(user, field, value)

        try:
            return self.repo.update(user)
        except IntegrityError:
            raise EmailAlreadyExistsError()

    def authenticate(self, email: str, password: str):
        user = self.repo.get_by_email(email.strip().lower())
        if not user or not user.is_active or not user.hashed_password:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user

    def get_or_create_google_user(self, email: str, full_name: str | None) -> User:
        """Tài khoản Google có thể trùng email tài khoản mật khẩu đã có: nối vào luôn."""
        normalized_email = email.strip().lower()
        user = self.repo.get_by_email(normalized_email)
        if user:
            return user
        user = User(
            email=normalized_email,
            full_name=(full_name or normalized_email.split("@")[0])[:100],
            hashed_password=None,
        )
        try:
            return self.repo.create(user)
        except IntegrityError:
            return self.repo.get_by_email(normalized_email)

    def delete_user(self, user_id: int) -> None:
        user = self.get_user(user_id)
        self.repo.delete(user)