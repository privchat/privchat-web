const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

// Isolate the actual provider at the transport boundary, including its explicit withdrawal body.
for (const [operation, fields] of [
  ['sendMoneyTransfer', { channelId: '7', toUserId: 3, amount: 12 }],
  ['sendRedPacket', { channelId: '7', totalAmount: 12, totalCount: 1, scene: 0, type: 0 }],
  ['createWithdraw', { bankCardId: 3, amount: 12 }],
]) {
  test(operation + ' preserves intent across lost responses', async () => {
    const bodies = [];
    const api = {};
    const source = fs.readFileSync(require.resolve('../src/lib/platform-wallet-provider.ts'), 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    });
    const slots = new Map();
    const transport = {
      async withPendingWrite(actor, route, input, key, send) {
        assert.equal(actor, '1');
        assert.equal(input.requestId, key);
        if (!slots.has(route)) slots.set(route, key);
        const result = await send(slots.get(route));
        slots.delete(route);
        return result;
      },
      activePlatform: () => ({ actor: '1', baseUrl: '/app', token: 'fixture' }),
      requireData: value => value,
      postAuthedEnvelope: async (_url, _token, body) => {
        bodies.push(JSON.stringify(body));
        if (bodies.length === 1) throw new Error('lost receipt');
        return { id: 1, orderId: 1 };
      },
    };
    new Function('exports', 'require', outputText)(api, () => transport);
    const submit = requestId => api[operation]({ ...fields, requestId });
    await assert.rejects(submit('one'), /lost receipt/);
    await submit('reopened');
    await submit('two');
    assert.equal(bodies[0], bodies[1]);
    assert.deepEqual(bodies.map(body => JSON.parse(body).requestId), ['one', 'one', 'two']);
  });
}
