$path = 'C:\Users\ashif\Desktop\PhotoVault\photoverse-ai\src-tauri\Cargo.toml'
$content = Get-Content $path -Raw

# Add sqlx macro for migrations
$old = 'sqlx = { version = \"0.8\", features = [\"runtime-tokio-rustls\", \"sqlite\", \"chrono\", \"uuid\", \"json\", \"migrate\"] }'
$new = 'sqlx = { version = \"0.8\", features = [\"runtime-tokio-rustls\", \"sqlite\", \"chrono\", \"uuid\", \"json\", \"migrate\", \"macros\"] }'

$content = $content -replace [regex]::Escape($old), $new

Set-Content -Path $path -Value $content -Encoding UTF8
Write-Host 'Done Cargo.toml!'
