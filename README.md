# pint-om-check

> Need to build the invoices too? **Pro version:** [Fawtara Forge](https://sarvinbh.gumroad.com/l/fawtara-forge), JSON in, PINT OM XML out.

Check Oman e-invoices (Peppol **PINT OM**, the Fawtara programme) against the **official validation rules** from Node.js.
No Java, no hosted service: the official Schematron published by OpenPeppol for the Oman Tax Authority is compiled
once and run inside Node. Each failure comes back with its official rule id, message and XPath.

```bash
npm install
npm run setup-rules          # once: downloads https://docs.peppol.eu/poac/om/pint-om/resources.zip (about 2 MB) and compiles it
npm test                     # all 40 official sample invoices pass, broken copies fail with the right rule
npm run check -- invoice.xml more.xml          # or --json
```

```ts
import { validateXml } from './src/index.js';
const r = validateXml(xml);           // { valid, errors: [{ rule, message, location }], warnings }
```

Rules version: PINT OM Billing 1.0.1 (Final, 29 July 2026). For a newer release run
`npm run setup-rules -- --url <resources.zip url>`. `rules/manifest.json` records the archive's SHA-256.

Not certified or endorsed by the Oman Tax Authority or OpenPeppol, and not tax advice. A pass means the file meets the
published rules; your accredited service provider may apply more checks.

## Pro version: build the XML too

[**Fawtara Forge**](https://sarvinbh.gumroad.com/l/fawtara-forge) (paid) adds the builder: plain JSON in, PINT OM
invoice, credit note or debit note out (full, simplified, summary, continuous, export, e-commerce, deemed supply;
VAT S/Z/E/O; OMR or foreign currency), with exact baisa maths, the transaction-type code and version-5 UUIDs made for you,
a UBL 2.1 XSD check, 10 worked examples and 98 tests.

> **New Year offer:** code `NEWYEAR2027` takes 30% off every kit and the bundle until 7 January 2027 (23:59, UTC+3).

MIT licence. Contact: sarviin.behyad@gmail.com
