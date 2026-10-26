# Calculator App

## Project assessment

This repository currently contains a small static calculator served by nginx.
It does not contain a backend API.

### Current files

- `index.html` - calculator page and client-side calculation logic.
- `Dockerfile` - builds an nginx image and copies `index.html` into the nginx document root.
- `scripts/integration.ps1` - builds and runs the nginx container, then checks that the page responds and contains `Calculator`.

There are currently no Python files, `pyproject.toml`, `requirements.txt`,
`package.json`, pytest configuration, or automated backend tests in this
repository.

## Runtime behavior

The application performs calculations in the browser. The client accepts
digits, decimal points, parentheses, and the four arithmetic operators. It
also supports clear, delete, equals, and keyboard input.

The calculation expression is restricted by a character allowlist before it
is evaluated. Invalid expressions and non-finite results are shown as
`Error`.

## Testing performed

### Test discovery

No pytest suite was found. Backend testing and coverage are not applicable to
the current repository because no backend source or backend test files exist.

### Docker integration test

Command:

```powershell
.\scripts\integration.ps1
```

Result: **blocked by the local environment**.

Docker is installed, but the Docker daemon is unavailable:

```text
failed to connect to the docker API
open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified
```

Start Docker Desktop and rerun the command to perform the container
integration check.

## Gaps and recommendations

1. If a backend is required, restore or add a backend service, its dependency
   manifest, and API tests before requesting pytest coverage.
2. Add a dedicated test suite for calculator behavior. It should cover normal
   arithmetic, decimals, negative numbers, malformed expressions, division by
   zero, and non-finite results.
3. Add a CI job that runs the test suite and Docker integration check with a
   working container engine.
4. Consider replacing dynamic expression evaluation with a parser if the
   calculator will accept input from untrusted or extended sources.
5. Add a health endpoint or equivalent only if a backend service is introduced.

## Re-running validation

After starting Docker Desktop:

```powershell
.\scripts\integration.ps1
```

The script removes its temporary integration container in a `finally` block.
