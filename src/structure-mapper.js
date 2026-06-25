/**
 * Walks the raw document XML string and builds a flat structure map of paragraphs.
 * Works directly on the XML string to avoid namespace/attribute issues with parsers.
 */

const { v4: uuidv4 } = require("uuid");

// Extract text from a <w:p> block (all <w:t> content concatenated)
function extractParaText(paraXml) {
  const matches = paraXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
  return matches
    .map((m) => {
      const inner = m.replace(/<w:t[^>]*>/, "").replace(/<\/w:t>/, "");
      return inner;
    })
    .join("");
}

// Detect if a paragraph is a heading and get its level
function getHeadingLevel(paraXml) {
  const styleMatch = paraXml.match(/<w:pStyle\s+w:val="([^"]+)"/);
  if (!styleMatch) return null;
  const style = styleMatch[1];
  if (/^heading\s*(\d+)$/i.test(style)) {
    return parseInt(style.replace(/\D/g, ""), 10);
  }
  // Also handle "Heading1", "Heading2" etc.
  if (/^Heading\s*(\d+)$/i.test(style)) {
    return parseInt(style.replace(/\D/g, ""), 10);
  }
  return null;
}

function getParaId(paraXml, index) {
  const m = paraXml.match(/w14:paraId="([^"]+)"/);
  if (m) return m[1];
  // Generate a stable fake paraId
  return `GEN${index.toString(16).padStart(4, "0").toUpperCase()}0000`;
}

function buildStructureMap(documentXml) {
  // Split into paragraph blocks
  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  const paras = documentXml.match(paraRegex) || [];

  const paragraphs = [];
  let sectionHeading = null;
  let sectionIndex = -1;

  for (let i = 0; i < paras.length; i++) {
    const paraXml = paras[i];
    const text = extractParaText(paraXml).trim();
    if (!text) continue;

    const headingLevel = getHeadingLevel(paraXml);
    const paraId = getParaId(paraXml, i);

    if (headingLevel !== null) {
      sectionHeading = text;
      sectionIndex++;
    }

    paragraphs.push({
      index: paragraphs.length,
      paraId,
      text,
      heading: headingLevel !== null ? headingLevel : null,
      sectionHeading,
      sectionIndex: sectionIndex < 0 ? 0 : sectionIndex,
    });
  }

  return {
    documentId: uuidv4(),
    paragraphs,
  };
}

module.exports = { buildStructureMap };
