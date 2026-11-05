$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$imageName = "calculator-backend:integration"
$containerName = "calculator-backend-integration"

Push-Location $projectRoot
try {
    docker build --tag $imageName --file backend\Dockerfile backend
    $existingContainer = docker ps --all --filter "name=^/$containerName$" --format "{{.Names}}"
    if ($existingContainer -eq $containerName) {
        docker rm --force $containerName | Out-Null
    }
    docker run --detach --name $containerName --publish 127.0.0.1::8000 $imageName | Out-Null

    $port = docker port $containerName 8000/tcp
    if (-not $port) {
        throw "The backend container did not publish port 8000."
    }
    $portNumber = ($port -split ":")[-1]
    $uri = "http://127.0.0.1:$portNumber/healthz"
    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try {
            $health = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) {
                $ready = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    if (-not $ready) {
        throw "The backend container did not become ready."
    }

    if ($health.Content -notmatch '"status"\s*:\s*"ok"') {
        throw "The backend health check returned an unexpected response."
    }

    $body = @{ operation = "multiply"; a = 6; b = 7 } | ConvertTo-Json
    $result = Invoke-RestMethod -Uri "http://127.0.0.1:$portNumber/calculations" `
        -Method Post -ContentType "application/json" -Body $body
    if ($result.result -ne 42) {
        throw "Unexpected backend result: $($result.result)"
    }

    Write-Output "Backend integration check passed."
}
finally {
    $existingContainer = docker ps --all --filter "name=^/$containerName$" --format "{{.Names}}"
    if ($existingContainer -eq $containerName) {
        docker rm --force $containerName | Out-Null
    }
    Pop-Location
}
