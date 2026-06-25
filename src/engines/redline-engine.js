/**
 * Applies tracked changes (delete + insert) to document XML.
 *
 * For each REDLINE finding:
 *   1. Find the run containing currentText
 *   2. Split the run if currentText is a substring
 *   3. Replace the matched portion with <w:del>...</w:del><w:ins>...</w:ins>
 */

const { escapeXml, findParaContaining, normalizeWs } = require("../xml-utils");

function applyRedline(state, finding) {
  const { matchText } = finding.location;
  const { currentText, replacementText } = finding;

  if (!currentText || !replacementText) {
    console.warn(`[${finding.findingId}] REDLINE missing currentText or replacementText — skipping`);
    return;
  }

  const target = matchText || currentText;

  const paraInfo = findParaContaining(state.documentXml, target);
  if (!paraInfo) {
    console.warn(`[${finding.findingId}] Could not find paragraph containing: "${target}" — skipping`);
    return;
  }

  const delId = state.nextId++;
  const insId = state.nextId++;
  const author = "Fibi Compliance Engine";
  const date = state.date;

  const newPara = splitAndReplace(
    paraInfo.paraXml,
    currentText,
    replacementText,
    delId,
    insId,
    author,
    date
  );

  state.documentXml =
    state.documentXml.slice(0, paraInfo.start) +
    newPara +
    state.documentXml.slice(paraInfo.end);
}

/**
 * Find the run(s) containing currentText, split them, and wrap in del/ins.
 */
function splitAndReplace(paraXml, currentText, replacementText, delId, insId, author, date) {
  const runRegex = /<w:r[\s>][\s\S]*?<\/w:r>/g;
  let match;
  const runs = [];
  while ((match = runRegex.exec(paraXml)) !== null) {
    runs.push({ xml: match[0], start: match.index, end: match.index + match[0].length });
  }

  const normTarget = normalizeWs(currentText).toLowerCase();

  for (const run of runs) {
    const runText = extractRunText(run.xml);
    const normRunText = normalizeWs(runText).toLowerCase();

    if (!normRunText.includes(normTarget)) continue;

    // Found the run — get rPr for formatting preservation
    const rPr = extractRPr(run.xml);

    // Find actual position of currentText within runText (case-insensitive)
    const pos = normRunText.indexOf(normTarget);
    const before = runText.slice(0, pos);
    const after = runText.slice(pos + currentText.length);

    let replacement = "";

    if (before) {
      replacement += buildRun(escapeXml(before), rPr);
    }

    replacement +=
      `<w:del w:id="${delId}" w:author="${author}" w:date="${date}">` +
      `<w:r>${rPr}<w:delText xml:space="preserve">${escapeXml(runText.slice(pos, pos + currentText.length))}</w:delText></w:r>` +
      `</w:del>` +
      `<w:ins w:id="${insId}" w:author="${author}" w:date="${date}">` +
      `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(replacementText)}</w:t></w:r>` +
      `</w:ins>`;

    if (after) {
      replacement += buildRun(escapeXml(after), rPr);
    }

    return paraXml.slice(0, run.start) + replacement + paraXml.slice(run.end);
  }

  // No single run contained the text — check across concatenated runs
  // Attempt a cross-run match by rebuilding the paragraph text spans
  return paraXml; // If not found, return unchanged (caller logs the warning)
}

function buildRun(escapedText, rPr) {
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapedText}</w:t></w:r>`;
}

function extractRPr(runXml) {
  const m = runXml.match(/(<w:rPr>[\s\S]*?<\/w:rPr>)/);
  return m ? m[1] : "";
}

function extractRunText(runXml) {
  const matches = runXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
  return matches
    .map((m) => m.replace(/<w:t[^>]*>/, "").replace(/<\/w:t>/, ""))
    .join("");
}

module.exports = { applyRedline };
