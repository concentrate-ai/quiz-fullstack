# Challenge C: Infrastructure as Code with Disaster Recovery

## Your Task

Design and implement multi-region infrastructure with disaster recovery capabilities.

## Expected Directory Structure

```
terraform/
├── modules/
│   ├── networking/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   └── vpc-peering.tf
│   ├── kubernetes/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── node-groups.tf
│   │   └── addons.tf
│   ├── database/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── replicas.tf
│   │   └── backups.tf
│   └── dns/
│       ├── main.tf
│       ├── variables.tf
│       └── failover.tf
├── environments/
│   ├── dev/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   └── terraform.tfvars
│   ├── staging/
│   │   └── ...
│   └── production/
│       ├── us-west-2/
│       └── us-east-1/
├── scripts/
│   ├── failover.sh
│   ├── backup.sh
│   └── restore.sh
└── docs/
    ├── DR-RUNBOOK.md
    ├── ARCHITECTURE.md
    └── COST-OPTIMIZATION.md
```

## Architecture Overview

```
                    ┌─────────────────┐
                    │   CloudFlare    │
                    │   (Global LB)   │
                    └────────┬────────┘
                             │
            ┌────────────────┴────────────────┐
            │                                 │
     ┌──────▼──────┐                   ┌──────▼──────┐
     │  us-west-2  │                   │  us-east-1  │
     │  (Primary)  │                   │ (Secondary) │
     └──────┬──────┘                   └──────┬──────┘
            │                                 │
     ┌──────▼──────┐                   ┌──────▼──────┐
     │     EKS     │                   │     EKS     │
     │   Cluster   │                   │   Cluster   │
     └──────┬──────┘                   └──────┬──────┘
            │                                 │
     ┌──────▼──────┐                   ┌──────▼──────┐
     │  RDS (Pri)  │◄────Replication───►  RDS (Rep)  │
     └─────────────┘                   └─────────────┘
```

## Requirements

**RTO (Recovery Time Objective)**: < 15 minutes
**RPO (Recovery Point Objective)**: < 5 minutes

## Terraform Backend

Use S3 + DynamoDB for state management:

```hcl
terraform {
  backend "s3" {
    bucket         = "concentrate-terraform-state"
    key            = "environments/${var.environment}/terraform.tfstate"
    region         = "us-west-2"
    encrypt        = true
    dynamodb_table = "terraform-locks"
  }
}
```

## Cost Optimization Targets

- Use spot instances for non-critical workloads (30-40% savings)
- Implement scheduled scaling for dev/staging
- Right-size based on metrics
- Reserved capacity for production baseline

## Security Requirements

- All traffic encrypted in transit (TLS 1.3)
- Secrets in AWS Secrets Manager or Vault
- Network policies restricting pod-to-pod traffic
- WAF on all public endpoints
- Audit logging enabled

## Getting Started

1. Set up Terraform backend (state management)
2. Create networking module (VPC, subnets, peering)
3. Create Kubernetes module (EKS/GKE)
4. Create database module with replication
5. Implement DR automation scripts
6. Write comprehensive documentation

Good luck!
