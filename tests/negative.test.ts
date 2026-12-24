import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateXml } from '../src/validate.js';

const root = resolve(__dirname, '..');
const sample = () => readFileSync(join(root, 'rules', 'trn-invoice', 'example', 'FullInvoice.xml'), 'utf8');

describe('broken invoices fail with the right official rule', () => {
  it('missing issue time', () => {
    const r = validateXml(sample().replace(/\s*<cbc:IssueTime>.*?<\/cbc:IssueTime>/, ''));
    expect(r.errors.map((e) => e.rule)).toContain('ALIGNED-IBRP-016-OM');
  });
  it('bad seller VAT number', () => {
    const r = validateXml(sample().replace('<cbc:CompanyID>OM1234567890</cbc:CompanyID>', '<cbc:CompanyID>OM12345</cbc:CompanyID>'));
    expect(r.errors.map((e) => e.rule)).toContain('IBR-003-OM');
  });
  it('version-4 UUID', () => {
    const r = validateXml(sample().replace(/<cbc:UUID>[^<]+<\/cbc:UUID>/, '<cbc:UUID>9b2f7c1e-3c55-4b7a-8a33-0f6f1c9d2e11</cbc:UUID>'));
    expect(r.errors.map((e) => e.rule)).toContain('IBR-002-OM');
  });
});
