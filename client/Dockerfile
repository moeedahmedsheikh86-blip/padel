# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# We can pass build-time variables if needed
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Production stage
FROM nginx:stable-alpine

COPY --from=builder /app/dist /usr/share/nginx/html
# We'll use a template for nginx to allow environment variable injection
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Default port for Cloud Run
ENV PORT=8080

CMD ["nginx", "-g", "daemon off;"]
