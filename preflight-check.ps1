# Padel Booking Platform - GCP Pre-flight Check
# Run this to make sure your environment is ready for deployment.

$ErrorActionPreference = "Continue"

Write-Host "--- GCP PRE-FLIGHT CHECK ---" -ForegroundColor Cyan

# 1. Check Project ID
$PROJECT_ID = gcloud config get-value project
Write-Host "Current Project: $PROJECT_ID" -ForegroundColor Yellow
# Confirmed correct by user

# 2. Check Account
$ACCOUNT = gcloud config get-value account
Write-Host "Active Account: $ACCOUNT" -ForegroundColor Yellow

# 3. Check APIs
Write-Host "Checking required APIs..." -ForegroundColor Yellow
$APIS = @("run.googleapis.com", "cloudbuild.googleapis.com", "artifactregistry.googleapis.com", "sqladmin.googleapis.com")
foreach ($API in $APIS) {
    Write-Host "Checking $API..." -NoNewline
    $STATUS = gcloud services list --enabled --filter="name:$API" --format="value(state)"
    if ($STATUS -eq "ENABLED") {
        Write-Host " [OK]" -ForegroundColor Green
    }
    else {
        Write-Host " [DISABLED]" -ForegroundColor Red
        Write-Host " Please enable it: gcloud services enable $API" -ForegroundColor Gray
    }
}

# 4. Check Roles (Brief)
Write-Host "`nPlease ensure your account has 'Cloud Build Editor' and 'Cloud Run Admin' roles in the GCP Console." -ForegroundColor Gray

Write-Host "`n--- CHECK COMPLETE ---" -ForegroundColor Cyan
