# DevOps Lab

A small file manager for a Google Cloud Storage bucket, built to practise the full path from a Laravel app to Kubernetes: Docker, multi-stage images, CI/CD, Kubernetes manifests and a Helm chart.

The app itself is deliberately simple (upload, list, preview, download, delete) so the focus stays on how it is built, shipped and run.

![File manager UI](docs/images/ui.png)

![CI](https://github.com/gelejovanoski/devops-lab/actions/workflows/ci.yml/badge.svg)

## Stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.4, Laravel 13, Google Cloud Storage SDK |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| API docs | OpenAPI generated from code with Scramble (`/docs/api`) |
| Storage | Google Cloud Storage (fake-gcs-server emulator locally), PostgreSQL 17 |
| Containers | Docker multi-stage build, Docker Compose |
| Kubernetes | k3d (k3s), Helm 4, Traefik Ingress |
| CI | GitHub Actions, GitHub Container Registry |
| Tests | PHPUnit feature tests with an in-memory storage fake |

![API documentation](docs/images/api-docs.png)

## Architecture

```mermaid
flowchart LR
    browser[Browser] -->|:8081| ingress[Traefik Ingress]
    ingress --> nginx[Nginx x2]
    nginx -->|FastCGI php:9000| php[PHP-FPM x2]
    php --> db[(PostgreSQL<br/>StatefulSet)]
    php -->|Cloud Storage API| gcs[(fake-gcs-server)]
    migrate[migrate Job<br/>Helm hook] --> db
```

- **Nginx** serves the built frontend from `public/` and forwards PHP requests to **PHP-FPM**.
- **PHP-FPM** runs Laravel and talks to Cloud Storage through `App\Services\FileStorage`.
- **Migrations** run once per release in a Helm hook Job, not in every replica.
- The same two images run everywhere; only the configuration changes ("build once, deploy anywhere").

## Run locally with Docker Compose

Requirements: Docker with Compose.

```bash
git clone https://github.com/gelejovanoski/devops-lab.git
cd devops-lab
cp .env.example .env
docker compose up -d --build
docker compose exec php php artisan key:generate
```

On first start the `php` container installs Composer dependencies and runs migrations, and the `node` container installs npm packages and starts Vite.

- App: http://localhost:8080
- API docs: http://localhost:8080/docs/api
- Tests: `docker compose exec php php artisan test`

| Service | Role |
| --- | --- |
| `php` | PHP-FPM, `dev` stage of the Dockerfile, code from a bind mount |
| `nginx` | web server on port 8080 |
| `node` | Vite dev server with hot reload on port 5173 |
| `db` | PostgreSQL with a healthcheck; `php` waits until it is healthy |
| `gcs` | fake-gcs-server, seeded with the `devops-lab-uploads` bucket |

## Run on Kubernetes with k3d and Helm

Requirements: Docker, [k3d](https://k3d.io), kubectl and [Helm](https://helm.sh).

```bash
# Cluster with one server and one agent; host port 8081 goes to the Traefik ingress
k3d cluster create devops-lab --agents 1 -p "8081:80@loadbalancer"

kubectl apply -f k8s/namespace.yaml
kubectl config set-context --current --namespace=devops-lab

# Secrets stay out of Git
kubectl create secret generic app-secrets \
  --from-literal=APP_KEY="base64:$(openssl rand -base64 32)" \
  --from-literal=DB_PASSWORD="$(openssl rand -hex 16)"

# Pin the image to a commit built by CI
helm install devops-lab helm/devops-lab --namespace devops-lab --set image.tag=sha-<commit>
```

Open http://localhost:8081.

Useful commands:

```bash
helm upgrade devops-lab helm/devops-lab -n devops-lab --set image.tag=sha-<new-commit>
helm history devops-lab
helm rollback devops-lab <revision>
kubectl logs -l app=php --tail=50
```

If the images are private, create a `docker-registry` secret and pass `--set image.pullSecret=<secret-name>`.

The Kubernetes setup started as plain manifests (Deployments, Services, a StatefulSet and a migration Job applied with `kubectl`) and was then turned into this Helm chart, so the image tag, replicas and configuration live in one `values.yaml`.

### What the chart contains

| Resource | Purpose |
| --- | --- |
| Deployment + Service `php` | 2 PHP-FPM replicas; config from a ConfigMap, secrets from `app-secrets` |
| Deployment + Service `nginx` | 2 Nginx replicas |
| StatefulSet + headless Service `db` | PostgreSQL with its own persistent volume |
| Deployment + Service `gcs` | Cloud Storage emulator with a persistent volume |
| Job `migrate` | `post-install,post-upgrade` hook running `php artisan migrate` |
| Ingress | Traefik, all paths to `nginx` |

Probes: PHP-FPM is checked over TCP. Nginx readiness goes through the whole chain (`/up`), while its liveness checks only Nginx itself (`/robots.txt`), so a PHP outage takes Nginx out of rotation without restarting it.

## CI

`.github/workflows/ci.yml` runs on every push to `main`:

1. **tests**: PHP 8.4 on the runner, cached Composer packages, `php artisan test`.
2. **build** (only if the tests pass): builds the `prod` and `nginx-prod` stages and pushes them to GHCR as `sha-<commit>` and `latest`, with a GitHub Actions layer cache.

Changes limited to `helm/`, `k8s/` or Markdown files do not trigger a build. The workflow can also be started by hand from the Actions tab.

![CI pipeline](docs/images/ci.png)

## Docker images

`docker/php/Dockerfile` has one stage per job:

| Stage | Purpose | Shipped |
| --- | --- | --- |
| `base` | PHP 8.4 FPM with pdo_pgsql, intl, zip, OPcache | via `dev` and `prod` |
| `dev` | Composer and entrypoint for local development | Compose only |
| `vendor` | `composer install --no-dev` | no |
| `frontend` | `npm ci` and `vite build` | no |
| `prod` | code, `vendor/` and `public/build`; no Composer, no Node | yes |
| `nginx-prod` | Nginx with only `public/` | yes |

Production images run as `www-data`, hide server versions, disable OPcache timestamp checks and never contain `.env`.

## Security notes

- Downloads are served as attachments unless the type is on an allow-list (images, PDF, plain text), with `X-Content-Type-Options: nosniff`. HTML or SVG uploads can therefore never execute on the app's domain (stored XSS). A feature test guards this.
- Uploads are limited to 20 MB consistently in Nginx, PHP and Laravel validation.
- Secrets are created in the cluster with `kubectl create secret` and are never committed; CI uses the short-lived `GITHUB_TOKEN` with only `packages: write`.

## Project structure

```
app/Http/Controllers/FileController.php   REST API for files
app/Services/FileStorage.php              Cloud Storage wrapper
resources/js/                             React + TypeScript UI
tests/Feature/FileApiTest.php             API feature tests
tests/Fakes/FakeFileStorage.php           in-memory bucket for tests
docker/                                   Dockerfile, Nginx and PHP config, emulator seed
compose.yaml                              local environment
helm/devops-lab/                          Helm chart
k8s/namespace.yaml                        namespace, created before the chart
.github/workflows/ci.yml                  CI pipeline
```

## Next steps

- Deploy to GKE with a real bucket and Workload Identity instead of the emulator.
- Signed URLs for downloads, so large files bypass PHP.
- Continuous deployment from CI (`helm upgrade` after a successful build).

## License

MIT
