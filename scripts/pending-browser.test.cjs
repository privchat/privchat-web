const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const ts = require('typescript');
const fs = require('node:fs');

test('durable financial intents survive restart, concurrent tabs and partial success', async () => {
  const profile = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'money-'));
  const source = fs.readFileSync(process.env.PENDING_SOURCE || 'src/lib/pending-write.ts', 'utf8');
  const js = ts.transpile(source.slice(source.indexOf('export async function withPendingWrite')).split('\nexport function ')[0],
    { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  let ctx;
  async function start() {
    ctx = await chromium.launchPersistentContext(profile, { executablePath: process.env.CHROMIUM_PATH });
    await ctx.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await ctx.addInitScript('window.exports={};' + js);
  }
  async function reserve(actor, proposed, failed, amount = 1) {
    const page = await ctx.newPage();
    await page.goto('https://local.test/');
    return page.evaluate(async ({actor, proposed, failed, amount}) => {
      let used;
      try {
        await window.exports.withPendingWrite(actor, '/send', {amount, requestId: proposed}, proposed, async id => {
          used = id;
          if (failed < 0) throw Error('response lost');
          return { failed_count: failed };
        });
      } catch (err) { if (err.message !== 'response lost') throw err; }
      return used;
    }, {actor, proposed, failed, amount});
  }
  try {
    await start();
    const [a,b] = await Promise.all([reserve('a','one',-1), reserve('a','two',-1)]);
    assert.equal(a,b);
    await ctx.close();
    await start();
    assert.equal(await reserve('a','retry',1),a);
    assert.equal(await reserve('b','other',0),'other');
    assert.equal(await reserve('a','different',0,2),'different');
    assert.equal(await reserve('a','again',0),a);
    assert.equal(await reserve('a','new',0),'new');
  } finally {
    await ctx?.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
});
