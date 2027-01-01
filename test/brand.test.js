const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, readdirSync} = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../frontend');
const read = file => readFileSync(path.join(root, file));
const manifest = JSON.parse(read('manifest.json'));

function dimensions(file) {
  const data = read(file);
  assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a',file);
  return data.readUInt32BE(16) + 'x' + data.readUInt32BE(20);
}

test('all HTML entry points use the same install and browser icons', () => {
  for (const file of readdirSync(root).filter(f => f.endsWith('.html'))) {
    const page = read(file).toString();
    const links = page.match(/<link\b[^>]*>/gi) || [];
    for (const [rel, targets] of Object.entries({
      'apple-touch-icon': ['apple-touch-icon.png'],
      icon: ['favicon.ico','favicon-32.png','mark.svg'],
      manifest: ['manifest.json']
    })) {
      assert.deepEqual(links.filter(tag => tag.includes('rel="' + rel + '"'))
        .map(tag => tag.match(/href="([^"]+)"/)[1]),targets,file);
    }
  }
  assert.equal(dimensions('apple-touch-icon.png'),'180x180');
  assert.equal(dimensions('favicon-32.png'),'32x32');
  assert.equal(dimensions('bb2025.png'),'512x512');
  const ico = read('favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1);
  assert.deepEqual(Array.from({length:ico.readUInt16LE(4)}, (_,i) => ico[6+16*i]), [16,32,48]);
});

test('original app identity is stable and all install icons work offline', () => {
  assert.equal(manifest.id, '/index.html');
  const worker = read('service-worker.js').toString();
  for (const purpose of ['any','maskable']) {
    for (const sizes of ['192x192','512x512']) {
      const icon = manifest.icons.find(i => i.purpose === purpose && i.sizes === sizes);
      assert.ok(icon && icon.type === 'image/png');
      assert.equal(dimensions(icon.src), sizes);
      assert.ok(worker.includes("'" + icon.src + "'"));
    }
  }
  for (const asset of [manifest.start_url,'manifest.json','apple-touch-icon.png','mark.svg','favicon.ico','favicon-32.png']) {
    assert.ok(read(asset).length && worker.includes("'" + asset + "'"),asset);
  }
});
