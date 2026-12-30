# Local API checkpoint

This is a development-only synthetic catalog. No route is surveyed; do not use it for real navigation. Docker Compose uses a persistent volume and PostgreSQL trust authentication on an unexposed Docker network: it is not a production or pilot configuration and should only run on a trusted machine. No personal data should be stored here. The PostGIS image is forced to linux/amd64; Apple Silicon requires Docker Desktop x86 emulation and has not been verified on a Mac.

From the repository root:

```sh
docker compose -f infra/compose.yaml up -d --build
docker compose -f infra/compose.yaml run --rm api python -m app.cli.seed
docker compose -f infra/compose.yaml run --rm api python -m app.cli.seed
```

Startup applies migrations and seeds automatically; the explicit commands above also check repeated seeding. If the default subnet conflicts, set `API_DOCKER_SUBNET` to a free CIDR before first startup.

Check [API readiness](http://127.0.0.1:18462/api/v1/health/ready) and the [OpenAPI schema](http://127.0.0.1:18462/openapi.json) on the development machine.

Run the integration suite after the API reports readiness. From the repository root with Python, pytest and httpx installed, use `python -m pytest services/api/tests -q`. When the host port or bind address differs from the defaults, set `TEST_API_URL` to the reachable base URL ending in `/api/v1` before running pytest. The in-container command uses the internal port independently of the published address.

```sh
docker compose -f infra/compose.yaml exec -e TEST_API_URL=http://127.0.0.1:8000/api/v1 api python -m pytest -q tests
```

The suite expects its own receipts to be pending, so use different receipts for manual moderation. Compose restarts retain the volume and receipts. Set `API_PORT` if the port is occupied. To bind to a trusted LAN on macOS, set `API_BIND_ADDRESS` to the specific LAN IP before starting Compose and use that IP from the phone. This HTTP setup is for development. Android emulator reaches the host using 10.0.2.2 and iOS simulator uses 127.0.0.1. Expo web origins on localhost and 127.0.0.1 ports 8081 and 18081 are allowed.

Acceptance: ready returns ready; two test A→B routes and three places are returned, with no route to C. Draft, archived, expired and reverse IDs return 404. A report is pending, retry returns the same receipt, another token cannot read it, and the receipt remains available after restart. Seed refreshes known test routes and segments without erasing reports or changing their publication status. No public moderation, production hosting or real survey is supplied.

Internal moderation: `docker compose -f infra/compose.yaml exec api python -m app.cli.moderate REPORT_UUID accepted` (or `rejected`). This only updates a pending receipt and never publishes an obstacle. The per-token rate limit is a development guard, not protection against new tokens or distributed abuse; production requires independent admission and rate limiting.
