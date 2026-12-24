#!/usr/bin/env node
// Downloads the official PINT OM validation artefacts published by OpenPeppol / the Oman Tax Authority
// and compiles the Schematron XSLT files so they run inside Node (no Java).
// Usage: npm run setup-rules                       (download from docs.peppol.eu)
//        npm run setup-rules -- --zip ./resources.zip   (use a copy you already have)
//        npm run setup-rules -- --url <other release url>
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { unzipSync } from 'fflate';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'rules');
const DEFAULT_URL = 'https://docs.peppol.eu/poac/om/pint-om/resources.zip';
const UBL_URL = 'https://docs.oasis-open.org/ubl/os-UBL-2.1/UBL-2.1.zip';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

let zipBuf;
const zipPath = opt('--zip');
const url = opt('--url') ?? DEFAULT_URL;
if (zipPath) {
  zipBuf = readFileSync(zipPath);
  console.log(`Using local file ${zipPath}`);
} else {
  console.log(`Downloading ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) { console.error(`Download failed: HTTP ${res.status}`); process.exit(1); }
  zipBuf = Buffer.from(await res.arrayBuffer());
}
const sha256 = createHash('sha256').update(zipBuf).digest('hex');
const files = unzipSync(new Uint8Array(zipBuf));

if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const wanted = [];
for (const [name, data] of Object.entries(files)) {
  const m = name.match(/(trn-invoice|trn-creditnote)\/(schematron\/[^/]+\.xslt|example\/[^/]+\.xml)$/);
  if (!m) continue;
  const target = join(outDir, m[1], m[2]);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
  if (target.endsWith('.xslt')) wanted.push(target);
}
if (wanted.length === 0) { console.error('No Schematron XSLT files found in the archive. Is this a PINT OM resources.zip?'); process.exit(1); }

const xslt3 = require.resolve('xslt3/xslt3.js');
for (const xsl of wanted) {
  const sef = xsl.replace(/\.xslt$/, '.sef.json');
  process.stdout.write(`Compiling ${xsl.slice(outDir.length + 1)} ... `);
  execFileSync(process.execPath, [xslt3, `-xsl:${xsl}`, `-export:${sef}`, '-nogo', '-relocate:on'], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log('ok');
}
// Optional: UBL 2.1 XSD schemas from OASIS (about 58 MB download) for the structure check.
let ubl = null;
if (args.includes('--with-xsd') || opt('--ubl-zip')) {
  let ublBuf;
  const ublZip = opt('--ubl-zip');
  if (ublZip) { ublBuf = readFileSync(ublZip); console.log(`Using local UBL file ${ublZip}`); }
  else {
    console.log(`Downloading ${UBL_URL} (about 58 MB) ...`);
    const r = await fetch(UBL_URL);
    if (!r.ok) { console.error(`UBL download failed: HTTP ${r.status}`); process.exit(1); }
    ublBuf = Buffer.from(await r.arrayBuffer());
  }
  const ublFiles = unzipSync(new Uint8Array(ublBuf), { filter: (f) => /^xsd\/(common|maindoc)\/[^/]+\.xsd$/.test(f.name) });
  for (const [name, data] of Object.entries(ublFiles)) {
    const target = join(outDir, 'ubl-2.1', name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
  ubl = { source: ublZip ?? UBL_URL, sha256: createHash('sha256').update(ublBuf).digest('hex'), files: Object.keys(ublFiles).length };
  console.log(`UBL 2.1 schemas: ${ubl.files} files`);
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({ source: zipPath ?? url, sha256, compiledAt: new Date().toISOString(), stylesheets: wanted.map((f) => f.slice(outDir.length + 1)), ubl }, null, 2));
console.log(`\nDone. Rules in ./rules (archive sha256 ${sha256}).`);
