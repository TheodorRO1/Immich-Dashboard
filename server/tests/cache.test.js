import test from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../src/lib/cache.js';

test('cache reuses a value within the TTL', async () => {
  const cache = createCache(1000);
  let calls = 0;
  const producer = async () => {
    calls += 1;
    return calls;
  };
  assert.equal(await cache.get('a', producer), 1);
  assert.equal(await cache.get('a', producer), 1);
  assert.equal(calls, 1);
  cache.clear();
  assert.equal(await cache.get('a', producer), 2);
});

test('cache de-duplicates concurrent producers', async () => {
  const cache = createCache(1000);
  let calls = 0;
  const producer = async () => {
    calls += 1;
    return 'value';
  };
  const results = await Promise.all([
    cache.get('b', producer),
    cache.get('b', producer),
    cache.get('b', producer),
  ]);
  assert.deepEqual(results, ['value', 'value', 'value']);
  assert.equal(calls, 1);
});
