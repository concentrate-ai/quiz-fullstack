# Concentrate.ai DevOps Hiring Quiz

A **Production Infrastructure Deployment Challenge**.

---

## Overview

This assessment evaluates your ability to design, deploy, and manage production-grade infrastructure. You will containerize a provided application, deploy it to Kubernetes, set up CI/CD pipelines, and implement monitoring/observability.

**Time Estimate**: 10-12 hours (weekend project)

**You may use**: Claude Code or other AI assistants, official documentation, your preferred tools.

---

## Choose ONE of the following three challenges:

---

# Challenge A: "Multi-Environment Kubernetes Deployment"

**Focus**: Kubernetes, Kustomize, GitOps, Secrets Management

## Scenario

You're deploying a microservices application across multiple environments (dev, staging, production). The application consists of:
- A Node.js API service
- A PostgreSQL database
- A Redis cache
- A background worker

## Requirements

### Part 1: Kubernetes Manifests (3-4 hours)

Create a Kustomize-based structure:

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
│   │   └── service.yaml
│   ├── postgres/
│   │   ├── statefulset.yaml
│   │   ├── service.yaml
│   │   └── pvc.yaml
│   └── redis/
│       ├── deployment.yaml
│       └── service.yaml
├── overlays/
│   ├── dev/
│   ├── staging/
│   └── production/
```

**Requirements for each environment:**

| Aspect | Dev | Staging | Production |
|--------|-----|---------|------------|
| API replicas | 1 | 2 | 3 (min), 10 (max) |
| Resources | minimal | moderate | production-grade |
| HPA | disabled | enabled | enabled + PDB |
| Postgres | single pod | single pod | HA (optional) |
| Ingress | NodePort | Ingress | Ingress + TLS |

### Part 2: Secrets Management (2-3 hours)

1. **Implement sealed secrets or external secrets**:
   - Database credentials
   - API tokens
   - Redis password

2. **Create a secrets rotation strategy** document explaining:
   - How secrets are injected
   - How to rotate without downtime
   - Backup/recovery procedures

### Part 3: GitOps Setup (2-3 hours)

1. **Configure ArgoCD Application manifests** for each environment
2. **Implement promotion strategy**:
   - Auto-sync for dev
   - Manual approval for staging
   - Manual approval + health checks for production
3. **Add rollback configuration**

### Part 4: Documentation (1-2 hours)

Create `RUNBOOK.md` with:
- Deployment procedures
- Troubleshooting guide
- Scaling procedures
- Disaster recovery steps

## Deliverables

- [ ] Complete Kustomize structure with all manifests
- [ ] Secrets management implementation
- [ ] ArgoCD Application manifests
- [ ] RUNBOOK.md documentation
- [ ] Brief architecture diagram (can be ASCII/Mermaid)

## Evaluation Criteria

| Criteria | Weight |
|----------|--------|
| Manifest correctness and best practices | 30% |
| Environment separation and Kustomize usage | 25% |
| Secrets management approach | 20% |
| GitOps configuration | 15% |
| Documentation quality | 10% |

---

# Challenge B: "CI/CD Pipeline with ML Model Deployment"

**Focus**: CI/CD, Docker, GPU Infrastructure, Model Serving

## Scenario

You're setting up infrastructure to deploy a machine learning inference service. The service uses NVIDIA Triton Inference Server to serve models and requires GPU resources.

## Requirements

### Part 1: Docker Configuration (2-3 hours)

1. **Create a multi-stage Dockerfile** for the inference service:
   ```dockerfile
   # Should include:
   # - Base: NVIDIA Triton or PyTorch image
   # - Model download/preparation stage
   # - Runtime stage with minimal footprint
   ```

2. **Create docker-compose.yml** for local development:
   - Triton server with GPU passthrough
   - API gateway service
   - Mock model repository
   - Health check configuration

3. **Implement container health checks** and graceful shutdown

### Part 2: CI/CD Pipeline (3-4 hours)

Create `.gitlab-ci.yml` (or `.github/workflows/`) with:

1. **Build Stage**:
   - Lint Dockerfiles (hadolint)
   - Build and tag images
   - Security scan (Trivy or similar)
   - Push to registry

2. **Test Stage**:
   - Unit tests
   - Integration tests with test containers
   - Model inference smoke tests

3. **Deploy Stage**:
   - Deploy to dev (auto)
   - Deploy to staging (manual trigger)
   - Deploy to production (manual + approval)
   - Canary deployment support

4. **Rollback Stage**:
   - One-click rollback capability
   - Automatic rollback on health check failure

### Part 3: GPU Resource Management (2-3 hours)

1. **Create Kubernetes manifests** for GPU workloads:
   - NVIDIA device plugin configuration
   - Resource quotas for GPU
   - Node affinity/taints for GPU nodes

2. **Implement GPU time-slicing configuration** (MIG or time-slicing)

3. **Create a scheduling strategy document** explaining:
   - How to handle GPU contention
   - Cost optimization strategies
   - Scaling considerations

### Part 4: Monitoring & Observability (2-3 hours)

1. **Create Prometheus ServiceMonitor** for:
   - Inference latency (p50, p95, p99)
   - GPU utilization
   - Model throughput
   - Error rates

2. **Create Grafana dashboard JSON** with:
   - Request volume panel
   - Latency distribution
   - GPU metrics
   - Error rate alerts

3. **Define alerting rules** for:
   - High latency (>500ms p95)
   - GPU memory exhaustion
   - Service availability

## Deliverables

- [ ] Multi-stage Dockerfile and docker-compose.yml
- [ ] Complete CI/CD pipeline configuration
- [ ] Kubernetes GPU manifests
- [ ] Prometheus/Grafana configuration
- [ ] GPU scheduling strategy document

## Evaluation Criteria

| Criteria | Weight |
|----------|--------|
| CI/CD pipeline completeness | 30% |
| Docker best practices | 20% |
| GPU resource management | 20% |
| Monitoring implementation | 20% |
| Documentation | 10% |

---

# Challenge C: "Infrastructure as Code with Disaster Recovery"

**Focus**: Terraform/Pulumi, AWS/GCP, Backup/Recovery, High Availability

## Scenario

You're designing infrastructure for a multi-region deployment with disaster recovery capabilities. The application requires:
- Active-active setup across 2 regions
- Database replication
- Automated failover
- Regular backups with tested recovery

## Requirements

### Part 1: Infrastructure as Code (4-5 hours)

Using Terraform (or Pulumi), create modules for:

1. **Networking Module**:
   ```
   modules/
   ├── networking/
   │   ├── vpc.tf
   │   ├── subnets.tf
   │   ├── security_groups.tf
   │   └── peering.tf (cross-region)
   ```

2. **Kubernetes Cluster Module**:
   - EKS or GKE cluster
   - Node groups (on-demand + spot)
   - IRSA/Workload Identity
   - Cluster autoscaler configuration

3. **Database Module**:
   - RDS/Cloud SQL with read replicas
   - Cross-region replication
   - Automated backups
   - Parameter groups

4. **State Management**:
   - Remote state with locking
   - State file encryption
   - Workspace strategy for environments

### Part 2: Disaster Recovery (3-4 hours)

1. **Create DR runbook** (`DR-RUNBOOK.md`):
   - RPO/RTO targets and how they're achieved
   - Failover procedures (manual and automated)
   - Communication procedures
   - Recovery validation steps

2. **Implement backup automation**:
   - Database backup scripts/jobs
   - Kubernetes resource backup (Velero manifests)
   - Secrets backup strategy

3. **Create failover automation**:
   - DNS failover configuration (Route53/CloudFlare)
   - Database promotion scripts
   - Application traffic switching

### Part 3: Cost Optimization (2-3 hours)

1. **Implement cost controls**:
   - Spot instance integration
   - Scheduled scaling (dev environments)
   - Resource tagging strategy

2. **Create cost monitoring**:
   - Budget alerts configuration
   - Cost allocation by team/environment
   - Recommendations for optimization

### Part 4: Security Hardening (1-2 hours)

1. **Network security**:
   - Network policies
   - WAF rules
   - DDoS protection

2. **Access control**:
   - IAM roles and policies
   - RBAC configuration
   - Audit logging

## Deliverables

- [ ] Complete Terraform/Pulumi modules
- [ ] DR-RUNBOOK.md with procedures
- [ ] Backup and failover automation scripts
- [ ] Cost optimization configuration
- [ ] Security hardening manifests

## Evaluation Criteria

| Criteria | Weight |
|----------|--------|
| IaC quality and modularity | 30% |
| DR strategy and documentation | 25% |
| Multi-region architecture | 20% |
| Security implementation | 15% |
| Cost optimization | 10% |

---

## General Requirements (All Challenges)

### Code Quality
- All configurations must be valid (pass `kubectl --dry-run`, `terraform validate`, etc.)
- Use consistent naming conventions
- Include comments explaining non-obvious decisions
- Follow security best practices (no hardcoded secrets, least privilege)

### Documentation
Each submission must include:
1. **README.md** - Setup instructions and architecture overview
2. **Architecture diagram** - Visual representation of the solution
3. **DECISIONS.md** - Key technical decisions and tradeoffs

### Submission

1. Fork this repository
2. Create your implementation on the `main` branch
3. Ensure all files are committed
4. Submit a **5-10 minute video** covering:
   - Architecture walkthrough
   - Key design decisions
   - Demo of deployment (if possible)
   - What you would improve with more time

Upload video to Google Drive and share with **jobs@concentrate.ai**.

---

## Evaluation Rubric

| Grade | Description |
|-------|-------------|
| **A (90-100%)** | All requirements met, production-ready quality, excellent documentation |
| **B (80-89%)** | Most requirements met, good quality, clear documentation |
| **C (70-79%)** | Core requirements met with gaps, acceptable quality |
| **D (60-69%)** | Partial completion, configurations have issues |
| **F (<60%)** | Major requirements missing, significant errors |

---

## Tips for Success

1. **Start with the basics** - Get a working deployment first, then enhance
2. **Validate everything** - Use dry-run, lint tools, and validation commands
3. **Document as you go** - Don't leave documentation for the end
4. **Security first** - No hardcoded secrets, use proper RBAC
5. **Think production** - Consider what happens when things fail

---

## Resources

You may reference official documentation:
- [Kubernetes Docs](https://kubernetes.io/docs/)
- [Kustomize](https://kustomize.io/)
- [ArgoCD](https://argo-cd.readthedocs.io/)
- [Terraform](https://developer.hashicorp.com/terraform/docs)
- [NVIDIA Triton](https://docs.nvidia.com/deeplearning/triton-inference-server/)
- [Prometheus](https://prometheus.io/docs/)

Good luck!
