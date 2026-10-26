$ErrorActionPreference = "Continue"

$projectPath = "C:\Users\ori\calculator-app"
$repo = "EASS-PART-A-2026-X/calculator-app"
$logPath = Join-Path $projectPath ".copilot-loop-supervisor.log"

while ($true) {
    $command = "cd /mnt/c/Users/ori/calculator-app && export REPO=$repo && export GH=/mnt/c/Users/ori/calculator-app/scripts/gh-wrapper.sh && export COPILOT=/mnt/c/Users/ori/calculator-app/scripts/copilot-wrapper.sh && bash scripts/copilot-loop.sh"
    & bash -lc $command 2>&1 | Tee-Object -FilePath $logPath -Append
    Add-Content -Path $logPath -Value "$(Get-Date -Format o) loop exited with code $LASTEXITCODE; retrying in 10 seconds."
    Start-Sleep -Seconds 10
}
