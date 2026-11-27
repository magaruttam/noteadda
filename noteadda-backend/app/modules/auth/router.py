from typing import Literal
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.modules.auth.schemas import LoginRequest, Token
from app.modules.auth.service import auth_service
from app.modules.users.models import User
from app.modules.users.schemas import UserCreate, UserResponse

router = APIRouter()


def _cookie_samesite() -> Literal["lax", "strict", "none"]:
    value = settings.COOKIE_SAMESITE.lower()
    if value in ("lax", "strict", "none"):
        return value  # type: ignore[return-value]
    return "lax"


def _set_auth_cookie(response: Response, access_token: str, *, remember: bool = True) -> None:
    """Set the JWT access token in an HttpOnly cookie."""
    response.set_cookie(
        key=settings.ACCESS_TOKEN_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=_cookie_samesite(),
        path="/",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60 if remember else None,
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user account with Argon2 password hashing."""
    return await auth_service.register(db, user_in=user_in)


@router.post("/login", response_model=Token)
async def login_oauth2(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """OAuth2 compatible token login (works with Swagger Authorize button)."""
    user = await auth_service.authenticate(
        db,
        identifier=form_data.username,
        password=form_data.password,
    )
    token = await auth_service.issue_token_for_user(user)
    _set_auth_cookie(response, token.access_token, remember=True)
    return token


@router.post("/login/json", response_model=Token)
async def login_json(
    response: Response,
    credentials: LoginRequest,
    remember: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
):
    """Standard JSON login for web / frontend clients; sets an HttpOnly session cookie."""
    user = await auth_service.authenticate(
        db,
        identifier=credentials.email_or_username,
        password=credentials.password,
    )
    token = await auth_service.issue_token_for_user(user)
    _set_auth_cookie(response, token.access_token, remember=remember)
    return token


@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout(response: Response):
    """Clear the HttpOnly authentication cookie."""
    response.delete_cookie(
        key=settings.ACCESS_TOKEN_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=_cookie_samesite(),
    )
    return {"detail": "Logged out"}


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user),
):
    """Fetch profile of currently authenticated user."""
    return current_user

