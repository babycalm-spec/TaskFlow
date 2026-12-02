import hashlib
import os
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth_utils import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter()


def _smtp_settings():
    host = (os.getenv("SMTP_HOST") or "").strip()
    username = (os.getenv("SMTP_USERNAME") or "").strip()
    password = os.getenv("SMTP_PASSWORD")
    sender = (os.getenv("SMTP_FROM_EMAIL") or username).strip()
    if not host or not sender or bool(username) != bool(password):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email is not configured. Contact the administrator.",
        )

    try:
        port = int(os.getenv("SMTP_PORT", "587"))
        use_ssl_value = os.getenv("SMTP_USE_SSL", "false").lower()
        use_tls_value = os.getenv("SMTP_USE_TLS", "true").lower()
        if (
            not 1 <= port <= 65535
            or use_ssl_value not in {"true", "false"}
            or use_tls_value not in {"true", "false"}
        ):
            raise ValueError
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email is not configured. Contact the administrator.",
        )
    return (
        host, sender, username, password, port,
        use_tls_value == "true", use_ssl_value == "true",
    )


def _send_password_reset_email(recipient: str, reset_url: str) -> None:
    host, sender, username, password, port, use_tls, use_ssl = _smtp_settings()

    try:
        message = EmailMessage()
        message["Subject"] = "Reset your TaskFlow password"
        message["From"] = sender
        message["To"] = recipient
        message.set_content(
            "A password reset was requested for your TaskFlow account.\n\n"
            f"Use this link within 30 minutes to choose a new password:\n{reset_url}\n\n"
            "If you did not request this, you can ignore this email."
        )

        if use_ssl:
            smtp = smtplib.SMTP_SSL(
                host, port, timeout=10, context=ssl.create_default_context()
            )
        else:
            smtp = smtplib.SMTP(host, port, timeout=10)
        with smtp:
            if use_tls and not use_ssl:
                smtp.starttls(context=ssl.create_default_context())
            if username and password:
                smtp.login(username, password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException, ValueError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email could not be sent. Please try again later.",
        )


def _password_reset_delivery_mode() -> str:
    mode = os.getenv("PASSWORD_RESET_DELIVERY", "smtp").strip().lower()
    app_environment = os.getenv("APP_ENV", "production").strip().lower()
    if mode == "console":
        if app_environment != "development":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Console password reset delivery is only available in development.",
            )
        return mode
    if mode != "smtp":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset delivery mode is not configured correctly.",
        )
    _smtp_settings()
    return mode


def _deliver_password_reset_email(
    recipient: str,
    reset_url: str,
    delivery_mode: str,
) -> None:
    if delivery_mode == "console":
        try:
            print(f"[TaskFlow development password reset] {reset_url}", flush=True)
        except OSError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Password reset link could not be written to the development console.",
            )
        return
    _send_password_reset_email(recipient, reset_url)


@router.post("/signup", response_model=schemas.Token, status_code=status.HTTP_201_CREATED)
def signup(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists",
        )
    user = models.User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": user.id})
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.post("/forgot-password", status_code=status.HTTP_200_OK)
def request_password_reset(
    payload: schemas.PasswordResetRequest,
    db: Session = Depends(get_db),
):
    delivery_mode = _password_reset_delivery_mode()
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if user is None:
        return {"message": "If an account exists for that email, a reset link has been sent."}

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    db.query(models.PasswordResetToken).filter(
        models.PasswordResetToken.user_id == user.id
    ).delete(synchronize_session=False)
    db.add(models.PasswordResetToken(
        token_hash=token_hash,
        user_id=user.id,
        expires_at=int(time.time()) + 30 * 60,
    ))
    db.commit()

    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")
    reset_url = f"{frontend_url}/login#{urlencode({'reset_token': raw_token})}"
    try:
        _deliver_password_reset_email(user.email, reset_url, delivery_mode)
    except HTTPException:
        db.query(models.PasswordResetToken).filter(
            models.PasswordResetToken.token_hash == token_hash
        ).delete(synchronize_session=False)
        db.commit()
        raise

    return {"message": "If an account exists for that email, a reset link has been sent."}


@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(payload: schemas.PasswordReset, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    reset_record = db.query(models.PasswordResetToken).filter(
        models.PasswordResetToken.token_hash == token_hash
    ).first()
    if reset_record is None or reset_record.expires_at <= int(time.time()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        )

    user = db.query(models.User).filter(models.User.id == reset_record.user_id).first()
    if user is None:
        db.delete(reset_record)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        )

    user.hashed_password = hash_password(payload.new_password)
    db.query(models.PasswordResetToken).filter(
        models.PasswordResetToken.user_id == user.id
    ).delete(synchronize_session=False)
    db.commit()
    return {"message": "Password updated successfully."}


@router.post("/login", response_model=schemas.Token)
def login(payload: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    token = create_access_token({"sub": user.id})
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.get("/me", response_model=schemas.UserOut)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


@router.put("/profile", response_model=schemas.UserOut)
def update_profile(
    payload: schemas.UserUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the current user's profile and location."""
    # If email is changing, check it isn't already taken
    if payload.email and payload.email != current_user.email:
        taken = db.query(models.User).filter(
            models.User.email == payload.email,
            models.User.id   != current_user.id,
        ).first()
        if taken:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This email is already in use by another account",
            )

    # Apply only the fields that were actually sent
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return current_user


@router.put("/password", status_code=status.HTTP_200_OK)
def change_password(
    payload: schemas.PasswordChange,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change the current user's password."""
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}