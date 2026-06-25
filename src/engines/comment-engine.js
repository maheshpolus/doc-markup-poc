/**
 * Adds sidebar comments to document XML and manages comments.xml.
 *
 * Strategy:
 *   1. Find the paragraph containing matchText
 *   2. Find the specific run(s) that contain matchText (splitting if needed)
 *   3. Wrap with commentRangeStart / commentRangeEnd / commentReference
 *   4. Add comment definition to comments.xml
 */

const { normalizeWs, escapeXml, findParaContaining } = require("../xml-utils");

function addComment(state, finding) {
  const { matchText } = finding.location;
  if (!matchText) {
    console.warn(`[${finding.findingId}] COMMENT finding missing matchText — skipping`);
    return;
  }

  const paraInfo = findParaContaining(state.documentXml, matchText);
  if (!paraInfo) {
    console.warn(
      `[${finding.findingId}] Could not find paragraph containing: "${matchText}" — skipping`
    );
    return;
  }

  const commentId = state.nextId++;
  const author = "Fibi Compliance Engine";
  const date = state.date;
  const commentText = escapeXml(finding.message || finding.ruleName);

  // Build comment definition
  const commentDef = `<w:comment w:id="${commentId}" w:author="${author}" w:date="${date}">` +
    `<w:p>` +
    `<w:pPr><w:pStyle w:val="CommentText"/></w:pPr>` +
    `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r>` +
    `<w:r><w:t xml:space="preserve">${commentText}</w:t></w:r>` +
    `</w:p>` +
    `</w:comment>`;

  state.commentsXml = appendComment(state.commentsXml, commentDef);

  // Build range markers to wrap the matched text within the paragraph
  const rangeStart = `<w:commentRangeStart w:id="${commentId}"/>`;
  const rangeEnd = `<w:commentRangeEnd w:id="${commentId}"/>`;
  const rangeRef =
    `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr>` +
    `<w:commentReference w:id="${commentId}"/></w:r>`;

  // Replace the paragraph in documentXml with a version that has the markers
  const newPara = injectCommentMarkersIntoPara(paraInfo.paraXml, matchText, rangeStart, rangeEnd, rangeRef);
  state.documentXml = state.documentXml.slice(0, paraInfo.start) + newPara + state.documentXml.slice(paraInfo.end);
}

function appendComment(commentsXml, commentDef) {
  // Use function replacements to avoid $1, $&, etc. in dynamic XML being
  // misinterpreted as regex replacement patterns.
  //
  // The self-closing check MUST use a strict `/>/` so it stops matching
  // after we've already converted the root tag to an open/close pair.
  if (/<w:comments [^>]*\/>/.test(commentsXml)) {
    // Convert self-closing root to open+close and insert the comment inside
    return commentsXml.replace(
      /(<w:comments [^>]*)\/>/,
      (_, attrs) => `${attrs}>${commentDef}</w:comments>`
    );
  }
  // Already an open/close root — just insert before the closing tag
  return commentsXml.replace(/<\/w:comments>/, () => commentDef + "</w:comments>");
}

/**
 * Inject comment markers into the paragraph XML around the matched text.
 * We insert rangeStart before the first run containing matchText,
 * and rangeEnd + rangeRef after the last such run.
 *
 * For simplicity (and correctness), we wrap the entire paragraph content
 * if the text spans multiple runs, and use simple before/after injection.
 */
function injectCommentMarkersIntoPara(paraXml, matchText, rangeStart, rangeEnd, rangeRef) {
  const normalized = normalizeWs(matchText);

  // Strategy: find the run(s) containing the match text.
  // We'll split the paragraph at the first run that contains the match.
  // For multi-run text we anchor on the first word of the match found in any run.

  // Simple approach: find the first <w:r>...</w:r> whose text content contains matchText
  // If matchText spans runs, wrap the whole body between first and last matching run.

  const runRegex = /<w:r[\s>][\s\S]*?<\/w:r>/g;
  let match;
  const runs = [];
  while ((match = runRegex.exec(paraXml)) !== null) {
    runs.push({ xml: match[0], start: match.index, end: match.index + match[0].length });
  }

  // Collect run texts in order
  const allText = runs.map((r) => extractRunText(r.xml)).join("");
  const normAll = normalizeWs(allText);
  const normTarget = normalizeWs(normalized);

  if (!normAll.toLowerCase().includes(normTarget.toLowerCase())) {
    // Text not found in runs — wrap the whole paragraph body content
    // Find the position after <w:pPr> or after opening <w:p...>
    return insertAroundBody(paraXml, rangeStart, rangeEnd, rangeRef);
  }

  // Find which run(s) contain the match text
  let accumulated = "";
  let startRunIdx = -1;
  let endRunIdx = -1;
  for (let i = 0; i < runs.length; i++) {
    const prev = accumulated;
    accumulated += extractRunText(runs[i].xml);
    const normAcc = normalizeWs(accumulated);
    if (startRunIdx === -1 && normAcc.toLowerCase().includes(normTarget.toLowerCase().substring(0, 3))) {
      startRunIdx = i;
    }
    if (normAcc.toLowerCase().includes(normTarget.toLowerCase())) {
      endRunIdx = i;
      break;
    }
  }

  if (startRunIdx === -1 || endRunIdx === -1) {
    return insertAroundBody(paraXml, rangeStart, rangeEnd, rangeRef);
  }

  // Insert rangeStart before runs[startRunIdx] and rangeEnd + rangeRef after runs[endRunIdx]
  const insertBefore = runs[startRunIdx].start;
  const insertAfter = runs[endRunIdx].end;

  return (
    paraXml.slice(0, insertBefore) +
    rangeStart +
    paraXml.slice(insertBefore, insertAfter) +
    rangeEnd +
    rangeRef +
    paraXml.slice(insertAfter)
  );
}

function insertAroundBody(paraXml, rangeStart, rangeEnd, rangeRef) {
  // Put markers around all runs in the paragraph
  const firstRun = paraXml.search(/<w:r[\s>]/);
  const lastRunEnd = paraXml.lastIndexOf("</w:r>") + "</w:r>".length;
  if (firstRun === -1 || lastRunEnd <= 0) return paraXml;
  return (
    paraXml.slice(0, firstRun) +
    rangeStart +
    paraXml.slice(firstRun, lastRunEnd) +
    rangeEnd +
    rangeRef +
    paraXml.slice(lastRunEnd)
  );
}

function extractRunText(runXml) {
  const matches = runXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
  return matches
    .map((m) => m.replace(/<w:t[^>]*>/, "").replace(/<\/w:t>/, ""))
    .join("");
}

module.exports = { addComment };
