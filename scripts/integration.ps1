$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$imageName = "calculator-app:integration"
$containerName = "calculator-app-integration"

Push-Location $projectRoot
try {
    docker build --tag $imageName .
    $existingContainer = docker ps --all --filter "name=^/$containerName$" --format "{{.Names}}"
    if ($existingContainer -eq $containerName) {
        docker rm --force $containerName | Out-Null
    }
    docker run --detach --name $containerName --publish 127.0.0.1::8080 $imageName | Out-Null

    $port = docker port $containerName 8080/tcp
    if (-not $port) {
        throw "The calculator container did not publish port 8080."
    }

    $portNumber = ($port -split ":")[-1]
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$portNumber" -UseBasicParsing
    if ($response.StatusCode -ne 200 -or $response.Content -notmatch "Calculator") {
        throw "The calculator page failed the integration check."
    }

    Write-Output "Integration check passed."
}
finally {
    $existingContainer = docker ps --all --filter "name=^/$containerName$" --format "{{.Names}}"
    if ($existingContainer -eq $containerName) {
        docker rm --force $containerName | Out-Null
    }
    Pop-Location
}
