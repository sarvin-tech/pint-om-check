#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { validateXml } from './validate.js';
import { formatReport } from './report.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const files = args.filter((a) => !a.startsWith('--'));
if (!files.length) {
  console.log('pint-om-check <file.xml> [more.xml ...] [--json]\nRun "npm run setup-rules" once first.');
  process.exit(files.length ? 0 : 1);
}
let failed = 0;
const out: unknown[] = [];
for (const f of files) {
  const r = validateXml(readFileSync(f, 'utf8'));
  if (!r.valid) failed++;
  if (json) out.push({ file: f, ...r }); else console.log(formatReport(f, r) + '\n');
}
if (json) console.log(JSON.stringify(out, null, 2)); else console.log(`${files.length - failed}/${files.length} passed`);
process.exitCode = failed ? 1 : 0;
