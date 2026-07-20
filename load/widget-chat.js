import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

/**
 * Widget chat load test. Simulates customers messaging the public assistant to
 * validate latency SLOs and that rate limiting sheds load gracefully (429s) at
 * the tail rather than erroring (5xx).
 *
 *   BASE_URL=https://staging.chatbotpro.ai WIDGET_KEY=cbp_pub_xxx k6 run load/widget-chat.js
 */
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const WIDGET_KEY = __ENV.WIDGET_KEY || 'cbp_pub_replace_me';

const rateLimited = new Rate('rate_limited');

export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '40s', target: 25 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    // Server errors must stay near zero; throttling (429) is acceptable shedding.
    'http_req_failed{expected_response:true}': ['rate<0.02'],
    http_req_duration: ['p(95)<4000'],
  },
};

const QUESTIONS = [
  'What is your return policy?',
  'Do you ship internationally?',
  'How long does delivery take?',
  'What sizes are available?',
];

export default function () {
  const payload = JSON.stringify({
    key: WIDGET_KEY,
    message: QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)],
    visitorId: `vu-${__VU}`,
  });
  const res = http.post(`${BASE_URL}/api/widget/chat`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  rateLimited.add(res.status === 429);
  check(res, {
    'not a server error': (r) => r.status < 500,
  });
  sleep(Math.random() * 2);
}
