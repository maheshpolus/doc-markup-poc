/**
 * Shared XML helpers for all markup engines.
 */

/** Collapse multiple whitespace chars to single space */
function normalizeWs(str) {
  return str.replace(/\s+/g, " ").trim();
}

/** XML-escape a plain string for safe insertion into XML text nodes */
function escapeXml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Find the first <w:p>...</w:p> block in documentXml whose text content
 * (all <w:t> elements concatenated) contains the given matchText (normalized, case-insensitive).
 *
 * Returns { paraXml, start, end } or null if not found.
 */
function findParaContaining(documentXml, matchText) {
  if (!matchText) return null;
  const normTarget = normalizeWs(matchText).toLowerCase();

  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let match;
  let found = null;

  while ((match = paraRegex.exec(documentXml)) !== null) {
    const paraXml = match[0];
    const text = extractAllText(paraXml);
    const normText = normalizeWs(text).toLowerCase();

    if (normText.includes(normTarget)) {
      if (found) {
        console.warn(
          `Ambiguous match for "${matchText}" — using first occurrence`
        );
        break;
      }
      found = { paraXml, start: match.index, end: match.index + match[0].length };
      // Don't break yet — check for ambiguity warning
    }
  }

  return found;
}

function extractAllText(paraXml) {
  const matches = paraXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
  return matches
    .map((m) => m.replace(/<w:t[^>]*>/, "").replace(/<\/w:t>/, ""))
    .join("");
}

/**
 * Safe regex replace that prevents dynamic content (containing $1, $&, etc.)
 * from being interpreted as replacement patterns.
 */
function safeReplace(str, pattern, dynamicContent) {
  return str.replace(pattern, () => dynamicContent);
}

module.exports = { normalizeWs, escapeXml, findParaContaining, safeReplace };
