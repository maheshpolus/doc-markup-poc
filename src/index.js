#!/usr/bin/env node
/**
 * CLI entry point for the document markup PoC.
 *
 * Mode 1 (AI pipeline): --input + --rules
 * Mode 2 (findings-only): --input + --findings
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const fs = require("fs");
const path = require("path");

const { loadDocx, getXmlText } = require("./docx-parser");
const { buildStructureMap } = require("./structure-mapper");
const { evaluateDocument } = require("./ai-evaluator");
const { applyFindings } = require("./orchestrator");
const { writeDocx } = require("./docx-writer");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      args[key] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
    }
  }
  return args;
}

function printUsage() {
  console.log(`
Usage:
  # Mode 1 — AI evaluation
  node src/index.js --input <file.docx> --rules <rules.json> --output <out.docx>

  # Mode 2 — Pre-built findings (skip AI)
  node src/index.js --input <file.docx> --findings <findings.json> --output <out.docx>

Optional:
  --export-map <path>       Export structure map JSON for debugging
  --export-findings <path>  Export AI-generated findings JSON (Mode 1 only)
`);
}

async function main() {
  const args = parseArgs(process.argv);

  if (!args.input || !args.output || (!args.rules && !args.findings)) {
    printUsage();
    process.exit(1);
  }

  const inputPath = path.resolve(args.input);
  const outputPath = path.resolve(args.output);

  // Ensure output directory exists
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  console.log(`\nLoading: ${inputPath}`);
  const zip = await loadDocx(inputPath);

  const documentXml = await getXmlText(zip, "word/document.xml");
  if (!documentXml) {
    console.error("ERROR: word/document.xml not found in the .docx file");
    process.exit(1);
  }

  const existingCommentsXml = await getXmlText(zip, "word/comments.xml");

  // Build structure map
  console.log("Building structure map...");
  const structureMap = buildStructureMap(documentXml);
  console.log(`  Found ${structureMap.paragraphs.length} paragraphs`);

  if (args["export-map"]) {
    const mapPath = path.resolve(args["export-map"]);
    fs.mkdirSync(path.dirname(mapPath), { recursive: true });
    fs.writeFileSync(mapPath, JSON.stringify(structureMap, null, 2));
    console.log(`  Structure map saved to: ${mapPath}`);
  }

  let findings;

  if (args.findings && !args.rules) {
    // Mode 2: load pre-built findings
    console.log("\nMode 2: Loading pre-built findings...");
    const findingsPath = path.resolve(args.findings);
    findings = JSON.parse(fs.readFileSync(findingsPath, "utf8"));
    console.log(`  Loaded ${(findings.findings || []).length} findings`);
  } else {
    // Mode 1: AI evaluation
    console.log("\nMode 1: Running AI evaluation...");
    const rulesPath = path.resolve(args.rules);
    const rules = JSON.parse(fs.readFileSync(rulesPath, "utf8"));
    console.log(`  Rule set: ${rules.ruleSetName || rules.ruleSetId}`);
    console.log(`  Rules count: ${(rules.rules || []).length}`);

    findings = await evaluateDocument(structureMap, rules);
    console.log(`  AI generated ${(findings.findings || []).length} findings`);

    if (args["export-findings"]) {
      const findingsPath = path.resolve(args["export-findings"]);
      fs.mkdirSync(path.dirname(findingsPath), { recursive: true });
      fs.writeFileSync(findingsPath, JSON.stringify(findings, null, 2));
      console.log(`  Findings saved to: ${findingsPath}`);
    }
  }

  // Apply findings
  console.log("\nApplying findings to document...");
  const counts = { COMMENT: 0, REDLINE: 0, INSERT: 0 };
  for (const f of findings.findings || []) {
    if (counts[f.action] !== undefined) counts[f.action]++;
  }
  console.log(`  Comments: ${counts.COMMENT}  Redlines: ${counts.REDLINE}  Insertions: ${counts.INSERT}`);

  const { documentXml: newDocXml, commentsXml: newCommentsXml } = await applyFindings(
    documentXml,
    existingCommentsXml,
    findings
  );

  // Write output
  console.log("\nWriting output...");
  await writeDocx(zip, newDocXml, newCommentsXml, outputPath);
  console.log(`\nDone! Output saved to: ${outputPath}`);
  console.log("Open in Microsoft Word and review with Track Changes enabled.\n");
}

main().catch((err) => {
  console.error("\nFATAL ERROR:", err.message);
  if (process.env.DEBUG) console.error(err.stack);
  process.exit(1);
});
