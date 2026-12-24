import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateXml } from '../src/validate.js';
import { resolve } from 'node:path';
const root = resolve(__dirname, '..');

// The validator itself is checked against every sample invoice published with the official rules.
for (const kind of ['trn-invoice', 'trn-creditnote']) {
  const dir = join(root, 'rules', kind, 'example');
  describe(`official PINT OM examples: ${kind}`, () => {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.xml'))) {
      it(`${f} passes`, () => {
        const r = validateXml(readFileSync(join(dir, f), 'utf8'));
        expect(r.errors).toEqual([]);
      });
    }
  });
}
