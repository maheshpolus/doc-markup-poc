/**
 * Repacks all XML files back into a .docx (ZIP) and writes to disk.
 * Also handles wiring up comments.xml relationships if they didn't exist.
 */

const fs = require("fs");
const JSZip = require("jszip");

const COMMENTS_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml";
const COMMENTS_RELATIONSHIP_TYPE =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments";

async function writeDocx(zip, documentXml, commentsXml, outputPath) {
  // Update document.xml
  zip.file("word/document.xml", documentXml);

  // Update or create comments.xml
  const hadComments = !!zip.file("word/comments.xml");
  zip.file("word/comments.xml", commentsXml);

  if (!hadComments) {
    // Wire up Content_Types.xml
    const ctXml = await zip.file("[Content_Types].xml").async("string");
    const updatedCt = addContentType(ctXml);
    zip.file("[Content_Types].xml", updatedCt);

    // Wire up word/_rels/document.xml.rels
    const relsPath = "word/_rels/document.xml.rels";
    const relsXml = await zip.file(relsPath).async("string");
    const updatedRels = addRelationship(relsXml);
    zip.file(relsPath, updatedRels);
  }

  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  fs.writeFileSync(outputPath, buffer);
}

function addContentType(ctXml) {
  if (ctXml.includes("comments+xml")) return ctXml; // already there
  const override =
    `<Override PartName="/word/comments.xml" ContentType="${COMMENTS_CONTENT_TYPE}"/>`;
  return ctXml.replace("</Types>", override + "</Types>");
}

function addRelationship(relsXml) {
  if (relsXml.includes("relationships/comments")) return relsXml; // already there
  const rel =
    `<Relationship Id="rIdFibiComments" ` +
    `Type="${COMMENTS_RELATIONSHIP_TYPE}" ` +
    `Target="comments.xml"/>`;
  return relsXml.replace("</Relationships>", rel + "</Relationships>");
}

module.exports = { writeDocx };
