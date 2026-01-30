# Challenge A: Multi-Environment Kubernetes Deployment

## Your Task

Create a production-ready Kubernetes deployment structure using Helm

## Expected Directory Structure

```
helm/
├── app/

```

## Application Details

The application you're deploying:

**API Service** (Node.js/Fastify):
- Image: `your-registry/api:latest`
- Port: 3000
- Health check: `GET /health`
- Env vars needed: `DATABASE_URL`, `REDIS_URL`, `API_SECRET`

**Worker Service** (Node.js):
- Image: `your-registry/worker:latest`
- No exposed port (background processor)
- Env vars needed: `DATABASE_URL`, `REDIS_URL`

**PostgreSQL**:
- Version: 17
- Storage: 10Gi (dev), 50Gi (staging), 100Gi (production)

**Redis**:
- Version: 7
- Used for caching and job queues

## Getting Started

1. Create the directory structure above
2. Implement Helm charts
4. Set up secrets management
5. Configure ArgoCD applications
6. Write your RUNBOOK.md

Good luck!
