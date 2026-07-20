# Load Testing (k6)

Load/performance tests for the ChatBot Pro AI API, written for [k6](https://k6.io).

k6 is a standalone binary (not an npm package) — install it separately:

```bash
# macOS
brew install k6
# Windows
choco install k6
# Linux (Debian/Ubuntu)
sudo gpg -k && sudo apt-get install k6
# Docker
docker run --rm -i grafana/k6 run - < load/health.js
```

## Running

Point the scripts at a running instance via `BASE_URL` (defaults to `http://localhost:3000`):

```bash
BASE_URL=https://staging.chatbotpro.ai k6 run load/health.js
BASE_URL=https://staging.chatbotpro.ai WIDGET_KEY=cbp_pub_xxx k6 run load/widget-chat.js
```

## Scenarios

| Script           | Exercises               | Notes                                                             |
| ---------------- | ----------------------- | ----------------------------------------------------------------- |
| `health.js`      | `GET /api/health`       | Readiness probe under load; cheap smoke of infra.                 |
| `widget-chat.js` | `POST /api/widget/chat` | Customer-facing chat (SSE); validates rate limits + latency SLOs. |

## Thresholds

Each script sets pass/fail thresholds (p95 latency, error rate) so it can gate a
release in CI. Tune the `stages` (ramp profile) to match your target traffic.
