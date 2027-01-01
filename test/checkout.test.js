const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function page(name) {
  return fs.readFileSync(path.join(__dirname, '../frontend', name + '.html'), 'utf8');
}

test('lifetime purchases link directly to one digital licence, without session or preview keys', () => {
  for (const name of ['index','today','unlock']) {
    const html = page(name);
    const ctas = html.match(/<a\b[^>]*data-checkout[^>]*>[^<]*/g) || [];
    assert.equal(ctas.length, 1, name);
    const [button] = ctas;
    assert.equal(button.match(/href="([^"]+)"/)[1], 'https://store.daisyscoldwatersurfteam.com/buy/55863554998659:1');
    assert.match(button, /\bdata-free\b/);
    assert.match(button, /lifetime access/);
    assert.match(button, />[^<]*£25/);
    assert.doesNotMatch(html, /request (?:a payment|your) link|shopifypreview|preview_key|\/checkouts\/|payment%20link/i);
  }
});

test('existing customers can activate their code or contact support without paying again', () => {
  for (const name of ['index','today']) assert.ok(page(name).includes('href="unlock.html#activate"'));
  const activation = page('unlock');
  assert.ok(activation.includes('href="#activate"'));
  assert.match(activation, /<form[^>]*id="activate"/);
  assert.match(activation, /href="mailto:[^"]+">Email AL for help/);
  assert.equal(activation.match(/href="mailto:/g).length, 1);
});
