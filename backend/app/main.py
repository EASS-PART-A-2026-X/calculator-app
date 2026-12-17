"""CALCULATO APP API: CRUD for saved calculations, persisted in SQLite."""

import logging
import os
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query, Request, Response, status
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlmodel import Session, func, select

from app.ai_client import AIClient, AIRejected, AIUnavailable
from app.db import get_session, init_db, make_engine
from app.models import (
    AIParseRequest,
    AIParseResponse,
    Calculation,
    CalculationCreate,
    CalculationPublic,
    CalculationUpdate,
    calculate,
    utc_now,
)

logger = logging.getLogger(__name__)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/calculations", tags=["calculations"])

PUBLIC_OWNER = "public"  # the shared bucket for callers that send no X-Client-Id (curl, Swagger, CI smoke steps)


def get_owner(x_client_id: Annotated[str | None, Header()] = None) -> str:
    """Who is calling. No header = the shared "public" bucket. A header must be a UUID v4 (the browser's id).

    This is not a login: the id is a secret the browser keeps, and whoever knows it owns those rows.
    """
    if x_client_id is None:
        return PUBLIC_OWNER
    try:
        client_id = uuid.UUID(x_client_id)
    except ValueError:
        client_id = None
    # Only the plain 36-character form is accepted; uuid.UUID alone also takes braces, "urn:uuid:" and so on.
    if client_id is None or client_id.version != 4 or str(client_id) != x_client_id.lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid X-Client-Id header.")
    return str(client_id)


OwnerDep = Annotated[str, Depends(get_owner)]


def limit_from_env(name: str, default: int) -> int:
    """A cap from the environment; a missing or broken value falls back to the default."""
    try:
        return int(os.getenv(name, ""))
    except ValueError:
        return default


def check_row_caps(session: Session, owner: str) -> None:
    """Security: a script must not be able to fill the free database. Checked on create only."""
    owned = session.exec(select(func.count()).select_from(Calculation).where(Calculation.owner_id == owner)).one()
    max_owned = limit_from_env("MAX_ROWS_PER_OWNER", 100)
    if owned >= max_owned:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Limit reached: up to {max_owned} saved calculations. Delete some first.",
        )
    total = session.exec(select(func.count()).select_from(Calculation)).one()
    if total >= limit_from_env("MAX_ROWS_TOTAL", 10000):
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Storage limit reached.")


def get_or_404(session: Session, calculation_id: int, owner: str) -> Calculation:
    calculation = session.get(Calculation, calculation_id)
    # Someone else's row looks exactly like a missing one, so its existence is not revealed.
    if calculation is None or calculation.owner_id != owner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Calculation not found")
    return calculation


@router.post("", response_model=CalculationPublic, status_code=status.HTTP_201_CREATED)
def create_calculation(payload: CalculationCreate, session: SessionDep, owner: OwnerDep) -> Calculation:
    check_row_caps(session, owner)
    calculation = Calculation(
        **payload.model_dump(),
        result=calculate(payload.operation, payload.a, payload.b),
        owner_id=owner,
    )
    session.add(calculation)
    session.commit()
    session.refresh(calculation)
    return calculation


@router.get("", response_model=list[CalculationPublic])
def list_calculations(
    session: SessionDep,
    owner: OwnerDep,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 100,
) -> list[Calculation]:
    statement = (
        select(Calculation).where(Calculation.owner_id == owner).order_by(Calculation.id).offset(offset).limit(limit)
    )
    return list(session.exec(statement).all())


@router.get("/{calculation_id}", response_model=CalculationPublic)
def read_calculation(calculation_id: int, session: SessionDep, owner: OwnerDep) -> Calculation:
    return get_or_404(session, calculation_id, owner)


@router.patch("/{calculation_id}", response_model=CalculationPublic)
def update_calculation(
    calculation_id: int, payload: CalculationUpdate, session: SessionDep, owner: OwnerDep
) -> Calculation:
    calculation = get_or_404(session, calculation_id, owner)
    merged = {
        "operation": calculation.operation,
        "a": calculation.a,
        "b": calculation.b,
        **payload.model_dump(exclude_unset=True),
    }
    # Re-validate the combined record so an update cannot create e.g. a divide-by-zero.
    try:
        validated = CalculationCreate.model_validate(merged)
    except ValidationError as error:
        raise RequestValidationError(error.errors(include_url=False, include_context=False)) from error

    for name, value in validated.model_dump().items():
        setattr(calculation, name, value)
    calculation.result = calculate(validated.operation, validated.a, validated.b)
    calculation.updated_at = utc_now()
    session.add(calculation)
    session.commit()
    session.refresh(calculation)
    return calculation


@router.delete("/{calculation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_calculation(calculation_id: int, session: SessionDep, owner: OwnerDep) -> Response:
    session.delete(get_or_404(session, calculation_id, owner))
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


ai_router = APIRouter(prefix="/ai", tags=["ai"])


@ai_router.post("/parse", response_model=AIParseResponse)
def ai_parse(payload: AIParseRequest, request: Request) -> dict:
    """Ask the AI service to read a sentence. Any AI failure becomes a 503; CRUD never depends on it."""
    try:
        return request.app.state.ai.parse(payload.text)
    except AIRejected as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except AIUnavailable as error:
        # Security: the real reason (upstream status, URL, message) goes to the server log only,
        # so a caller cannot learn how our services are wired together.
        logger.warning("AI service unavailable: %s", error)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI assistant unavailable. Try again later.",
        ) from error


def docs_enabled() -> bool:
    """API_DOCS=on|off decides. Unset: off on Vercel (it sets VERCEL), on everywhere else (local, Compose, CI)."""
    setting = os.getenv("API_DOCS", "").strip().lower()
    if setting in ("on", "off"):
        return setting == "on"
    return not os.getenv("VERCEL")


def create_app(
    database_url: str | None = None,
    ai_client: AIClient | None = None,
    docs: bool | None = None,
) -> FastAPI:
    """Build the app. Tests pass their own database URL, AI client and docs switch; production reads the environment."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.engine = make_engine(database_url)
        init_db(app.state.engine)
        yield
        app.state.engine.dispose()

    # Security: the public cloud API has no /docs, /redoc or /openapi.json (a ready-made "Try it out" for DELETE).
    show_docs = docs_enabled() if docs is None else docs
    app = FastAPI(
        title="CALCULATO APP API",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs" if show_docs else None,
        redoc_url="/redoc" if show_docs else None,
        openapi_url="/openapi.json" if show_docs else None,
    )
    app.state.ai = ai_client or AIClient()
    app.include_router(router)
    app.include_router(ai_router)

    @app.get("/health", tags=["health"])
    @app.get("/healthz", tags=["health"], include_in_schema=False)
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
