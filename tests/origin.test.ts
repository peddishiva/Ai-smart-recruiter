import assert from 'node:assert/strict';
import test from 'node:test';
import { sameOrigin } from '../src/server/http';

function request(origin: string, site = 'same-origin') {
  return new Request('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { host: '127.0.0.1:3000', origin, 'sec-fetch-site': site },
  });
}

test('preview sign-in accepts the actual loopback address after Next normalizes the URL', () => {
  assert.doesNotThrow(() => sameOrigin(request('http://127.0.0.1:3000')));
});

test('preview sign-in rejects other ports, protocols, sites and cross-site requests', () => {
  for (const origin of ['http://127.0.0.1:3001', 'https://127.0.0.1:3000', 'https://foreign.example.test']) {
    assert.throws(() => sameOrigin(request(origin)), /origin not allowed/);
  }
  assert.throws(() => sameOrigin(request('http://127.0.0.1:3000', 'cross-site')), /origin not allowed/);
});
