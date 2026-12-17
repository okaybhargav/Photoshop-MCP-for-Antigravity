$ErrorActionPreference = "Continue"
Write-Host "=== Photoshop MCP Diagnostics ===" -ForegroundColor Cyan

$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    Write-Host "[OK] Node.js: $($node.Source) ($(& node -v))" -ForegroundColor Green
} else {
    Write-Host "[FAIL] Node.js not found in PATH" -ForegroundColor Red
}

$nm = Join-Path (Split-Path $PSScriptRoot -Parent) "node_modules\@modelcontextprotocol\sdk"
if (Test-Path $nm) {
    Write-Host "[OK] @modelcontextprotocol/sdk installed" -ForegroundColor Green
} else {
    Write-Host "[WARN] node_modules missing - run 'npm install'" -ForegroundColor Yellow
}

$cfg = Join-Path $env:USERPROFILE ".gemini\config\mcp_config.json"
if (Test-Path $cfg) {
    $raw = Get-Content $cfg -Raw
    if ($raw -match '"photoshop"') {
        Write-Host "[OK] 'photoshop' registered in $cfg" -ForegroundColor Green
    } else {
        Write-Host "[WARN] 'photoshop' entry missing in $cfg" -ForegroundColor Yellow
    }
}

try {
    $ps = [Runtime.InteropServices.Marshal]::GetActiveObject("Photoshop.Application")
    Write-Host "[OK] Connected to running $($ps.Name) $($ps.Version) (Docs: $($ps.Documents.Count))" -ForegroundColor Green
} catch {
    Write-Host "[WARN] No active Photoshop instance detected via COM (launch Photoshop as same user privilege)" -ForegroundColor Yellow
}
