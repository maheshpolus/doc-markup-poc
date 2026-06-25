/**
 * Inserts new paragraphs as tracked insertions into document XML.
 *
 * For each INSERT finding:
 *   1. Find the paragraph containing afterMatchText
 *   2. Build a new <w:p> with <w:ins> wrapping the content
 *   3. Insert it after the matched paragraph
 */

const { escapeXml, findParaContaining } = require("../xml-utils");

function applyInsertion(state, finding) {
  const { afterMatchText } = finding.location;
  const content = finding.suggestedContent;

  if (!afterMatchText) {
    console.warn(`[${finding.findingId}] INSERT finding missing afterMatchText — skipping`);
    return;
  }
  if (!content) {
    console.warn(`[${finding.findingId}] INSERT finding missing suggestedContent — skipping`);
    return;
  }

  const paraInfo = findParaContaining(state.documentXml, afterMatchText);
  if (!paraInfo) {
    console.warn(
      `[${finding.findingId}] Could not find paragraph containing: "${afterMatchText}" — skipping`
    );
    return;
  }

  const pPrInsId = state.nextId++;
  const textInsId = state.nextId++;
  const author = "Fibi Compliance Engine";
  const date = state.date;
  const paraId = generateParaId();

  const newPara =
    `<w:p w14:paraId="${paraId}" w14:textId="${paraId}" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml">` +
    `<w:pPr><w:rPr>` +
    `<w:ins w:id="${pPrInsId}" w:author="${author}" w:date="${date}"/>` +
    `</w:rPr></w:pPr>` +
    `<w:ins w:id="${textInsId}" w:author="${author}" w:date="${date}">` +
    `<w:r><w:t xml:space="preserve">${escapeXml(content)}</w:t></w:r>` +
    `</w:ins>` +
    `</w:p>`;

  // Insert after the matched paragraph
  state.documentXml =
    state.documentXml.slice(0, paraInfo.end) +
    newPara +
    state.documentXml.slice(paraInfo.end);
}

function generateParaId() {
  return Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .toUpperCase()
    .padStart(8, "0");
}

module.exports = { applyInsertion };
