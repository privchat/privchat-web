import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gatewayOptions } from '../src/lib/gateways.ts';
const a = 'wss://a/gate', b = 'wss://b/gate';
test('preserve primary and isolate credentials from other deployments', () => {
  assert.deepEqual(gatewayOptions(a, [b, a, b, 'ws://c', 'bad', 'wss://u@d']),
    { gatewayUrls: [a, b], gatewayTimeoutMs: 10000 });
  assert.deepEqual(gatewayOptions(a, [b, 'wss://c']), { url: a });
  assert.deepEqual(gatewayOptions(a, []), { url: a });
  assert.throws(() => gatewayOptions('https://a', []));
});

import { newTxnId } from '../src/features/chat/media-send-store.ts';
test('media IDs survive overflow and rollback without sharing the text range', () => {
  let previous = 1n << 62n;
  for (let n = 0; n < 5000; n++) {
    const id = BigInt(newTxnId(1700000000000 - (n % 2)));
    assert.ok(id > previous && id < (1n << 63n));
    previous = id;
  }
});
