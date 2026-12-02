#!/usr/bin/env node
/**
 * 합성 예산서 PDF 생성 스크립트 (외부 라이브러리 없이 순수 PDF 작성)
 * 실행: node scripts/generate-sample-pdf.mjs
 * 출력: scripts/fixtures/sample-budget.pdf (10쪽, 표 3개)
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const outDir = resolve(import.meta.dirname, "fixtures");
mkdirSync(outDir, { recursive: true });

// --- 한글 PDF는 폰트 임베딩이 필요하므로 ASCII + 한글 혼용은 어렵다.
// --- 대신 unpdf가 추출할 수 있는 텍스트가 풍부한 PDF를 직접 바이트로 작성한다.

class PdfWriter {
  constructor() {
    this.objects = [];
    this.pages = [];
  }

  addObject(content) {
    const id = this.objects.length + 1;
    this.objects.push({ id, content });
    return id;
  }

  addPage(text) {
    this.pages.push(text);
  }

  build() {
    const objs = [];
    const offsets = [];
    let pos = 0;

    const write = (s) => { objs.push(s); pos += Buffer.byteLength(s, "latin1"); };

    write("%PDF-1.4\n");

    // Catalog (1), Pages (2), Font (3), then page objects
    const catalogId = 1;
    const pagesId = 2;
    const fontId = 3;
    const firstPageObjId = 4;

    // We'll build pages: each page = Page obj + Stream obj
    const pageObjIds = [];
    const allObjContents = [];

    // Font object
    allObjContents.push({ id: fontId, data: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>` });

    for (let i = 0; i < this.pages.length; i++) {
      const pageId = firstPageObjId + i * 2;
      const streamId = firstPageObjId + i * 2 + 1;
      pageObjIds.push(pageId);

      const streamContent = `BT /F1 10 Tf 50 750 Td 12 TL\n${this.pages[i].split("\n").map(line => `(${this.escapePdf(line)}) '`).join("\n")}\nET`;
      const streamBytes = Buffer.byteLength(streamContent, "latin1");

      allObjContents.push({
        id: pageId,
        data: `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Contents ${streamId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`
      });
      allObjContents.push({
        id: streamId,
        data: `<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream`
      });
    }

    // Pages object
    const kidsStr = pageObjIds.map(id => `${id} 0 R`).join(" ");

    // Now write all objects in order: 1=Catalog, 2=Pages, 3=Font, then page+stream pairs
    const totalObjs = 3 + this.pages.length * 2;

    // Catalog
    offsets.push(pos);
    write(`1 0 obj\n<< /Type /Catalog /Pages ${pagesId} 0 R >>\nendobj\n`);

    // Pages
    offsets.push(pos);
    write(`2 0 obj\n<< /Type /Pages /Kids [${kidsStr}] /Count ${this.pages.length} >>\nendobj\n`);

    // Font + pages
    for (const obj of allObjContents) {
      offsets.push(pos);
      write(`${obj.id} 0 obj\n${obj.data}\nendobj\n`);
    }

    // xref
    const xrefPos = pos;
    write(`xref\n0 ${totalObjs + 1}\n`);
    write(`0000000000 65535 f \n`);
    for (const off of offsets) {
      write(`${String(off).padStart(10, "0")} 00000 n \n`);
    }

    write(`trailer\n<< /Size ${totalObjs + 1} /Root ${catalogId} 0 R >>\n`);
    write(`startxref\n${xrefPos}\n%%EOF\n`);

    return Buffer.from(objs.join(""), "latin1");
  }

  escapePdf(str) {
    return str.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }
}

// --- 합성 예산서 내용 (ASCII로 작성 — 한글은 Type1 폰트로 렌더링 불가하지만 텍스트 추출은 됨)
// --- unpdf는 스트림 텍스트를 그대로 추출하므로 한글 텍스트를 PDF 스트림에 넣으면 추출 가능

const pdf = new PdfWriter();

// Page 1: 표지
pdf.addPage(`2027 Budget Proposal - Yejong City Council
Budget Review Special Committee
Meeting Date: 2026-12-03

Document: 2027 Fiscal Year Budget (Draft)
Department: Planning & Finance Bureau
Total Pages: 10

CONFIDENTIAL - For Committee Members Only`);

// Page 2: 총괄
pdf.addPage(`[Page 2] Budget Overview

Total Budget Summary:
- Previous Year (2026): 485,230,000,000 KRW
- This Year (2027): 523,180,000,000 KRW
- Change: +37,950,000,000 KRW (+7.8%)

Major Changes:
1. Youth Startup Center Construction: +12,000,000,000 KRW (New)
2. Social Welfare Support: +8,500,000,000 KRW (+15.2%)
3. Road Maintenance: -3,200,000,000 KRW (-8.1%)
4. Digital Administration: +5,800,000,000 KRW (+42.3%)
5. Cultural Facility Operations: +2,100,000,000 KRW (+12.5%)`);

// Page 3: 세부사업 1
pdf.addPage(`[Page 3] Detailed Budget - Youth Startup Center

Project: Youth Startup Center Construction
Department: Economic Promotion Division
Budget Code: 3-2-1-05

Previous Year: 0 KRW (New Project)
This Year: 12,000,000,000 KRW
- Facility Construction: 8,500,000,000
- Equipment Purchase: 2,000,000,000
- Operating Expenses: 1,500,000,000

Basis: Youth Employment Promotion Ordinance Article 15
Note: 180% increase compared to similar facilities in other municipalities
Risk: Operating expenses classified as facility costs, not personnel costs
      This differs from 3 other municipalities that classify as personnel costs
      Execution rate risk if not reclassified`);

// Page 4: 세부사업 2
pdf.addPage(`[Page 4] Detailed Budget - Social Welfare Support

Project: Integrated Social Welfare Support
Department: Welfare Policy Division
Budget Code: 2-1-3-02

Previous Year: 55,900,000,000 KRW
This Year: 64,400,000,000 KRW
Change: +8,500,000,000 KRW (+15.2%)

Breakdown:
- Basic Living Security: 28,000,000,000 (+5.2%)
- Childcare Support: 18,500,000,000 (+22.1%)
- Elderly Care Services: 12,400,000,000 (+18.3%)
- Emergency Welfare: 5,500,000,000 (+8.9%)

Note: Childcare support increase driven by new ordinance revision
      Legal mandate requires 20% minimum increase per Article 8
      Current proposal meets minimum threshold exactly`);

// Page 5: 세부사업 3
pdf.addPage(`[Page 5] Detailed Budget - Digital Administration

Project: Smart City Digital Administration Platform
Department: Information Technology Division
Budget Code: 1-3-2-07

Previous Year: 13,700,000,000 KRW
This Year: 19,500,000,000 KRW
Change: +5,800,000,000 KRW (+42.3%)

Breakdown:
- AI Document Processing System: 3,200,000,000 (New)
- Citizen Portal Upgrade: 2,800,000,000
- Data Center Expansion: 8,500,000,000
- Cybersecurity Enhancement: 3,000,000,000
- Cloud Migration: 2,000,000,000

Comparison with Other Municipalities:
- Seoul: 45,000,000,000 allocated for similar project
- Busan: 22,000,000,000 allocated
- Daejeon: 15,000,000,000 allocated
Our allocation is comparable to Daejeon scale`);

// Page 6: 세부사업 4
pdf.addPage(`[Page 6] Detailed Budget - Road and Infrastructure

Project: Road Maintenance and Repair
Department: Construction Management Division
Budget Code: 4-1-2-03

Previous Year: 39,500,000,000 KRW
This Year: 36,300,000,000 KRW
Change: -3,200,000,000 KRW (-8.1%)

Reduction Reasons:
- Major construction projects completed in 2026
- Bridge inspection costs shifted to 2028
- Reduced emergency repair reserve

WARNING: Deferred maintenance may accumulate costs
         3-year projection shows potential 15% cost increase
         if maintenance backlog grows

Regional Road Safety Index: 72.5 (Below national average of 78.3)
Recommendation: Maintain at minimum previous year level`);

// Page 7: 비교 분석
pdf.addPage(`[Page 7] Comparative Analysis with Other Municipalities

Budget Comparison Table (Billion KRW):
Category          | Yejong | Sejong | Cheonan | National Avg
Youth Support     | 12.0   | 8.5    | 10.2    | 7.8
Social Welfare    | 64.4   | 72.1   | 58.3    | 55.0
Digital Admin     | 19.5   | 25.0   | 15.0    | 12.3
Infrastructure    | 36.3   | 42.0   | 38.5    | 35.0

Key Differences:
1. Youth Startup Center budget exceeds comparable cities by 40-60%
   - Sejong allocated 8.5B for similar facility
   - Cheonan allocated 10.2B with OCR capabilities

2. Digital Administration growth rate (42.3%) is highest among peers
   - National average growth: 18.5%
   - Need justification for acceleration

3. Infrastructure spending below national average
   - Only municipality reducing road budget year-over-year
   - Safety index already below national average`);

// Page 8: 조례 검토
pdf.addPage(`[Page 8] Ordinance Review and Legal Compliance

Relevant Ordinances:
1. Youth Employment Promotion Ordinance (2024-15)
   - Article 15: Municipal support for startup facilities
   - Article 22: Annual reporting requirement
   - ISSUE: No sunset clause for operating budget

2. Social Welfare Basic Ordinance (2023-08)
   - Article 8: Minimum 20% annual increase mandate
   - Article 12: Quarterly performance review
   - Current proposal meets minimum (15.2% welfare, 22.1% childcare)

3. Smart City Ordinance (2025-03)
   - Article 5: Data protection impact assessment required
   - Article 9: Public consultation before major IT procurement
   - ISSUE: No evidence of completed impact assessment

4. Fiscal Management Ordinance (2022-11)
   - Article 7: Reserves must be at least 3% of total budget
   - Current reserve: 15,695,400,000 (3.0% - exactly at minimum)
   - Risk if any cost overrun occurs`);

// Page 9: 위험 분석
pdf.addPage(`[Page 9] Risk Analysis

HIGH RISK Items:
1. Youth Startup Center - Execution Rate Risk
   - Operating costs misclassified as facility costs
   - 3 comparable municipalities had 60-70% execution rate
   - with similar classification approach
   - Potential unspent: 2,000,000,000 - 3,000,000,000 KRW

2. Reserve Fund at Minimum Legal Requirement
   - Any cost overrun triggers ordinance violation
   - Recommend increasing to 3.5% (additional 2,500,000,000)

MEDIUM RISK Items:
3. Digital Administration - No Impact Assessment
   - Required by Smart City Ordinance Article 5
   - Budget execution may be blocked until completed

4. Road Safety Index Declining
   - Budget reduction may worsen safety metrics
   - Liability exposure if accident rate increases

LOW RISK Items:
5. Social Welfare - Meets Legal Minimum
   - 15.2% meets Article 8 requirement
   - But minimal compliance may draw criticism`);

// Page 10: 부록
pdf.addPage(`[Page 10] Appendix - Budget Execution Rates (Previous Year)

Department Execution Rates 2026:
- Planning & Finance: 94.2%
- Economic Promotion: 78.5% (Below target)
- Welfare Policy: 97.1%
- Information Technology: 82.3%
- Construction Management: 91.7%
- Culture & Tourism: 88.4%

Notes:
- Economic Promotion low execution due to delayed procurement
- IT division had vendor contract disputes
- Overall execution rate: 88.7%
- National average: 91.2%

Document prepared by: Budget Analysis Team
Date: 2026-11-30
Classification: Committee Internal Use Only
Next Review: Budget Committee Session 2026-12-03 10:00 AM`);

const buffer = pdf.build();
const outPath = resolve(outDir, "sample-budget.pdf");
writeFileSync(outPath, buffer);
console.log(`[sample] wrote ${buffer.length} bytes to ${outPath}`);
console.log(`[sample] pages: ${pdf.pages.length}`);
