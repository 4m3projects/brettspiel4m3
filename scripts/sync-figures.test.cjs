'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {sync} = require('./sync-figures.cjs');
const old = {bear:{file:'bear.svg'}};
const next = {...old, orc:{file:'orc.svg'}};
const asset = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
const source = '/spiele-assets/figuren/';
const target = '/brettspiel4m3/figure-catalog.js';

async function fixture(t, rows, alter) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sync-figures-'));
  t.after(() => fs.rm(dir,{recursive:true,force:true}));
  const calls = [];
  const request = async url => {
    calls.push(url);
    const value = url === target ? Buffer.from('globalThis.SchlagFigures=Object.freeze('+JSON.stringify(old)+');')
      : url === source+'katalog.json' ? Buffer.from(JSON.stringify(rows)) : asset;
    return alter ? alter(url, value, calls) : value;
  };
  return {dir, request, calls};
}

test('hourly sync skips an unchanged catalogue without downloading images', async t => {
  const {dir, request, calls} = await fixture(t, old);
  assert.equal(await sync(dir, true, request),false);
  assert.equal(calls.length,2);
  assert.deepEqual(await fs.readdir(dir),[]);
});

test('published addition is copied with the existing catalogue entries and images', async t => {
  const {dir, request} = await fixture(t, next);
  assert.equal(await sync(dir, true, request),true);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'katalog.json'),'utf8')),next);
  assert.deepEqual((await fs.readdir(dir)).sort(),['bear.svg','katalog.json','orc.svg']);
});

test('manual runs also support an unchanged catalogue', async t => {
  const {dir, request} = await fixture(t, old);
  assert.equal(await sync(dir, false, request),true);
  assert.deepEqual((await fs.readdir(dir)).sort(),['bear.svg','katalog.json']);
});

test('rejects a removed figure ID or a replaced image URL', async t => {
  for (const rows of [{orc:next.orc},{bear:{file:'other.svg'}}]) {
    const {dir, request} = await fixture(t, rows);
    await assert.rejects(sync(dir, true, request),/Bisherige Figuren-ID/);
    assert.deepEqual(await fs.readdir(dir),[]);
  }
});

test('rejects a gallery with missing or non-image assets', async t => {
  for (const behavior of ['missing','html']) {
    const {dir, request} = await fixture(t, next, (url, bytes) => {
      if (!url.endsWith('orc.svg')) return bytes;
      if (behavior === 'missing') throw Error('HTTP 404');
      return Buffer.from('<html>404</html>');
    });
    await assert.rejects(sync(dir, true, request),/HTTP 404|Kein gültiges Figurenbild/);
    await assert.rejects(fs.access(path.join(dir,'katalog.json')));
  }
});

test('rejects changes on the main site during synchronization', async t => {
  const {dir, request} = await fixture(t, next, (url, bytes, calls) =>
    url === source+'katalog.json' && calls.filter(u=>u===url).length>1 ? Buffer.from('{}') : bytes);
  await assert.rejects(sync(dir, true, request),/während des Abrufs/);
  await assert.rejects(fs.access(path.join(dir,'katalog.json')));
});
