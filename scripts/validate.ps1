$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent (Split-Path -Parent $PSCommandPath)

Push-Location $projectRoot
try {
    Push-Location frontend
    if (-not (Test-Path node_modules)) {
        npm ci
        if ($LASTEXITCODE -ne 0) {
            throw "npm ci failed with exit code $LASTEXITCODE."
        }
    }
    npm test
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend tests failed with exit code $LASTEXITCODE."
    }
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed with exit code $LASTEXITCODE."
    }
    Pop-Location

    Push-Location backend
    uv run pytest -q
    if ($LASTEXITCODE -ne 0) {
        throw "Backend tests failed with exit code $LASTEXITCODE."
    }
    Pop-Location

    Push-Location ai-service
    uv run pytest -q
    if ($LASTEXITCODE -ne 0) {
        throw "AI service tests failed with exit code $LASTEXITCODE."
    }
    Pop-Location

    .\scripts\integration.ps1
    .\scripts\backend-integration.ps1
    Write-Output "Full project validation passed."
}
finally {
    while ((Get-Location).Path -ne $projectRoot) {
        Pop-Location
    }
    Pop-Location
}
