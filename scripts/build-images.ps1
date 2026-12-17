param(
    [string]$AppDir = (Join-Path $PSScriptRoot "..\app"),
    [string[]]$Versions = @("v1", "v2", "v3-broken")
)

# construye imagenes diferenciadas para el taller
$ErrorActionPreference = "Stop"

foreach ($ver in $Versions) {
    Write-Host "Construyendo imagen taller-rollouts:$ver ..."
    docker build --build-arg "APP_VERSION=$ver" -t "taller-rollouts:$ver" $AppDir
    if ($LASTEXITCODE -ne 0) {
        throw "Error construyendo la imagen taller-rollouts:$ver"
    }
}

Write-Host ""
Write-Host "Imagenes listas:"
docker images taller-rollouts --format "table {{.Repository}}\t{{.Tag}}\t{{.ID}}\t{{.Size}}"
