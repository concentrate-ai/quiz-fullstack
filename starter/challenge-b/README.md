# Challenge B: CI/CD Pipeline with ML Model Deployment

## Your Task

Set up infrastructure for deploying a machine learning inference service with GPU support.

## Expected Directory Structure

```
.
├── docker/
│   ├── Dockerfile.api           # API gateway
│   ├── Dockerfile.triton        # Triton model server
│   └── docker-compose.yml       # Local development
├── .gitlab-ci.yml               # (or .github/workflows/ci.yml)
├── k8s/
│   ├── base/
│   │   ├── triton/
│   │   │   ├── deployment.yaml
│   │   │   ├── service.yaml
│   │   │   └── configmap.yaml
│   │   ├── api/
│   │   │   ├── deployment.yaml
│   │   │   └── service.yaml
│   │   └── gpu/
│   │       ├── device-plugin.yaml
│   │       ├── time-slicing-config.yaml
│   │       └── resource-quota.yaml
│   └── overlays/
│       ├── dev/
│       ├── staging/
│       └── production/
├── monitoring/
│   ├── prometheus/
│   │   ├── servicemonitor.yaml
│   │   └── alerting-rules.yaml
│   └── grafana/
│       └── dashboards/
│           └── inference-dashboard.json
└── docs/
    └── GPU-SCHEDULING.md
```

## Application Details

**Triton Inference Server**:
- Base image: `nvcr.io/nvidia/tritonserver:24.01-py3`
- Ports: 8000 (HTTP), 8001 (gRPC), 8002 (Metrics)
- GPU requirement: 1 NVIDIA GPU (T4, A10, or A100)
- Model repository: `/models`

**API Gateway** (Node.js):
- Routes requests to Triton
- Handles authentication
- Port: 3000
- Health check: `GET /health`

## CI/CD Pipeline Stages

Your pipeline should include:

```yaml
stages:
  - lint
  - build
  - test
  - security-scan
  - deploy-dev
  - deploy-staging
  - deploy-production
  - rollback
```

## GPU Configuration

For time-slicing, you'll configure:
- 4 virtual GPUs per physical GPU
- Resource limits per deployment
- Node affinity for GPU workloads

## Monitoring Metrics

Your Prometheus config should scrape:
- `nv_inference_request_duration_us` - Inference latency
- `nv_gpu_utilization` - GPU utilization %
- `nv_gpu_memory_used_bytes` - GPU memory
- `nv_inference_count` - Total inferences

## Getting Started

1. Create the Dockerfiles (multi-stage builds)
2. Set up docker-compose for local testing
3. Build the CI/CD pipeline
4. Create Kubernetes manifests with GPU support
5. Add monitoring configuration
6. Document GPU scheduling strategy

Good luck!
