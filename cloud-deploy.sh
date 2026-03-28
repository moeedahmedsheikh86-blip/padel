#!/bin/bash

# Padel Booking Platform - Google Cloud Auto-Deploy Script
# This script builds and deploys both the backend and frontend to Google Cloud Run.

# --- CONFIGURATION ---
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
SERVER_IMAGE="gcr.io/$PROJECT_ID/padel-server"
CLIENT_IMAGE="gcr.io/$PROJECT_ID/padel-client"

echo "----------------------------------------------------"
echo "Starting Deployment for Project: $PROJECT_ID"
echo "Region: $REGION"
echo "----------------------------------------------------"

# --- 1. DEPLOY BACKEND ---
echo "📦 Building & Pushing Backend Image..."
cd server
gcloud builds submit --tag $SERVER_IMAGE

echo "🚀 Deploying Backend to Cloud Run..."
gcloud run deploy padel-server \
  --image $SERVER_IMAGE \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --format='value(status.url)' > ../backend_url.txt

BACKEND_URL=$(cat ../backend_url.txt)
echo "✅ Backend deployed at: $BACKEND_URL"

# --- 2. DEPLOY FRONTEND ---
echo "----------------------------------------------------"
echo "📦 Building & Pushing Frontend Image..."
cd ../client
gcloud builds submit --tag $CLIENT_IMAGE

echo "🚀 Deploying Frontend to Cloud Run..."
gcloud run deploy padel-client \
  --image $CLIENT_IMAGE \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --set-env-vars VITE_API_URL=$BACKEND_URL

CLIENT_URL=$(gcloud run services describe padel-client --platform managed --region $REGION --format='value(status.url)')

echo "----------------------------------------------------"
echo "🎉 DEPLOYMENT COMPLETE!"
echo "----------------------------------------------------"
echo "Backend: $BACKEND_URL"
echo "Frontend: $CLIENT_URL"
echo "----------------------------------------------------"
echo "Next Steps: Go to Google Cloud Console and add your Cloud SQL (PostgreSQL)"
echo "connection details to the 'padel-server' environment variables."
