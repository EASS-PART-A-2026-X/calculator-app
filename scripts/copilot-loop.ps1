$ErrorActionPreference = "Stop"

$repo = if ($env:REPO) { $env:REPO } else { "EASS-PART-A-2026-X/calculator-app" }
$root = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$lockPath = Join-Path $root ".copilot-loop.lock"
$logPath = Join-Path $root ".copilot-loop.log"
$errorLogPath = Join-Path $root ".copilot-loop-errors.log"
$copilot = Join-Path $env:LOCALAPPDATA "GitHubCopilotCLI\copilot.exe"

if (Test-Path $lockPath) {
    throw "Another Copilot loop is already running."
}
New-Item -ItemType Directory -Path $lockPath | Out-Null

try {
    for ($iteration = 1; $iteration -le 100; $iteration++) {
        foreach ($agent in @("A", "B")) {
            $issue = gh issue list -R $repo -l loop --state all --json number | ConvertFrom-Json
            if (-not $issue) {
                throw "No loop control issue found."
            }
            $details = gh issue view $issue[0].number -R $repo --json labels,state | ConvertFrom-Json
            $labels = @($details.labels | ForEach-Object { $_.name })
            if ($labels -contains "loop-done") {
                exit 0
            }
            if ($labels -notcontains "turn:$agent") {
                continue
            }

            $prompt = Get-Content (Join-Path $root "$agent.md") -Raw
            $prompt = "$prompt`niter=$iteration"
            $previousErrorActionPreference = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            & $copilot -p $prompt --allow-all-tools 1>> $logPath 2>> $errorLogPath
            $agentExitCode = $LASTEXITCODE
            $ErrorActionPreference = $previousErrorActionPreference
            if ($agentExitCode -ne 0) {
                Add-Content $logPath "$(Get-Date -Format o) agent=$agent iteration=$iteration status=failed"
            }

            $next = if ($agent -eq "A") { "B" } else { "A" }
            gh issue edit $issue[0].number -R $repo --remove-label "turn:$agent" --add-label "turn:$next" | Out-Null
        }
    }
}
finally {
    Remove-Item $lockPath -Force -ErrorAction SilentlyContinue
}
