# Padel Booking Platform - Google Cloud Auto-Deploy Script (PowerShell)
# This script builds and deploys both the backend and frontend to Google Cloud Run.

# We set this to Continue because gcloud often writes diagnostic info to the Error stream, 
# which PowerShell incorrectly interprets as a fatal error. 
# We will manually check $LASTEXITCODE instead.
$ErrorActionPreference = "Continue"

# --- CONFIGURATION ---
$PROJECT_ID = gcloud config get-value project
$REGION = "us-central1"
$REPO_NAME = "padel-images"
$SERVER_IMAGE = "$REGION-docker.pkg.dev/$PROJECT_ID/$REPO_NAME/padel-server"
$CLIENT_IMAGE = "$REGION-docker.pkg.dev/$PROJECT_ID/$REPO_NAME/padel-client"

# Use absolute paths based on where the script is located
$ROOT_DIR = $PSScriptRoot
$SERVER_DIR = "$ROOT_DIR/server"
$CLIENT_DIR = "$ROOT_DIR/client"

Write-Host "----------------------------------------------------" -ForegroundColor Cyan
Write-Host "Starting Deployment for Project: $PROJECT_ID"
Write-Host "Region: $REGION"
Write-Host "----------------------------------------------------" -ForegroundColor Cyan

# --- 0. PREPARE REPOSITORY ---
Write-Host "[0/2] Ensuring Artifact Registry repository exists..." -ForegroundColor Yellow
gcloud artifacts repositories create $REPO_NAME --repository-format=docker --location=$REGION --quiet 2>$null

# --- 1. DEPLOY BACKEND ---
Write-Host "[1/2] Building and Pushing Backend Image..." -ForegroundColor Yellow
Set-Location $SERVER_DIR
gcloud builds submit --tag $SERVER_IMAGE
if ($LASTEXITCODE -ne 0) { 
    Write-Host "ERROR: Backend Build Failed!" -ForegroundColor Red
    exit 1 
}

Write-Host "[1/2] Deploying Backend to Cloud Run..." -ForegroundColor Yellow
$deployResult = gcloud run deploy padel-server `
    --image $SERVER_IMAGE `
    --platform managed `
    --region $REGION `
    --allow-unauthenticated `
    --format='value(status.url)'

if ($LASTEXITCODE -ne 0) { 
    Write-Host "ERROR: Backend Deployment Failed!" -ForegroundColor Red
    exit 1 
}

$BACKEND_URL = $deployResult.Trim()
Write-Host "SUCCESS: Backend deployed at: $BACKEND_URL" -ForegroundColor Green

# --- 2. DEPLOY FRONTEND ---
Write-Host "----------------------------------------------------" -ForegroundColor Cyan
Write-Host "[2/2] Building and Pushing Frontend Image..." -ForegroundColor Yellow
Set-Location $CLIENT_DIR
# Use the deployed backend URL for the frontend build
gcloud builds submit --config cloudbuild.yaml --substitutions="_VITE_API_URL=$BACKEND_URL/api,_IMAGE_NAME=$CLIENT_IMAGE"
if ($LASTEXITCODE -ne 0) { 
    Write-Host "ERROR: Frontend Build Failed!" -ForegroundColor Red
    exit 1 
}

Write-Host "[2/2] Deploying Frontend to Cloud Run..." -ForegroundColor Yellow
gcloud run deploy padel-client `
    --image $CLIENT_IMAGE `
    --platform managed `
    --region $REGION `
    --allow-unauthenticated `
    --set-env-vars API_URL=$BACKEND_URL

if ($LASTEXITCODE -ne 0) { 
    Write-Host "ERROR: Frontend Deployment Failed!" -ForegroundColor Red
    exit 1 
}

$CLIENT_URL = gcloud run services describe padel-client --platform managed --region $REGION --format='value(status.url)'

Write-Host "----------------------------------------------------" -ForegroundColor Cyan
Write-Host "FINAL DEPLOYMENT COMPLETE!" -ForegroundColor Green
Write-Host "----------------------------------------------------" -ForegroundColor Cyan
Write-Host "Backend: $BACKEND_URL"
Write-Host "Frontend: $CLIENT_URL"
Write-Host "----------------------------------------------------" -ForegroundColor Cyan
Write-Host "Next Steps: Go to Google Cloud Console and add your Cloud SQL (PostgreSQL) connection details to the padel-server environment variables." -ForegroundColor Gray

Set-Location $ROOT_DIR
