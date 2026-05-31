param(
    [switch]$SkipCheck
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

$host.UI.RawUI.WindowTitle = "FolderMatrix"
$checkPassed = $true

function Write-Step($msg) {
    Write-Host "  -> $msg" -ForegroundColor Yellow
}

function Write-Ok($msg) {
    Write-Host "  [OK] $msg" -ForegroundColor Green
}

function Write-Warn($msg) {
    Write-Host "  [!] $msg" -ForegroundColor DarkYellow
}

function Write-Fail($msg) {
    Write-Host "  [FAIL] $msg" -ForegroundColor Red
    $script:checkPassed = $false
}

Clear-Host
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "  FolderMatrix - Quick Startup" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

if (-not $SkipCheck) {
    # 1. Database
    $dbPath = "data/foldermatrix.db"
    if (Test-Path $dbPath) {
        $size = [math]::Round((Get-Item $dbPath).Length / 1MB, 1)
        Write-Ok "Database ($size MB)"
    } else {
        Write-Warn "Database not found, will be created on startup"
    }

    # 2. node_modules
    if (-not (Test-Path "node_modules")) {
        Write-Step "Installing dependencies..."
        npm install --no-fund --no-audit 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Ok "Dependencies installed" }
        else { Write-Fail "npm install failed"; exit 1 }
    } else {
        Write-Ok "Dependencies ready"
    }

    # 3. Build
    $mainOk = Test-Path "dist/main/main.js"
    $preloadOk = Test-Path "dist/main/preload.js"
    $rendererOk = Test-Path "dist/renderer/index.html"

    if (-not $mainOk) {
        Write-Step "Building main process..."
        npx tsc -p tsconfig.main.json 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Ok "Main process built" }
        else { Write-Fail "Main process build failed"; exit 1 }
    }
    if (-not $preloadOk) {
        Write-Step "Building preload script..."
        npx tsc -p tsconfig.preload.json 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Ok "Preload script built" }
        else { Write-Fail "Preload build failed"; exit 1 }
    }
    if (-not $rendererOk) {
        Write-Step "Building renderer..."
        npx vite build 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Ok "Renderer built" }
        else { Write-Fail "Renderer build failed"; exit 1 }
    }
    if ($mainOk -and $preloadOk -and $rendererOk) {
        Write-Ok "Build artifacts ready"
    }
}

Write-Host ""
Write-Host "====================================" -ForegroundColor Green
if ($checkPassed) {
    Write-Host "  All checks passed, starting..." -ForegroundColor Green
} else {
    Write-Host "  Starting (with warnings)..." -ForegroundColor Yellow
}
Write-Host "====================================" -ForegroundColor Green
Write-Host ""

npx electron .

if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 0) {
    Write-Host "App exited with code: $LASTEXITCODE" -ForegroundColor Red
    Write-Host "Press any key to exit..."
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}
