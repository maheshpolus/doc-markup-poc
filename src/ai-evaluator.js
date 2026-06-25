/**
 * Sends the document structure map + rules to Claude and returns structured findings.
 */

const Anthropic = require("@anthropic-ai/sdk");

function buildPrompt(structureMap, rules) {
  return `You are a compliance document reviewer. You will receive:
1. A DOCUMENT STRUCTURE MAP — JSON containing every paragraph in the document with its index, text, and section information
2. A set of COMPLIANCE RULES — JSON describing what to check for

Your job: evaluate the document against each rule and return structured findings.

DOCUMENT STRUCTURE MAP:
${JSON.stringify(structureMap, null, 2)}

COMPLIANCE RULES:
${JSON.stringify(rules.rules, null, 2)}

For each rule violation or gap found, produce a finding. Return a JSON object with this exact schema:
{
  "findings": [
    {
      "findingId": "F001",
      "ruleId": "the rule's ruleId",
      "ruleName": "the rule's ruleName",
      "severity": "the rule's severity",
      "action": "COMMENT | REDLINE | INSERT (use the action specified in the rule)",
      "location": {
        "matchText": "exact substring from the document to anchor this finding (for COMMENT and REDLINE)",
        "afterMatchText": "exact substring from the document — insert new content AFTER the paragraph containing this text (for INSERT only)"
      },
      "message": "explanation of the finding for COMMENT actions",
      "currentText": "the exact text to replace (for REDLINE only)",
      "replacementText": "the corrected text (for REDLINE only)",
      "suggestedContent": "the full clause to insert (for INSERT only)"
    }
  ]
}

CRITICAL RULES:
- matchText / afterMatchText MUST be exact substrings copied from the document structure map. Do not paraphrase or shorten them.
- For REDLINE findings, currentText must be the exact text to strike through, and replacementText is what replaces it.
- For INSERT findings, use the rule's templateContent as a starting point but adapt the language to match the document's style and tone.
- For COMMENT findings, the message should cite the rule and explain the concern clearly.
- If a rule is already satisfied by the document, do NOT create a finding for it.
- Return ONLY the JSON object, no other text, no markdown fences.
- Use sequential findingIds: F001, F002, F003, etc.`;
}

async function evaluateDocument(structureMap, rules) {
  const client = new Anthropic();

  let response;
  try {
    response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [{ role: "user", content: buildPrompt(structureMap, rules) }],
    });
  } catch (err) {
    throw new Error(`Claude API call failed: ${err.message}`);
  }

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  // Strip markdown fences if present
  const clean = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();

  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch (_) {
    // Retry once with a nudge
    console.warn("AI response was not valid JSON, retrying...");
    const retryResponse = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [
        { role: "user", content: buildPrompt(structureMap, rules) },
        { role: "assistant", content: text },
        {
          role: "user",
          content:
            "Your response was not valid JSON. Please return ONLY the raw JSON object, no markdown, no explanation.",
        },
      ],
    });
    const retryText = retryResponse.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    const retryClean = retryText
      .replace(/^```json\s*/i, "")
      .replace(/```\s*$/, "")
      .trim();
    parsed = JSON.parse(retryClean);
  }

  return parsed;
}

module.exports = { evaluateDocument };
