# prod-seed.ps1
# Use this script to seed your LIVE Google Cloud Database

$DB_PASS = "tempPass123"
$DB_IP = "35.188.55.230"
$DB_NAME = "padel_db"

$env:DATABASE_URL = "postgresql://postgres:$($DB_PASS)@$($DB_IP):5432/$($DB_NAME)"

Write-Host "Connecting to Production Database at $DB_IP..." -ForegroundColor Cyan

Set-Location ./server

Write-Host "Running Prisma Migrations..." -ForegroundColor Yellow
npx prisma migrate deploy

Write-Host "Seeding Production Data..." -ForegroundColor Yellow
npx prisma db seed

Write-Host "PROD SEED COMPLETE! ✅" -ForegroundColor Green
Write-Host "You can now log in at https://api.whatsapp4padel.com/api/auth/login" -ForegroundColor Green
