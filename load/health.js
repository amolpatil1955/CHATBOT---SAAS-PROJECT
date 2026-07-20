import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Health-probe load test. Ramps virtual users against the readiness endpoint to
 * confirm the app + database stay responsive under concurrent probing.
 *
 *   BASE_URL=https://staging.chatbotpro.ai k6 run load/health.js
 */
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '15s', target: 20 }, // ramp up
    { duration: '30s', target: 20 }, // steady
    { duration: '10s', target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'], // <1% errors
    http_req_duration: ['p(95)<500'], // 95% under 500ms
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/health`);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'reports ok': (r) => {
      try {
        return JSON.parse(r.body).status === 'ok';
      } catch {
        return false;
      }
    },
  });
  sleep(1);
}
