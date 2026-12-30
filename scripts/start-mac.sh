#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -s)" != Darwin ]]; then
  echo "Этот сценарий предназначен для macOS." >&2
  exit 1
fi
interface=$(route -n get default 2>/dev/null | awk '/interface:/{print $2; exit}' || true)
ip=${API_BIND_ADDRESS:-$(ipconfig getifaddr "$interface" 2>/dev/null || true)}
if [[ -z "$ip" || "$ip" == 127.* || "$ip" == 0.0.0.0 ]]; then
  echo "Не удалось определить адрес LAN. Задайте API_BIND_ADDRESS как адрес Mac в доверенной сети." >&2
  exit 1
fi
export API_BIND_ADDRESS="$ip"
export API_PORT="${API_PORT:-18462}"
export EXPO_PUBLIC_API_URL="http://${ip}:${API_PORT}/api/v1"
echo "API: $EXPO_PUBLIC_API_URL (только доверенная локальная сеть)"
docker compose -f infra/compose.yaml up -d --build
ready=0
for _ in {1..60}; do
  if curl -fsS "$EXPO_PUBLIC_API_URL/health/ready" >/dev/null; then ready=1; break; fi
  sleep 2
done
if [[ "$ready" != 1 ]]; then
  echo "API не готов. Проверьте docker compose -f infra/compose.yaml logs api db" >&2
  exit 1
fi
cd apps/mobile
npm ci
exec npx expo start --go --lan
