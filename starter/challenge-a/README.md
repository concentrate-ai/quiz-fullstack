# Challenge A: Multi-Environment Kubernetes Deployment

## Your Task

Create a production-ready Kubernetes deployment structure using Kustomize.

## Expected Directory Structure

```
k8s/
├── base/
│   ├── kustomization.yaml
│   ├── api/
│   │   ├── deployment.yaml
│   │   ├── service.yaml
│   │   └── hpa.yaml
│   ├── worker/
│   │   ├── deployment.yaml
│   │   └── serviceaccount.yaml
│   ├── postgres/
│   │   ├── statefulset.yaml
│   │   ├── service.yaml
│   │   └── pvc.yaml
│   └── redis/
│       ├── deployment.yaml
│       └── service.yaml
├── overlays/
│   ├── dev/
│   │   ├── kustomization.yaml
│   │   └── patches/
│   ├── staging/
│   │   ├── kustomization.yaml
│   │   └── patches/
│   └── production/
│       ├── kustomization.yaml
│       ├── patches/
│       └── pdb.yaml
├── argocd/
│   ├── dev-app.yaml
│   ├── staging-app.yaml
│   └── production-app.yaml
└── secrets/
    └── sealed-secrets/ (or external-secrets/)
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

## Validation Commands

```bash
# Validate base manifests
kubectl kustomize k8s/base --enable-helm | kubectl apply --dry-run=client -f -

# Validate dev overlay
kubectl kustomize k8s/overlays/dev | kubectl apply --dry-run=client -f -

# Validate staging overlay
kubectl kustomize k8s/overlays/staging | kubectl apply --dry-run=client -f -

# Validate production overlay
kubectl kustomize k8s/overlays/production | kubectl apply --dry-run=client -f -
```

## Getting Started

1. Create the directory structure above
2. Start with `base/` manifests
3. Add environment-specific patches in `overlays/`
4. Set up secrets management
5. Configure ArgoCD applications
6. Write your RUNBOOK.md

Good luck!
