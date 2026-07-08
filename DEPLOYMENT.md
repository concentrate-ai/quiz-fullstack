# Deployment Guide

Self-hosted deployment of the Concentrate School Portal with Docker Compose,
an Nginx reverse proxy, and a Let's Encrypt certificate via Certbot.

The reference target is a single small cloud VM (e.g. a DigitalOcean droplet,
Hetzner CX22, or AWS Lightsail instance) running Docker.

---

## 1. Prerequisites

- A VM with Docker and the Compose plugin installed.
- A DNS `A` record pointing your domain (e.g. `portal.example.com`) at the VM.
- Ports **80** and **443** open in the firewall.

## 2. Configure environment

```bash
git clone <your-repo> concentrate-portal && cd concentrate-portal
cp .env.example .env
```

Edit `.env` and set at minimum:

```dotenv
PUBLIC_URL=https://portal.example.com
POSTGRES_PASSWORD=<a-strong-password>
JWT_ACCESS_SECRET=<64+ random hex chars>
JWT_REFRESH_SECRET=<64+ random hex chars>
# Optional integrations
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
ANTHROPIC_API_KEY=...
```

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> `docker-compose.prod.yml` reads `PUBLIC_URL`, `POSTGRES_PASSWORD`,
> `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` and will refuse to start if they
> are missing.

## 3. Obtain the TLS certificate

Bring up the stack on HTTP first so Nginx can serve the ACME challenge:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Request the certificate (replace the domain and email):

```bash
docker compose -f docker-compose.prod.yml run --rm certbot \
  certonly --webroot -w /var/www/certbot \
  -d portal.example.com \
  --email you@example.com --agree-tos --no-eff-email
```

Then enable the HTTPS server block: in `nginx/nginx.conf` uncomment the
`server { listen 443 ssl ... }` block (and the HTTP→HTTPS redirect), set your
`server_name` and certificate paths, and reload Nginx:

```bash
docker compose -f docker-compose.prod.yml exec nginx nginx -s reload
```

The bundled `certbot` service renews certificates automatically every 12 hours.

## 4. Verify

```bash
curl https://portal.example.com/health          # {"status":"ok"}
curl https://portal.example.com/health/ready     # {"status":"ready"}
```

Open `https://portal.example.com` and sign in.

## 5. Operations

```bash
# Tail logs
docker compose -f docker-compose.prod.yml logs -f api web

# Apply migrations manually (also runs automatically on API boot)
docker compose -f docker-compose.prod.yml exec api node -e "require('./dist/db/migrate')"

# Seed demo data (non-production only)
docker compose -f docker-compose.prod.yml exec api npm run seed

# Update to a new release
git pull && docker compose -f docker-compose.prod.yml up -d --build
```

### Backups

Postgres data lives in the `postgres_data` volume. Schedule a dump:

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U postgres concentrate-quiz | gzip > backup-$(date +%F).sql.gz
```

---

## CI/CD images

The GitHub Actions pipeline builds and pushes `concentrate-api` and
`concentrate-web` images to Docker Hub on every push to `main` (when
`DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` secrets are configured). On the server
you can pull those prebuilt images instead of building on the box by referencing
them in a compose override.
