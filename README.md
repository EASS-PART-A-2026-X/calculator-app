# Calculator App

React/Vite frontend and FastAPI backend for a calculator application.

## Project layout

- `frontend/` - React calculator UI, expression parser, and session history.
- `backend/` - FastAPI health and calculation endpoints with pytest coverage.
- `Dockerfile` - production frontend image served by nginx.
- `backend/Dockerfile` - backend image served by Uvicorn.
- `scripts/integration.ps1` - builds and smoke-tests the frontend container.
- `scripts/backend-integration.ps1` - builds and smoke-tests the backend container.

The frontend calculates in the browser and does not depend on the backend.
Expressions are parsed without dynamic code evaluation and support arithmetic
operators, parentheses, decimals, and unary negatives.

## Validation

Run the backend tests:

```powershell
cd backend
python -m pytest -q
```

Build and smoke-test the frontend container:

```powershell
.\scripts\integration.ps1
```

Build and smoke-test the backend container:

```powershell
.\scripts\backend-integration.ps1
```

Run the frontend locally:

```powershell
cd frontend
npm install
npm run dev
```

Generated build output, dependencies, Python caches, and coverage files are
excluded by `.gitignore`.
