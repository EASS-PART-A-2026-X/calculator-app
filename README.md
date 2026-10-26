# Calculator App

A fast, installable calculator with a React/Vite frontend and an optional FastAPI backend.

![Calculator UI](docs/screenshot.png)

## Features

- Arithmetic with correct precedence, parentheses, decimals, percentages (`%`) and sign toggle (`±`)
- Safe parser, with no `eval`
- Full keyboard support: digits and operators, `Enter` to calculate, `Backspace` to delete, `Esc` to clear
- History of your last five results, kept across reloads
- Preferences for precision, notation (auto, fixed, scientific), language (English, German), compact keypad and touch feedback
- Installable PWA that works offline
- Respects reduced-motion, high-contrast and forced-colors settings
- Error boundary with a recovery screen if the UI crashes

The frontend calculates entirely in the browser and does not need the backend.

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend/` | React UI, expression engine, unit tests (`src/*.test.js`), Playwright e2e tests (`e2e/`) |
| `backend/` | FastAPI `/calculate`, `/healthz`, `/readyz`, with optional MQTT event publishing |
| `Dockerfile` | Production frontend image (nginx) |
| `backend/Dockerfile` | Backend image (Uvicorn) |
| `scripts/` | Validation and container smoke-test scripts |
| `.github/workflows/ci.yml` | CI: frontend tests and build, backend tests, container smoke tests |

## Run locally

```powershell
cd frontend
npm install
npm run dev
```

Backend (optional):

```powershell
cd backend
pip install fastapi paho-mqtt "uvicorn[standard]" httpx pytest
uvicorn main:app --reload
```

To publish `calculation.created` events, set `MQTT_HOST`. You can also set `MQTT_PORT` (default `1883`) and `MQTT_TOPIC` (default `calculator/events`). Publishing is best effort and never fails a request.

## Test

```powershell
# Frontend unit tests, build, and browser e2e tests
cd frontend
npm test
npm run build
npx playwright install chromium
npm run e2e

# Backend
cd backend
python -m pytest -q

# Everything, from the repository root
.\scripts\validate.ps1
```

Container smoke tests: `.\scripts\integration.ps1` (frontend) and `.\scripts\backend-integration.ps1` (backend).
