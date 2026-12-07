<#
.SYNOPSIS
    QTranslate 翻译服务修复安装脚本（Google / 百度 / 有道）
.DESCRIPTION
    把本仓库 Services 目录下修复好的 Service.js 拷贝到 QTranslate 安装目录，并在拷贝前自动备份原有文件。
.PARAMETER QTranslatePath
    QTranslate 安装目录，默认自动探测。
.PARAMETER NoBackup
    跳过备份（不建议）。
.EXAMPLE
    .\install.ps1
    .\install.ps1 -QTranslatePath 'D:\Program Files D\QTranslate'
#>
[CmdletBinding()]
param(
    [string]$QTranslatePath,
    [switch]$NoBackup
)

$ErrorActionPreference = 'Stop'
$Services = @('Google Translate', 'Baidu', 'youdao')

function Find-QTranslate {
    $candidates = @()
    foreach ($root in @($env:ProgramFiles, $env:ProgramW6432, 'C:\Program Files', 'D:\Program Files', 'D:\Program Files D')) {
        if ($root) { $candidates += (Join-Path $root 'QTranslate') }
    }
    foreach ($reg in @(
        'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\QTranslate',
        'HKLM:\SOFTWARE\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall\QTranslate')) {
        try {
            $loc = (Get-ItemProperty -Path $reg -ErrorAction Stop).InstallLocation
            if ($loc) { $candidates += $loc.TrimEnd('\') }
        } catch { }
    }
    foreach ($c in ($candidates | Select-Object -Unique)) {
        if ($c -and (Test-Path (Join-Path $c 'QTranslate.exe'))) { return $c }
    }
    return $null
}

if (-not $QTranslatePath) { $QTranslatePath = Find-QTranslate }
if (-not $QTranslatePath) {
    Write-Host '未找到 QTranslate 安装目录，请用 -QTranslatePath 指定，例如：' -ForegroundColor Yellow
    Write-Host "  .\install.ps1 -QTranslatePath 'D:\Program Files D\QTranslate'"
    exit 1
}

$exe = Join-Path $QTranslatePath 'QTranslate.exe'
if (-not (Test-Path $exe)) {
    Write-Host "该目录下没有 QTranslate.exe：$QTranslatePath" -ForegroundColor Red
    exit 1
}

Write-Host "QTranslate 目录：$QTranslatePath" -ForegroundColor Cyan

$proc = Get-Process QTranslate -ErrorAction SilentlyContinue
if ($proc) {
    Write-Host '检测到 QTranslate 正在运行，先关闭…' -ForegroundColor Yellow
    $proc | Stop-Process -Force
    Start-Sleep -Milliseconds 1500
}

$srcRoot = Join-Path $PSScriptRoot 'Services'

if (-not $NoBackup) {
    $bak = Join-Path $QTranslatePath ('Services_backup_' + (Get-Date -Format 'yyyyMMdd_HHmmss'))
    New-Item -ItemType Directory -Force -Path $bak | Out-Null
    foreach ($s in $Services) {
        $dstDir = Join-Path $bak $s
        New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
        foreach ($f in @('Service.js', 'Service.ico')) {
            $p = Join-Path (Join-Path $QTranslatePath ('Services\' + $s)) $f
            if (Test-Path $p) { Copy-Item $p $dstDir -Force }
        }
    }
    Write-Host "已备份原文件到：$bak" -ForegroundColor Green
}

foreach ($s in $Services) {
    $srcDir = Join-Path $srcRoot $s
    $dstDir = Join-Path (Join-Path $QTranslatePath 'Services') $s
    if (-not (Test-Path $dstDir)) { New-Item -ItemType Directory -Force -Path $dstDir | Out-Null }
    Copy-Item (Join-Path $srcDir 'Service.js') (Join-Path $dstDir 'Service.js') -Force
    Write-Host "已安装：$s" -ForegroundColor Green
}

Write-Host ''
Write-Host '完成。请启动 QTranslate 并在底部服务栏切换验证。' -ForegroundColor Cyan
Write-Host '注意：百度渠道需要在 Services\Baidu\Service.js 顶部填写你自己的 APPID / 密钥，详见 README。' -ForegroundColor Yellow

if (-not $NoBackup) {
    $latest = Get-ChildItem $QTranslatePath -Directory -Filter 'Services_backup_*' |
              Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latest) {
        Write-Host ''
        Write-Host "回滚：把 $($latest.FullName) 下的三个目录覆盖回 Services 即可。" -ForegroundColor DarkGray
    }
}
