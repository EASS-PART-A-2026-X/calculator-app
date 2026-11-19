"""AI service API. Reached only by the backend, never by the browser."""

import asyncio
import os

from fastapi import FastAPI, HTTPException
from pydantic_ai import Agent
from pydantic_ai.exceptions import ModelHTTPError, UnexpectedModelBehavior

from app.agent import build_agent
from app.offline import Unparseable
from app.schemas import ParsedCalculation, ParseRequest


def create_app(agent: Agent | None = None, timeout_seconds: float | None = None) -> FastAPI:
    """Tests pass their own agent (TestModel / FunctionModel) and timeout."""
    app = FastAPI(title="CALCULATO AI service", version="1.0.0")
    the_agent = agent or build_agent()
    timeout = timeout_seconds or float(os.environ.get("AI_MODEL_TIMEOUT_SECONDS", "20"))

    @app.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/parse", response_model=ParsedCalculation, tags=["ai"])
    async def parse(request: ParseRequest) -> ParsedCalculation:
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
        return result.output

    return app


app = create_app()
