import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';
test('modele ludzi: siatki mieszczą się w pliku, a wagi kości sumują się do całości', () => {
  const o = JSON.parse(readFileSync(new URL('./modele/ludzie.json', import.meta.url))), b = readFileSync(new URL('./modele/ludzie.bin', import.meta.url)), d = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), u16 = (q) => new Uint16Array(d, ...q), max = (t) => t.reduce((a, x) => Math.max(a, x), 0);
  for (const [n, s] of Object.entries(o.siatki)) {
    const ile = s.v ? s.v[1] : s.w[1] / 4; assert.ok(max(u16(s.t)) < ile, n);
    if (s.w) { const w = new Uint8Array(d, ...s.w), ix = new Uint8Array(d, ...s.ix); for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255); assert.ok(max(ix) < o.kosci.length); }
  }
  for (const [n, k] of Object.entries(o.ksztalty)) for (const c of ['oczy', 'rzesy', k.brwi_, k.wlosy_].filter(Boolean)) assert.equal(new Int16Array(d, ...k[c]).length, o.siatki[c].ile * 3, n + ' ' + c);
});
