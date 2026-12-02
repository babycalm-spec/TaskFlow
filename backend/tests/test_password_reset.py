import os
import smtplib
import unittest
from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
import time
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import models
from auth_utils import hash_password
from database import Base, get_db
from routers import auth


class FakeSMTP:
    messages = []

    def __init__(self, *args, **kwargs):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def starttls(self, **kwargs):
        pass

    def login(self, username, password):
        pass

    def send_message(self, message):
        self.messages.append(message)


class FailingSMTP(FakeSMTP):
    def send_message(self, message):
        raise smtplib.SMTPException("delivery failed")


class PasswordResetTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.session_factory = sessionmaker(bind=self.engine)
        self.app = FastAPI()
        self.app.include_router(auth.router, prefix="/api/auth")

        def override_get_db():
            db = self.session_factory()
            try:
                yield db
            finally:
                db.close()

        self.app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(self.app)
        FakeSMTP.messages.clear()
        with self.session_factory() as db:
            db.add(models.User(
                name="Test User",
                email="person@example.com",
                hashed_password=hash_password("old-password"),
            ))
            db.commit()

    def tearDown(self):
        self.client.close()
        self.engine.dispose()

    def test_reset_email_updates_password_and_token_is_single_use(self):
        settings = {
            "SMTP_HOST": "smtp.example.com",
            "SMTP_PORT": "587",
            "SMTP_FROM_EMAIL": "no-reply@example.com",
            "SMTP_USE_TLS": "true",
            "SMTP_USE_SSL": "false",
            "FRONTEND_URL": "http://localhost:3000",
        }
        with patch.dict(os.environ, settings, clear=True), patch(
            "routers.auth.smtplib.SMTP", FakeSMTP
        ):
            request = self.client.post(
                "/api/auth/forgot-password",
                json={"email": "person@example.com"},
            )
            self.assertEqual(request.status_code, 200)
            self.assertEqual(len(FakeSMTP.messages), 1)
            self.assertNotIn("reset_token", request.text)

            email_body = FakeSMTP.messages[0].get_content()
            reset_url = next(
                line for line in email_body.splitlines()
                if line.startswith("http://localhost:3000/login#")
            )
            token = parse_qs(urlparse(reset_url).fragment)["reset_token"][0]

            reset = self.client.post(
                "/api/auth/reset-password",
                json={"token": token, "new_password": "new-password"},
            )
            self.assertEqual(reset.status_code, 200)
            self.assertNotIn(token, reset.text)

            replay = self.client.post(
                "/api/auth/reset-password",
                json={"token": token, "new_password": "another-password"},
            )
            self.assertEqual(replay.status_code, 400)
            self.assertEqual(
                self.client.post(
                    "/api/auth/login",
                    json={"email": "person@example.com", "password": "old-password"},
                ).status_code,
                401,
            )
            self.assertEqual(
                self.client.post(
                    "/api/auth/login",
                    json={"email": "person@example.com", "password": "new-password"},
                ).status_code,
                200,
            )

    def test_reset_request_reports_missing_smtp_configuration(self):
        with patch.dict(os.environ, {}, clear=True):
            response = self.client.post(
                "/api/auth/forgot-password",
                json={"email": "person@example.com"},
            )
        self.assertEqual(response.status_code, 503)
        self.assertIn("not configured", response.json()["detail"])

    def test_development_console_delivery_prints_link_but_not_in_response(self):
        settings = {
            "APP_ENV": "development",
            "PASSWORD_RESET_DELIVERY": "console",
            "FRONTEND_URL": "http://localhost:3000",
        }
        console = StringIO()
        with patch.dict(os.environ, settings, clear=True), redirect_stdout(console):
            self.assertEqual(auth._password_reset_delivery_mode(), "console")
            response = self.client.post(
                "/api/auth/forgot-password",
                json={"email": "person@example.com"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertNotIn("reset_token", response.text)
        self.assertNotIn("http://localhost:3000/login#", response.text)

        reset_url = next(
            line.split("] ", 1)[1]
            for line in console.getvalue().splitlines()
            if line.startswith("[TaskFlow development password reset] ")
        )
        token = parse_qs(urlparse(reset_url).fragment)["reset_token"][0]
        self.assertNotIn(token, response.text)

        with self.session_factory() as db:
            record = db.query(models.PasswordResetToken).one()
            self.assertEqual(record.token_hash, sha256(token.encode("utf-8")).hexdigest())
            self.assertGreater(record.expires_at - int(time.time()), 1790)
            self.assertLessEqual(record.expires_at - int(time.time()), 1800)

    def test_console_delivery_is_blocked_outside_development(self):
        settings = {
            "APP_ENV": "production",
            "PASSWORD_RESET_DELIVERY": "console",
        }
        console = StringIO()
        with patch.dict(os.environ, settings, clear=True), redirect_stdout(console):
            response = self.client.post(
                "/api/auth/forgot-password",
                json={"email": "person@example.com"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(console.getvalue(), "")
        with self.session_factory() as db:
            self.assertEqual(db.query(models.PasswordResetToken).count(), 0)

    def test_smtp_failure_does_not_report_success_or_leave_a_valid_token(self):
        settings = {
            "SMTP_HOST": "smtp.example.com",
            "SMTP_PORT": "587",
            "SMTP_FROM_EMAIL": "no-reply@example.com",
            "SMTP_USE_TLS": "true",
            "SMTP_USE_SSL": "false",
            "FRONTEND_URL": "http://localhost:3000",
        }
        with patch.dict(os.environ, settings, clear=True), patch(
            "routers.auth.smtplib.SMTP", FailingSMTP
        ):
            response = self.client.post(
                "/api/auth/forgot-password",
                json={"email": "person@example.com"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("could not be sent", response.json()["detail"])
        with self.session_factory() as db:
            self.assertEqual(db.query(models.PasswordResetToken).count(), 0)

    def test_reset_request_validates_email_and_rejects_unknown_tokens(self):
        invalid_email = self.client.post(
            "/api/auth/forgot-password",
            json={"email": "not-an-email"},
        )
        self.assertEqual(invalid_email.status_code, 422)

        invalid_token = self.client.post(
            "/api/auth/reset-password",
            json={"token": "invalid", "new_password": "new-password"},
        )
        self.assertEqual(invalid_token.status_code, 400)

        short_password = self.client.post(
            "/api/auth/reset-password",
            json={"token": "invalid", "new_password": "short"},
        )
        self.assertEqual(short_password.status_code, 422)


if __name__ == "__main__":
    unittest.main()
