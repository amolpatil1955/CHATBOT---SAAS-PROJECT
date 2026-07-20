import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verifyWebhookHmac } from './index';

const SECRET = 'shpss_test_secret_value';
const sign = (body: string, secret = SECRET) =>
  createHmac('sha256', secret).update(body, 'utf8').digest('base64');

describe('verifyWebhookHmac', () => {
  const body = JSON.stringify({ id: 123, topic: 'products/create' });

  it('accepts a correctly signed body', () => {
    expect(verifyWebhookHmac(body, sign(body), SECRET)).toBe(true);
  });

  it('rejects a tampered body', () => {
    const forged = `${body} `;
    expect(verifyWebhookHmac(forged, sign(body), SECRET)).toBe(false);
  });

  it('rejects a signature made with the wrong secret', () => {
    expect(verifyWebhookHmac(body, sign(body, 'wrong_secret'), SECRET)).toBe(false);
  });

  it('fails closed when the secret is empty', () => {
    expect(verifyWebhookHmac(body, sign(body), '')).toBe(false);
  });

  it('fails closed when the header is missing', () => {
    expect(verifyWebhookHmac(body, '', SECRET)).toBe(false);
  });

  it('does not throw on a malformed (non-base64) header', () => {
    expect(() => verifyWebhookHmac(body, '!!!not-base64!!!', SECRET)).not.toThrow();
    expect(verifyWebhookHmac(body, '!!!not-base64!!!', SECRET)).toBe(false);
  });
});
