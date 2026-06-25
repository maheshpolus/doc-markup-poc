/**
 * Unzips a .docx and returns parsed XML for key parts.
 */

const JSZip = require("jszip");
const fs = require("fs");
const { XMLParser } = require("fast-xml-parser");

const PARSER_OPTS = {
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  preserveOrder: true,
  allowBooleanAttributes: true,
  parseAttributeValue: false,
  trimValues: false,
};

async function loadDocx(filePath) {
  const buffer = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buffer);
  return zip;
}

function getXmlText(zip, path) {
  const file = zip.file(path);
  if (!file) return null;
  return file.async("string");
}

module.exports = { loadDocx, getXmlText, PARSER_OPTS };
