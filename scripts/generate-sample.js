/**
 * Generates sample/input.docx using the docx npm package.
 * Run once: node scripts/generate-sample.js
 */

const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
} = require("docx");
const fs = require("fs");
const path = require("path");

const doc = new Document({
  styles: {
    default: {
      document: { run: { font: "Times New Roman", size: 24 } },
    },
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      children: [
        new Paragraph({
          text: "Sample Vendor Agreement",
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),

        new Paragraph({
          text: "Section 1: Terms and Conditions",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 300, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("1.1 The Vendor agrees to provide professional services as described in Exhibit A attached hereto.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("1.2 Payment shall be made within 30 days of invoice receipt. All invoices must include a valid purchase order number.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("1.3 This Agreement shall commence on the Effective Date and continue for a period of twelve (12) months unless terminated earlier in accordance with Section 4.")],
          spacing: { after: 120 },
        }),

        new Paragraph({
          text: "Section 2: Confidentiality",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 300, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("2.1 The Vendor shall maintain the confidentiality of all proprietary information disclosed by the University during the term of this Agreement.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("2.2 Confidential information shall not include information that is publicly available or independently developed by the Vendor.")],
          spacing: { after: 120 },
        }),

        new Paragraph({
          text: "Section 3: Liability",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 300, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("3.1 Neither party shall be liable for indirect, incidental, or consequential damages arising out of this Agreement.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("3.2 The Vendor maintains professional liability insurance with coverage of not less than one million dollars ($1,000,000) per occurrence.")],
          spacing: { after: 120 },
        }),

        new Paragraph({
          text: "Section 4: Termination",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 300, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("4.1 Either party may terminate this Agreement with thirty (30) days written notice.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("4.2 Upon termination, the Vendor shall return all University materials and data within fifteen (15) business days.")],
          spacing: { after: 120 },
        }),

        new Paragraph({
          text: "Section 5: General Provisions",
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 300, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("5.1 This Agreement shall be governed by the laws of the State of Massachusetts.")],
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun("5.2 Any amendments to this Agreement must be in writing and signed by both parties.")],
          spacing: { after: 120 },
        }),
      ],
    },
  ],
});

const outPath = path.join(__dirname, "../sample/input.docx");
fs.mkdirSync(path.dirname(outPath), { recursive: true });

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(outPath, buffer);
  console.log("Generated: sample/input.docx");
});
