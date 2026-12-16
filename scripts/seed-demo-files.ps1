# Tạo ảnh GPLX MẪU cho các tài khoản demo trong scripts/seed-demo-data.sql.
# Ảnh của Hùng sao chép từ ảnh của Minh để minh họa cảnh báo "nhiều tài khoản dùng lại ảnh giấy tờ".
# Chạy sau seed-demo-data.sql:  powershell -ExecutionPolicy Bypass -File scripts/seed-demo-files.ps1
param(
    [string]$Server = "(localdb)\MSSQLLocalDB",
    [string]$Database = "RentalCarsDb"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Join-Path $PSScriptRoot "..\backend\RentalCars.Api\App_Data\licenses"
$connection = New-Object System.Data.SqlClient.SqlConnection "Server=$Server;Database=$Database;Trusted_Connection=True;TrustServerCertificate=True;"
$connection.Open()
$command = $connection.CreateCommand()
$command.CommandText = "SELECT Email, Id FROM Users WHERE Email IN ('khach.minh@rentalcars.test','khach.lan@rentalcars.test','khach.hung@rentalcars.test')"
$ids = @{}
$reader = $command.ExecuteReader()
while ($reader.Read()) { $ids[$reader.GetString(0)] = $reader.GetInt32(1) }
$connection.Close()
if ($ids.Count -ne 3) { throw "Chưa có tài khoản demo, hãy chạy seed-demo-data.sql trước." }

function New-DemoCard([string]$path, [string]$title, [string]$name, [string]$number, [int]$hue) {
    $bitmap = New-Object System.Drawing.Bitmap 860, 540
    $g = [System.Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = "AntiAlias"
    $g.TextRenderingHint = "AntiAlias"
    $rect = New-Object System.Drawing.Rectangle 0, 0, 860, 540
    $top = [System.Drawing.Color]::FromArgb(255, 230, 240 - $hue, 250)
    $bottom = [System.Drawing.Color]::FromArgb(255, 180 + $hue, 205, 235 - $hue)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $top, $bottom, 35
    $g.FillRectangle($brush, $rect)
    $g.DrawRectangle((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 40, 70, 120)), 6), 12, 12, 836, 516)
    $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 200, 210, 225))), 50, 150, 200, 260)
    $dark = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 25, 45, 90))
    $red = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 200, 30, 30))
    $g.DrawString($title, (New-Object System.Drawing.Font "Arial", 30, ([System.Drawing.FontStyle]::Bold)), $dark, 50, 50)
    $font = New-Object System.Drawing.Font "Arial", 24
    $g.DrawString("Ho ten: $name", $font, $dark, 290, 170)
    $g.DrawString("So: $number", $font, $dark, 290, 230)
    $g.DrawString("Hang: B", $font, $dark, 290, 290)
    $g.DrawString("ANH MAU DEMO - KHONG CO GIA TRI", (New-Object System.Drawing.Font "Arial", 22, ([System.Drawing.FontStyle]::Bold)), $red, 50, 450)
    New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
    $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bitmap.Dispose()
}

$minh = Join-Path $root $ids["khach.minh@rentalcars.test"]
$lan = Join-Path $root $ids["khach.lan@rentalcars.test"]
$hung = Join-Path $root $ids["khach.hung@rentalcars.test"]

New-DemoCard (Join-Path $minh "demo-front.png") "GIAY PHEP LAI XE (MAT TRUOC)" "LE QUANG MINH" "010203040506" 0
New-DemoCard (Join-Path $minh "demo-back.png") "GIAY PHEP LAI XE (MAT SAU)" "LE QUANG MINH" "010203040506" 20
New-DemoCard (Join-Path $lan "demo-front.png") "GIAY PHEP LAI XE (MAT TRUOC)" "PHAM NGOC LAN" "020304050607" 50
New-DemoCard (Join-Path $lan "demo-back.png") "GIAY PHEP LAI XE (MAT SAU)" "PHAM NGOC LAN" "020304050607" 70
New-Item -ItemType Directory -Force $hung | Out-Null
Copy-Item (Join-Path $minh "demo-front.png") (Join-Path $hung "demo-front.png") -Force
Copy-Item (Join-Path $minh "demo-back.png") (Join-Path $hung "demo-back.png") -Force
Write-Host "Đã tạo ảnh GPLX mẫu trong $root"
