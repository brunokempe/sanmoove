# Sobe o ambiente de desenvolvimento: site da SanMoove e, se existir ao lado, o caixa Balcão.
# Use pelo "iniciar-dev.bat". Com -NaoAbrir, não abre o navegador no fim.
param([switch]$NaoAbrir)

$ErrorActionPreference = 'Stop'
$site = Split-Path $PSScriptRoot -Parent
$caixa = Join-Path (Split-Path $site -Parent) 'balcao'

function Test-Port([int]$Port) {
    [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Start-System([string]$Name, [string]$Folder, [int[]]$Ports) {
    $busy = @($Ports | Where-Object { Test-Port $_ })
    if ($busy.Count -eq $Ports.Count) {
        Write-Host "$Name já está no ar." -ForegroundColor Yellow
        return $true
    }
    if ($busy.Count -gt 0) {
        Write-Host "$Name não subiu: a porta $($busy -join ', ') está ocupada. Feche a janela antiga dele e tente de novo." -ForegroundColor Red
        return $false
    }
    if (-not (Test-Path (Join-Path $Folder '.env'))) {
        Write-Host "$Name não subiu: falta o arquivo .env em $Folder (copie do .env.example)." -ForegroundColor Red
        return $false
    }
    if (-not (Test-Path (Join-Path $Folder 'node_modules'))) {
        Write-Host "$Name`: instalando dependências (só na primeira vez)..."
        Push-Location $Folder
        try { & npm.cmd install | Out-Host } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) {
            Write-Host "$Name não subiu: a instalação falhou." -ForegroundColor Red
            return $false
        }
    }
    Write-Host "Subindo $Name..."
    # cmd /k mantém a janela aberta se algo der errado, para dar tempo de ler o erro.
    Start-Process cmd.exe -ArgumentList '/k', "title $Name && npm run dev" -WorkingDirectory $Folder

    $limit = (Get-Date).AddSeconds(60)
    while (@($Ports | Where-Object { -not (Test-Port $_) }).Count -gt 0) {
        if ((Get-Date) -gt $limit) {
            Write-Host "$Name não respondeu em 1 minuto. Veja o erro na janela dele." -ForegroundColor Red
            return $false
        }
        Start-Sleep -Milliseconds 500
    }
    Write-Host "$Name no ar." -ForegroundColor Green
    return $true
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node -or [int]((& node --version) -replace '^v(\d+).*', '$1') -lt 24) {
    Write-Host 'Instale o Node.js 24 ou mais novo: https://nodejs.org' -ForegroundColor Red
    exit 1
}

# O caixa sobe antes, porque o site busca o estoque nele.
$caixaOk = $true
if (Test-Path $caixa) { $caixaOk = Start-System 'Caixa Balcão' $caixa @(3434, 5174) }
$siteOk = Start-System 'Site SanMoove' $site @(3333, 5173)

Write-Host ''
if ($siteOk) {
    Write-Host 'Loja:   http://localhost:5173'
    Write-Host 'Painel: http://localhost:5173/admin'
    if (-not $NaoAbrir) { Start-Process 'http://localhost:5173' }
}
if ((Test-Path $caixa) -and $caixaOk) {
    Write-Host 'Caixa:  http://localhost:5174'
    if (-not $NaoAbrir) { Start-Process 'http://localhost:5174' }
}
Write-Host ''
Write-Host 'Para desligar, feche as janelas "Caixa Balcão" e "Site SanMoove".'
if (-not ($siteOk -and $caixaOk)) { exit 1 }
