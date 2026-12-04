'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const origin = 'https://4m3projects.github.io';
const source = '/spiele-assets/figuren/';
const target = '/brettspiel4m3/figure-catalog.js';

async function read(url, maxBytes) {
  const response = await fetch(origin + url, {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: {'cache-control': 'no-cache'}
  });
  if (!response.ok) throw Error(url + ': HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw Error('Ungültige Dateigröße: ' + url);
  return bytes;
}

function catalogue(bytes, embedded = false) {
  let text = bytes.toString().trim();
  if (embedded) {
    const match = /^globalThis\.SchlagFigures=Object\.freeze\((\{[\s\S]*\})\);$/.exec(text);
    if (!match) throw Error('Veröffentlichter Brettspiel-Katalog hat ein unbekanntes Format');
    text = match[1];
  }
  const value = JSON.parse(text);
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      !Object.keys(value).length || Object.keys(value).length > 5000) {
    throw Error('Ungültiger Figurenkatalog');
  }
  for (const [id, f] of Object.entries(value)) {
    if (!/^[a-z0-9-]+$/.test(id) || !f || typeof f.file !== 'string' ||
        !/^[-a-z0-9]+\.(svg|webp)$/.test(f.file)) {
      throw Error('Ungültige Figuren-ID oder Bilddatei: ' + id);
    }
  }
  return value;
}

async function sync(dir, onlyIfChanged, request = read) {
  const [json, old] = await Promise.all([
    request(source + 'katalog.json', 1048576), request(target, 1048576)
  ]);
  const next = catalogue(json);
  const previous = catalogue(old, true);
  for (const [id, f] of Object.entries(previous)) {
    if (!Object.hasOwn(next, id) || next[id].file !== f.file) {
      throw Error('Bisherige Figuren-ID oder Bild-URL fehlt: ' + id);
    }
  }
  const changed = JSON.stringify(next) !== JSON.stringify(previous);
  if (onlyIfChanged && !changed) return false;

  await fs.mkdir(dir, {recursive: true});
  const files = [...new Set(Object.values(next).map(f => f.file))];
  for (let i = 0; i < files.length; i += 12) {
    await Promise.all(files.slice(i, i + 12).map(async file => {
      const bytes = await request(source + encodeURIComponent(file), 24576);
      const isImage = file.endsWith('.svg')
        ? /^(?:\s*<\?xml[^>]*>\s*)?\s*<svg[\s>]/i.test(bytes.toString())
        : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
      if (!isImage) throw Error('Kein gültiges Figurenbild: ' + file);
      await fs.writeFile(path.join(dir, file), bytes);
    }));
  }
  const rechecked = await request(source + 'katalog.json', 1048576);
  if (!json.equals(rechecked)) throw Error('Figurenkatalog hat sich während des Abrufs geändert');
  await fs.writeFile(path.join(dir, 'katalog.json'), json);
  return true;
}

module.exports = {sync};
if (require.main === module) {
  const dir = process.argv[2];
  if (!dir || !process.env.GITHUB_OUTPUT) throw Error('Zielordner und GITHUB_OUTPUT sind erforderlich');
  sync(dir, process.argv.includes('--only-if-changed')).then(async ready => {
    await fs.appendFile(process.env.GITHUB_OUTPUT, 'ready=' + ready + '\n');
    console.log(ready ? 'Veröffentlichten zentralen Figurenkatalog übernommen.' : 'Figurenkatalog unverändert; kein neuer Build.');
  }).catch(err => { console.error(err.message); process.exitCode = 1; });
}
