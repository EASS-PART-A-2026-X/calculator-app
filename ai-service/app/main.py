"""AI service API. Reached only by the backend, never by the browser."""

import asyncio
import os
import secrets

from fastapi import FastAPI, Header, HTTPException
from pydantic_ai import Agent
from pydantic_ai.exceptions import ModelAPIError, ModelHTTPError, UnexpectedModelBehavior

from app.agent import build_agent
from app.offline import Unparseable
from app.schemas import ParsedCalculation, ParseRequest


def docs_enabled() -> bool:
    """API_DOCS=on|off decides. Unset: off on Vercel (it sets VERCEL), on everywhere else (local, Compose, CI)."""
    setting = os.environ.get("API_DOCS", "").strip().lower()
    if setting in ("on", "off"):
        return setting == "on"
    return not os.environ.get("VERCEL")


def create_app(agent: Agent | None = None, timeout_seconds: float | None = None, docs: bool | None = None) -> FastAPI:
    """Tests pass their own agent (TestModel / FunctionModel), timeout and docs switch."""
    # Security: the public cloud service has no /docs, /redoc or /openapi.json.
    show_docs = docs_enabled() if docs is None else docs
    app = FastAPI(
        title="CALCULATO AI service",
        version="1.0.0",
        docs_url="/docs" if show_docs else None,
        redoc_url="/redoc" if show_docs else None,
        openapi_url="/openapi.json" if show_docs else None,
    )
    the_agent = agent or build_agent()
    timeout = timeout_seconds or float(os.environ.get("AI_MODEL_TIMEOUT_SECONDS", "20"))

    @app.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/parse", response_model=ParsedCalculation, tags=["ai"])
    async def parse(request: ParseRequest, x_internal_token: str | None = Header(default=None)) -> ParsedCalculation:
        # Cloud only: when AI_SERVICE_TOKEN is set, only the backend (which knows it) may call us.
        expected = os.environ.get("AI_SERVICE_TOKEN", "")
        if expected and not secrets.compare_digest(x_internal_token or "", expected):
            raise HTTPException(status_code=401, detail="Missing or wrong internal token.")
        try:
            result = await asyncio.wait_for(the_agent.run(request.text), timeout=timeout)
        except Unparseable as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except UnexpectedModelBehavior as error:
            raise HTTPException(status_code=422, detail="The model did not return a usable calculation.") from error
        except TimeoutError as error:
            raise HTTPException(status_code=504, detail="The AI model timed out.") from error
        except ModelHTTPError as error:
            if error.status_code == 429:
                raise HTTPException(status_code=429, detail="The AI model is rate limited. Try again later.") from error
            if error.status_code in (408, 504):
                raise HTTPException(status_code=504, detail="The AI model timed out.") from error
            raise HTTPException(status_code=502, detail="The AI model failed.") from error
        except ModelAPIError as error:  # e.g. the provider could not be reached at all
            raise HTTPException(status_code=502, detail="The AI model failed.") from error
        return result.output

    return app


app = create_app()
