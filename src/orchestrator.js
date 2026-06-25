/**
 * Applies all findings to the document XML using the appropriate engines.
 * Manages shared state: ID counter, comments XML, document XML.
 */

const { addComment } = require("./engines/comment-engine");
const { applyRedline } = require("./engines/redline-engine");
const { applyInsertion } = require("./engines/insertion-engine");

const COMMENTS_XML_TEMPLATE =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
  `<w:comments xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" ` +
  `xmlns:cx="http://schemas.microsoft.com/office/drawing/2014/chartex" ` +
  `xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ` +
  `xmlns:o="urn:schemas-microsoft-com:office:office" ` +
  `xmlns:oel="http://schemas.microsoft.com/office/2019/extlst" ` +
  `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
  `xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ` +
  `xmlns:v="urn:schemas-microsoft-com:vml" ` +
  `xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" ` +
  `xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
  `xmlns:w10="urn:schemas-microsoft-com:office:word" ` +
  `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
  `xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ` +
  `xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" ` +
  `xmlns:w16cex="http://schemas.microsoft.com/office/word/2018/wordml/cex" ` +
  `xmlns:w16cid="http://schemas.microsoft.com/office/word/2016/wordml/cid" ` +
  `xmlns:w16="http://schemas.microsoft.com/office/word/2018/wordml" ` +
  `xmlns:w16sdtdh="http://schemas.microsoft.com/office/word/2020/wordml/sdtdatahash" ` +
  `xmlns:w16se="http://schemas.microsoft.com/office/word/2015/wordml/symex" ` +
  `xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup" ` +
  `xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk" ` +
  `xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml" ` +
  `xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" ` +
  `mc:Ignorable="w14 w15 w16se w16cid w16 w16cex w16sdtdh oel cx wp14">` +
  `</w:comments>`;

async function applyFindings(documentXml, existingCommentsXml, findings) {
  // Start IDs at 1000 to avoid collision with existing IDs in the document
  const state = {
    documentXml,
    commentsXml: existingCommentsXml || COMMENTS_XML_TEMPLATE,
    nextId: 1000,
    date: new Date().toISOString().split(".")[0] + "Z",
  };

  const items = findings.findings || [];

  for (const finding of items) {
    try {
      switch (finding.action) {
        case "COMMENT":
          addComment(state, finding);
          break;
        case "REDLINE":
          applyRedline(state, finding);
          break;
        case "INSERT":
          applyInsertion(state, finding);
          break;
        default:
          console.warn(`[${finding.findingId}] Unknown action "${finding.action}" — skipping`);
      }
    } catch (err) {
      console.error(`[${finding.findingId}] Error applying finding:`, err.message);
    }
  }

  return {
    documentXml: state.documentXml,
    commentsXml: state.commentsXml,
  };
}

module.exports = { applyFindings, COMMENTS_XML_TEMPLATE };
