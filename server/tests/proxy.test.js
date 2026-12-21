import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.TRUST_PROXY = 'loopback';
const { config } = await import('../src/config.js');

function ipFor(app, remoteAddress, forwardedFor) {
  const request = {
    app,
    headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
    socket: { remoteAddress },
  };
  const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(app.request), 'ip');
  return descriptor.get.call(request);
}

test('configured proxy policy is loopback only', () => {
  assert.equal(config.trustProxy, 'loopback');
});

test('spoofed X-Forwarded-For is ignored from a non-loopback peer', () => {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  assert.equal(ipFor(app, '203.0.113.7', '198.51.100.9'), '203.0.113.7');
});

test('loopback proxy hop yields the client address behind nginx', () => {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  assert.equal(ipFor(app, '127.0.0.1', '198.51.100.9, 127.0.0.1'), '198.51.100.9');
});

test('direct loopback development requests still resolve to loopback', () => {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  assert.equal(ipFor(app, '127.0.0.1', undefined), '127.0.0.1');
});
