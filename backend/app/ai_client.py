"""Client for the ai-service. The backend is the only caller; the browser never talks to it."""

import os
import time

import httpx


class AIUnavailable(Exception):
    """The AI service is down, too slow, rate limited or failing. Maps to HTTP 503."""


class AIRejected(Exception):
    """The AI service understood the request but could not parse the text. Maps to HTTP 422."""


class AIClient:
    def __init__(
        self,
        base_url: str | None = None,
        timeout: float | None = None,
        retries: int = 1,
        backoff: float = 0.2,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self.base_url = base_url or os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8001")
        self.timeout = timeout or float(os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "5"))
        self.retries = retries
        self.backoff = backoff
        self.transport = transport  # tests pass httpx.MockTransport here
        # Shared secret for the cloud deployment. Unset locally, so no header is sent.
        token = os.getenv("AI_SERVICE_TOKEN", "")
        self.headers = {"X-Internal-Token": token} if token else {}

    def parse(self, text: str) -> dict:
        """Return {operation, a, b, explanation}. Raises AIUnavailable or AIRejected."""
        last_problem = "AI service did not answer"
        for attempt in range(self.retries + 1):
            if attempt:
                time.sleep(self.backoff * attempt)  # simple backoff: 0.2s, 0.4s, ...
            try:
                with httpx.Client(
                    base_url=self.base_url, timeout=self.timeout, transport=self.transport, headers=self.headers
                ) as client:
                    response = client.post("/parse", json={"text": text})
            except httpx.HTTPError as error:  # connection refused, timeout, ...
                last_problem = f"AI service unreachable ({type(error).__name__})"
                continue  # network errors are retried

            if response.status_code == 200:
                return response.json()
            if response.status_code == 422:
                raise AIRejected(_detail(response))
            if response.status_code in (500, 502, 503):
                last_problem = f"AI service error ({response.status_code})"
                continue  # transient 5xx are retried
            # 429, 504 and everything else: do not hammer a struggling service
            raise AIUnavailable(f"AI service answered {response.status_code}: {_detail(response)}")
        raise AIUnavailable(last_problem)


def _detail(response: httpx.Response) -> str:
    try:
        detail = response.json().get("detail")
    except ValueError:
        detail = None
    return detail if isinstance(detail, str) else "no details"
