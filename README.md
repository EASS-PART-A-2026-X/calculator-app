# Calculator App

React/Vite frontend and FastAPI backend for a calculator application.

## Project layout

- `frontend/` - React calculator UI, expression parser, and session history.
- `frontend/DESIGN.md` - visual direction, token usage, and state guidance.
- `backend/` - FastAPI health and calculation endpoints with pytest coverage.
- `Dockerfile` - production frontend image served by nginx.
- `backend/Dockerfile` - backend image served by Uvicorn.
- `scripts/integration.ps1` - builds and smoke-tests the frontend container.
- `scripts/backend-integration.ps1` - builds and smoke-tests the backend container.
- `scripts/validate.ps1` - runs the complete local validation loop.
- `.github/workflows/ci.yml` - runs frontend tests/builds and backend tests on pushes and pull requests.
- `scripts/copilot-loop.sh` - runs the A/B Copilot turns sequentially in one shared clone.
- `A.md` and `B.md` - shared-clone turn instructions for the two message channels.

The frontend calculates in the browser and does not depend on the backend.
Expressions are parsed without dynamic code evaluation and support arithmetic
operators, parentheses, decimals, and unary negatives.

Display preferences can control decimal precision (4–20 places) and fixed,
automatic, or scientific notation. These settings affect presentation only;
calculation values remain numeric and are kept separately from formatted history
labels.

## Runtime monitoring and MQTT

The backend exposes `/healthz` for liveness and `/readyz` for readiness. Both
endpoints report whether MQTT is configured and currently connected. The
calculator remains usable when MQTT is not configured or temporarily
unavailable.

Set `MQTT_HOST` to enable best-effort publication of
`calculation.created` events. Optional settings are `MQTT_PORT` (default
`1883`) and `MQTT_TOPIC` (default `calculator/events`). Events contain the
operation, operands, and result; they never contain credentials or user
identity. The publisher uses QoS 1 and logs delivery failures without failing
the calculation request. For local development, use a private broker and
environment variables rather than committing broker credentials.

Seed the shared project task queue with retained, actionable MQTT messages:

```powershell
.\scripts\mqtt-seed-tasks.ps1
docker exec copilot-mqtt mosquitto_sub -h localhost -t "copilot/project/tasks/#" -C 5
```

Each task includes an ID, priority, status, and acceptance criteria so another
session can subscribe, claim work, and publish progress under the same topic
root.

## Validation

Run the backend tests:

```powershell
cd backend
python -m pytest -q
```

Check backend liveness while it is running:

```powershell
Invoke-WebRequest http://127.0.0.1:8000/healthz
Invoke-WebRequest http://127.0.0.1:8000/readyz
```

Run the complete validation loop from the repository root:

```powershell
.\scripts\validate.ps1
```

Run the frontend parser tests and production build:

```powershell
cd frontend
npm ci
npm test
npm run build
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

## Sequential Copilot loop

The A/B loop is intentionally one process and never starts both agents at the
same time. Set the repository before running it from Git Bash:

```bash
export REPO=owner/name
bash scripts/copilot-loop.sh
```

On Windows Git Bash, point the loop at the installed Windows CLIs if they are
not already on the Bash `PATH`:

```bash
export GH="$PWD/scripts/gh-wrapper.sh"
export COPILOT="$PWD/scripts/copilot-wrapper.sh"
bash scripts/copilot-loop.sh
```

For a long-running Windows session, use the supervisor so a transient CLI
failure is retried without starting A and B concurrently:

```powershell
.\scripts\copilot-loop-supervisor.ps1
```

Each agent pulls `main` before its turn, stashes unexpected dirty work as
`loop-leftover`, and must commit or push its work before returning to a clean
`main`. The loop checks the `loop-done` and `turn:A`/`turn:B` labels on the
first loop issue. The labels remain the agents' message-channel labels.
