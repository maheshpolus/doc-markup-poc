const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const os = require("os");

const { loadDocx, getXmlText } = require("./src/docx-parser");
const { buildStructureMap } = require("./src/structure-mapper");
const { evaluateDocument } = require("./src/ai-evaluator");
const { applyFindings } = require("./src/orchestrator");
const { writeDocx } = require("./src/docx-writer");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// ── /api/process ──────────────────────────────────────────────────────────────
// Accepts: docx file, rules file OR findings file, optional apiKey
// Returns: annotated .docx as download
app.post(
  "/api/process",
  upload.fields([
    { name: "docx", maxCount: 1 },
    { name: "rules", maxCount: 1 },
    { name: "findings", maxCount: 1 },
  ]),
  async (req, res) => {
    const logs = [];
    const log = (msg) => { logs.push(msg); console.log(msg); };

    try {
      // ── Validate inputs ──
      if (!req.files?.docx?.[0]) {
        return res.status(400).json({ error: "No .docx file uploaded." });
      }
      const hasRules = !!req.files?.rules?.[0];
      const hasFindings = !!req.files?.findings?.[0];
      if (!hasRules && !hasFindings) {
        return res.status(400).json({ error: "Upload either a rules file or a findings file." });
      }

      const apiKey = req.body.apiKey?.trim();
      if (hasRules && !hasFindings && !apiKey) {
        return res.status(400).json({ error: "A Claude API key is required for AI-powered mode." });
      }

      // ── Parse document ──
      log("Parsing document...");
      const docxBuffer = req.files.docx[0].buffer;
      const zip = await loadDocx_fromBuffer(docxBuffer);
      const documentXml = await getXmlText(zip, "word/document.xml");
      if (!documentXml) {
        return res.status(400).json({ error: "Invalid .docx: word/document.xml not found." });
      }
      const existingCommentsXml = await getXmlText(zip, "word/comments.xml");

      log("Building structure map...");
      const structureMap = buildStructureMap(documentXml);
      log(`Found ${structureMap.paragraphs.length} paragraphs.`);

      // ── Findings ──
      let findings;
      let mode;

      if (hasFindings) {
        mode = "findings";
        log("Mode: Pre-built findings (no AI)");
        const raw = req.files.findings[0].buffer.toString("utf8");
        findings = JSON.parse(raw);
      } else {
        mode = "ai";
        log("Mode: AI pipeline (Claude API)");
        const rulesRaw = req.files.rules[0].buffer.toString("utf8");
        const rules = JSON.parse(rulesRaw);
        log(`Rule set: ${rules.ruleSetName || rules.ruleSetId} (${(rules.rules || []).length} rules)`);

        // Temporarily set API key for this request
        process.env.ANTHROPIC_API_KEY = apiKey;
        findings = await evaluateDocument(structureMap, rules);
        log(`AI generated ${(findings.findings || []).length} findings.`);
      }

      const counts = { COMMENT: 0, REDLINE: 0, INSERT: 0 };
      for (const f of findings.findings || []) if (counts[f.action] !== undefined) counts[f.action]++;
      log(`Applying: ${counts.COMMENT} comments, ${counts.REDLINE} redlines, ${counts.INSERT} insertions`);

      // ── Apply findings ──
      const { documentXml: newDocXml, commentsXml: newCommentsXml } = await applyFindings(
        documentXml,
        existingCommentsXml,
        findings
      );

      // ── Write output to temp file ──
      const tmpOut = path.join(os.tmpdir(), `annotated-${Date.now()}.docx`);
      await writeDocx(zip, newDocXml, newCommentsXml, tmpOut);
      log("Done.");

      // ── Send file ──
      const originalName = req.files.docx[0].originalname.replace(/\.docx$/i, "");
      res.download(tmpOut, `${originalName}-annotated.docx`, () => {
        fs.unlink(tmpOut, () => {});
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message, logs });
    }
  }
);

// Helper: load docx from a Buffer (not a file path)
async function loadDocx_fromBuffer(buffer) {
  const JSZip = require("jszip");
  return JSZip.loadAsync(buffer);
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`\nDoc Markup UI running at http://localhost:${PORT}\n`));
