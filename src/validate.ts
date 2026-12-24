import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
// saxon-js ships without types
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import SaxonJS from 'saxon-js';

export type Severity = 'fatal' | 'warning' | 'information';

export interface Finding {
  /** Official rule id, e.g. IBR-001-OM or ALIGNED-IBRP-003-OM */
  rule: string;
  severity: Severity;
  /** The rule's own message from the official Schematron */
  message: string;
  /** XPath of the element the rule fired on */
  location: string;
  /** Which official rule set produced it */
  ruleSet: 'PINT-UBL' | 'PINT-OM';
}

export interface ValidationResult {
  documentType: 'Invoice' | 'CreditNote';
  /** true when there is no fatal finding */
  valid: boolean;
  errors: Finding[];
  warnings: Finding[];
}

const here = dirname(fileURLToPath(import.meta.url));
export function defaultRulesDir(): string {
  // works from src/ (tsx) and dist/ (compiled)
  return resolve(here, '..', 'rules');
}

const sefCache = new Map<string, unknown>();
function loadSef(path: string): unknown {
  let sef = sefCache.get(path);
  if (!sef) {
    if (!existsSync(path)) {
      throw new Error(`Validation rules not found at ${path}. Run "npm run setup-rules" once to download and compile the official PINT OM Schematron.`);
    }
    sef = JSON.parse(readFileSync(path, 'utf8'));
    sefCache.set(path, sef);
  }
  return sef;
}

const svrlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  removeNSPrefix: true,
  isArray: (name) => name === 'failed-assert' || name === 'successful-report',
});

function rootName(xml: string): 'Invoice' | 'CreditNote' {
  const m = xml.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '').match(/<\s*(?:[A-Za-z0-9_-]+:)?(Invoice|CreditNote)[\s>]/);
  if (!m) throw new Error('Not a UBL Invoice or CreditNote document (root element must be Invoice or CreditNote).');
  return m[1] as 'Invoice' | 'CreditNote';
}

function normSeverity(flag: string | undefined): Severity {
  const f = (flag ?? 'fatal').toLowerCase();
  if (f === 'warning') return 'warning';
  if (f === 'information' || f === 'info') return 'information';
  return 'fatal';
}

function textOf(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (typeof o['#text'] === 'string') return o['#text'];
  }
  return String(node);
}

function runSet(xml: string, sefPath: string, ruleSet: Finding['ruleSet']): Finding[] {
  const sef = loadSef(sefPath);
  const out = SaxonJS.transform({ stylesheetInternal: sef, sourceText: xml, destination: 'serialized' }, 'sync') as { principalResult: string };
  const svrl = svrlParser.parse(out.principalResult) as Record<string, any>;
  const report = svrl['schematron-output'] ?? {};
  const asserts: any[] = [...(report['failed-assert'] ?? []), ...(report['successful-report'] ?? [])];
  return asserts.map((a) => ({
    rule: a.id ?? '(no id)',
    severity: normSeverity(a.flag ?? a.role),
    message: textOf(a.text).replace(/\s+/g, ' ').trim(),
    location: a.location ?? '',
    ruleSet,
  }));
}

/**
 * Validate a PINT OM Invoice or CreditNote with the official Schematron rule sets
 * (PINT shared rules + Oman jurisdiction rules).
 */
export function validateXml(xml: string, opts: { rulesDir?: string } = {}): ValidationResult {
  const documentType = rootName(xml);
  const dir = join(opts.rulesDir ?? defaultRulesDir(), documentType === 'Invoice' ? 'trn-invoice' : 'trn-creditnote', 'schematron');
  const findings = [
    ...runSet(xml, join(dir, 'PINT-UBL-validation-preprocessed.sef.json'), 'PINT-UBL'),
    ...runSet(xml, join(dir, 'PINT-jurisdiction-aligned-rules.sef.json'), 'PINT-OM'),
  ];
  const errors = findings.filter((f) => f.severity === 'fatal');
  const warnings = findings.filter((f) => f.severity === 'warning');
  return { documentType, valid: errors.length === 0, errors, warnings };
}
