$path = 'C:\Users\ashif\Desktop\PhotoVault\photoverse-ai\src-tauri\src\lib.rs'
$content = Get-Content $path -Raw

# Add sqlx migration macro after the mod declarations
$old = 'mod utils;'
$new = 'mod utils;

// Embed database migrations
use sqlx::migrate::MigrateDatabase;
sqlx::migrate!("./migrations");'

$content = $content -replace [regex]::Escape($old), $new

Set-Content -Path $path -Value $content -Encoding UTF8
Write-Host 'Done lib.rs!'
