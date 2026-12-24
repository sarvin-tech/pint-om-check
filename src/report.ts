import type { ValidationResult } from './validate.js';
type XsdResult = { valid: boolean; errors: string[] };

/** Human-readable text report for a terminal or a log file. */
export function formatReport(file: string, r: ValidationResult, xsd?: XsdResult): string {
  const out: string[] = [];
  const ok = r.valid && (!xsd || xsd.valid);
  out.push(`${ok ? 'PASS' : 'FAIL'}  ${file}  (${r.documentType})`);
  if (xsd) out.push(`  UBL 2.1 XSD: ${xsd.valid ? 'ok' : `${xsd.errors.length} error(s)`}`);
  for (const e of xsd?.errors ?? []) out.push(`    XSD  ${e}`);
  out.push(`  PINT OM Schematron: ${r.errors.length} error(s), ${r.warnings.length} warning(s)`);
  for (const f of r.errors) out.push(`    ERROR ${f.rule}  ${f.message}\n          at ${f.location}`);
  for (const f of r.warnings) out.push(`    WARN  ${f.rule}  ${f.message}\n          at ${f.location}`);
  return out.join('\n');
}
