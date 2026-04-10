# Build and copy Track Editor to the Pi (port 8088 — avoids 8087 Kart Racer, 8080/8082/8084 other apps).
# Usage: .\deploy-track-editor.ps1
# Optional: .\deploy-track-editor.ps1 -PiHost "dan@192.168.0.48" -NoRestart

param(
    [string] $PiHost = "dan@Dans-pi5.local",
    [string] $RemoteDir = "/home/dan/Track-Editor",
    [switch] $NoRestart
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot

Push-Location $here
try {
    npm run build
} finally {
    Pop-Location
}

$dist = Join-Path $here "dist"
if (-not (Test-Path $dist)) {
    throw "dist/ missing after build"
}

Write-Host "scp dist/ -> ${PiHost}:${RemoteDir}/dist/"
ssh $PiHost "mkdir -p $RemoteDir"
scp -r "$dist" "${PiHost}:${RemoteDir}/"

foreach ($f in @("server.js", "package.json")) {
    $p = Join-Path $here $f
    if (Test-Path $p) {
        Write-Host "scp $f -> ${PiHost}:${RemoteDir}/"
        scp $p "${PiHost}:${RemoteDir}/"
    }
}

Write-Host "Done. LAN: http://192.168.0.48:8088/"

if (-not $NoRestart) {
    Write-Host "Restarting on Pi..."
    ssh $PiHost "sudo systemctl restart track-editor"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "No systemd unit - freeing :8088 and starting node..."
        $remoteCmd = 'cd ' + $RemoteDir + '; fuser -k 8088/tcp 2>/dev/null; sleep 1; HOST=0.0.0.0 PORT=8088 nohup node server.js >> /tmp/track-editor.log 2>&1 &'
        ssh $PiHost $remoteCmd
    }
} else {
    Write-Host "Skipped restart (-NoRestart)."
}
