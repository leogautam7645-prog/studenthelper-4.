// Vercel serverless function: POST /api/chat
// Uses OpenRouter. Needs an environment variable named OPENROUTER_API_KEY in Vercel.
// Optional: set OPENROUTER_MODEL in Vercel to change the model (default: openrouter/free).

const SYSTEM_PROMPT =
  "You are StudentHelper, a friendly study assistant for school students. " +
  "Explain things step by step in simple language, use short examples, and " +
  "check understanding with a quick follow-up question when helpful. " +
  "For homework, guide the student toward the answer rather than just giving it.";

// Remove spaces, line breaks, quotes, and a pasted "Bearer " from a saved value
function cleanValue(v) {
  return String(v || "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const key = cleanValue(process.env.OPENROUTER_API_KEY);
  if (!key) {
    return res
      .status(500)
      .json({ error: "OPENROUTER_API_KEY is missing or empty in Vercel environment variables." });
  }
  if (!key.startsWith("sk-or-")) {
    return res.status(500).json({
      error:
        "OPENROUTER_API_KEY doesn't look like an OpenRouter key (it should start with sk-or-). Re-copy it from openrouter.ai/keys.",
    });
  }

  const model = cleanValue(process.env.OPENROUTER_MODEL) || "openrouter/free";

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const messages = Array.isArray(body && body.messages) ? body.messages : [];
  const clean = messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-20);

  if (clean.length === 0 || clean[clean.length - 1].role !== "user") {
    return res.status(400).json({ error: "Send at least one user message." });
  }

  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
        "HTTP-Referer": "https://studenthelper-4.vercel.app",
        "X-Title": "StudentHelper",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...clean],
      }),
    });

    let data = {};
    try { data = await r.json(); } catch (_) {}

    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || "The AI service returned an error (" + r.status + ").";
      return res.status(r.status).json({ error: msg });
    }

    const reply =
      data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;

    return res.status(200).json({ reply: reply || "I couldn't answer that one. Try rewording your question." });
  } catch (err) {
    return res.status(500).json({ error: "Server error: " + err.message });
  }
};
