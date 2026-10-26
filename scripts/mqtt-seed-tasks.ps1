$ErrorActionPreference = "Stop"

$brokerContainer = "copilot-mqtt"
$topicRoot = "copilot/project/tasks"
$tasks = @(
    @{
        id = "frontend-e2e"
        title = "Add browser-level calculator flow coverage"
        priority = "high"
        status = "ready"
        acceptance = "Automate expression entry, equals, error display, history, and clear-history behavior."
    },
    @{
        id = "mqtt-event-test"
        title = "Test calculation event delivery"
        priority = "high"
        status = "ready"
        acceptance = "Start the backend with MQTT_HOST and verify calculation.created reaches the configured topic."
    },
    @{
        id = "dependency-pinning"
        title = "Pin production dependency versions"
        priority = "medium"
        status = "ready"
        acceptance = "Use reproducible dependency versions for frontend and backend image builds."
    },
    @{
        id = "observability"
        title = "Add structured request and event metrics"
        priority = "medium"
        status = "backlog"
        acceptance = "Expose request counts, calculation failures, and MQTT publish failures without sensitive payloads."
    },
    @{
        id = "deployment"
        title = "Define deployment environment configuration"
        priority = "medium"
        status = "backlog"
        acceptance = "Document production URLs, MQTT authentication, secrets handling, and rollback steps."
    }
)

$running = docker ps --filter "name=^/$brokerContainer$" --format "{{.Names}}"
if ($running -ne $brokerContainer) {
    throw "MQTT broker container '$brokerContainer' is not running."
}

foreach ($task in $tasks) {
    $payload = @{
        event = "project.task"
        task = $task
        source = "copilot-session"
    } | ConvertTo-Json -Compress
    $topic = "$topicRoot/$($task.id)"
    $encodedPayload = [Convert]::ToBase64String(
        [Text.Encoding]::UTF8.GetBytes($payload)
    )
    $publishCommand = "echo $encodedPayload | base64 -d | mosquitto_pub -h localhost -t '$topic' -q 1 -r -l"
    docker exec $brokerContainer sh -c $publishCommand
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to publish task '$($task.id)'."
    }
}

Write-Output "Published $($tasks.Count) retained project tasks under $topicRoot/."
