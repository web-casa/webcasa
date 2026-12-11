---
name: deploy-to-webcasa
description: |
  Deploy applications to the Web.Casa platform with automatic framework detection, Dockerfile generation, and container orchestration. Supports Next.js, Vite, React, Node.js, Python, Go, Rust, Java, and C# applications. Use when the user wants to: (1) Deploy their app to Web.Casa, (2) Set up CI/CD with Web.Casa, (3) Configure deployment settings, (4) Create a Dockerfile for Web.Casa, (5) Deploy a containerized application, (6) Set up automatic deployments from Git. Triggers: "deploy to webcasa", "webcasa deployment", "push to webcasa", "containerize for webcasa", "webcasa ci/cd".
---

# Deploy to Web.Casa

Deploy applications to Web.Casa with automatic framework detection and optimized builds.

## Supported Frameworks

| Framework | Detection | Build Command |
|-----------|-----------|---------------|
| Next.js | `next.config.*` | `next build` |
| Vite | `vite.config.*` | `vite build` |
| Create React App | `react-scripts` in package.json | `react-scripts build` |
| Remix | `remix.config.*` | `remix build` |
| Express/Node.js | `express` in dependencies | `npm run build` (if exists) |
| NestJS | `@nestjs/core` in dependencies | `nest build` |
| Python/Flask | `requirements.txt` + `app.py` | - |
| Python/Django | `manage.py` | `python manage.py collectstatic` |
| Go | `go.mod` | `go build` |
| Rust | `Cargo.toml` | `cargo build --release` |

## Quick Deploy

### Via Git Integration

1. Connect your Git provider in Web.Casa dashboard
2. Select repository and branch
3. Web.Casa auto-detects framework and deploys

### Via CLI

```bash
# Install Web.Casa CLI (or run zero-install via bunx @webcasa/cli)
npm install -g @webcasa/cli

# Login
webcasa login

# Deploy current directory
webcasa deploy

# Deploy with specific settings
webcasa deploy --project my-app --branch main
```

## Dockerfile Generation

Web.Casa auto-generates optimized Dockerfiles. For custom needs:

### Next.js (Standalone)

```dockerfile
FROM node:20-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
```

### Node.js (Express/Fastify)

```dockerfile
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

### Python (Flask/FastAPI)

```dockerfile
FROM python:3.11-slim
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "app:app"]
```

### Go

```dockerfile
FROM golang:1.21-alpine AS builder
WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o main .

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /root/

COPY --from=builder /app/main .
EXPOSE 8080
CMD ["./main"]
```

## Environment Variables

Configure in Web.Casa dashboard or via CLI:

```bash
# Set environment variable
webcasa environments vars set DATABASE_URL --secret --value-file ./database-url.txt -p my-app -e production

# Push variables from .env file
webcasa env:push --file .env -p my-app -e production

# List variables
webcasa environments vars list -p my-app
```

## Build Configuration

Create `temps.json` in project root:

```json
{
  "name": "my-app",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm ci",
  "outputDirectory": ".next",
  "nodeVersion": "20",
  "env": {
    "NODE_ENV": "production"
  }
}
```

## Git-based Deployments

### Auto-deploy on Push

1. In Web.Casa dashboard, enable "Auto-deploy"
2. Select branches to auto-deploy
3. Each push triggers a new deployment

### Preview Deployments

Enable "Preview deployments" to create unique URLs for each PR.

### Deploy Hooks

Create webhooks for custom CI/CD:

```bash
curl -X POST https://your-webcasa.example.com/api/projects/123/deploy \
  -H "Authorization: Bearer $WEBCASA_DEPLOY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"branch": "main", "commit": "abc123"}'
```

## Rollbacks

```bash
# List deployments
webcasa deployments list -p my-app

# Rollback to specific deployment
webcasa rollback -p my-app --to 456

# Rollback to previous
webcasa rollback -p my-app
```

## Health Checks

Configure health checks in `temps.json`:

```json
{
  "healthCheck": {
    "path": "/api/health",
    "interval": 30,
    "timeout": 10,
    "unhealthyThreshold": 3
  }
}
```

## Resource Configuration

```json
{
  "resources": {
    "cpu": "0.5",
    "memory": "512Mi",
    "replicas": {
      "min": 1,
      "max": 5
    }
  }
}
```

## Troubleshooting

**Build fails?**
- Check build logs in dashboard
- Verify `buildCommand` is correct
- Ensure all dependencies are in package.json

**Container won't start?**
- Check `PORT` environment variable is used
- Verify health check endpoint works
- Review container logs

**Deployment stuck?**
- Check resource limits aren't exceeded
- Verify Docker image builds locally
- Review deployment logs
