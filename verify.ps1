<#
.SYNOPSIS
  Repeatable local verification for Sledge Classroom.

.DESCRIPTION
  Runs the frontend tests, Worker tests, JavaScript syntax checks, and Firebase
  Hosting configuration checks. Returns a non-zero exit code if any required
  check fails. This script does not deploy, commit, push, or modify files.

.NOTES
  Run from the repository root:
    .\verify.ps1
#>

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

$failures = @()

function Invoke-Check {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][scriptblock]$Action
    )

    Write-Host ""
    Write-Host "=== $Name ===" -ForegroundColor Cyan
    try {
        & $Action
        if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
            throw "Exit code $LASTEXITCODE"
        }
        Write-Host "PASS: $Name" -ForegroundColor Green
    } catch {
        Write-Host "FAIL: $Name" -ForegroundColor Red
        Write-Host $_.Exception.Message
        $script:failures += $Name
    }
}

Invoke-Check 'JavaScript syntax: app.js' {
    node --check app.js
}

Invoke-Check 'JavaScript syntax: bleach-easter-egg.js' {
    node --check bleach-easter-egg.js
}

Invoke-Check 'Frontend tests' {
    node --test "tests/*.test.js"
}

Invoke-Check 'Worker tests' {
    Push-Location (Join-Path $repoRoot 'worker')
    try {
        node --test "test/*.test.js"
    } finally {
        Pop-Location
    }
}

Invoke-Check 'Firebase Hosting configuration' {
    node -e "const fs=require('fs');const j=JSON.parse(fs.readFileSync('firebase.json','utf8'));const i=j.hosting.ignore||[];for (const required of ['tests/**','docs/**','worker/**']){if(!i.includes(required)){throw new Error('Missing ignore entry: '+required);}} if(j.hosting.public!=='.'){throw new Error('Unexpected hosting public directory: '+j.hosting.public);} console.log('Hosting ignore and public directory OK');"
}

Write-Host ""
if ($failures.Count -gt 0) {
    Write-Host "VERIFICATION FAILED: $($failures -join ', ')" -ForegroundColor Red
    exit 1
}

Write-Host "VERIFICATION PASSED" -ForegroundColor Green
exit 0