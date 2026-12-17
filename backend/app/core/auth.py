from functools import lru_cache

import firebase_admin
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials, get_app, initialize_app
from firebase_admin.exceptions import FirebaseError

from app.core.config import get_settings

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def _firebase_app():
    try:
        return get_app()
    except ValueError:
        project_id = get_settings().firebase_project_id
        options = {"projectId": project_id} if project_id else None
        service_account_path = get_settings().firebase_service_account_path
        try:
            credential = credentials.Certificate(service_account_path) if service_account_path else None
        except FileNotFoundError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Firebase Admin credentials are missing. Check FIREBASE_SERVICE_ACCOUNT_PATH in the root .env file.",
            ) from None
        return initialize_app(credential=credential, options=options)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in is required")
    try:
        decoded = firebase_auth.verify_id_token(credentials.credentials, app=_firebase_app())
        uid = decoded.get("uid")
        if not uid:
            raise ValueError("Token has no user identifier")
        return uid
    except (FirebaseError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session is invalid or expired",
        ) from None
