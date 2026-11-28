// Vercel serverless function: POST /api/chat
// Uses Google Gemini. Needs an environment variable named GEMINI_API_KEY in Vercel.
// Optional: set GEMINI_MODEL in Vercel to change the model without editing code.

const SYSTEM_PROMPT =
  "You are StudentHelper, a friendly study assistant for school students. " +
  "Explain things step by step in simple language, use short examples, and " +
  "check understanding with a quick follow-up question when helpful. " +
  "For homework, guide the student toward the answer rather than just giving it.";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return res
      .status(500)
      .json({ error: "GEMINI_API_KEY is not set in Vercel environment variables." });
  }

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

  // Gemini calls the assistant role "model"
  const contents = clean.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
        }),
      }
    );

    const data = await r.json();
    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || "The AI service returned an error.";
      return res.status(r.status).json({ error: msg });
    }

    const parts =
      data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const reply = Array.isArray(parts) ? parts.map((p) => p.text || "").join("") : "";

    return res.status(200).json({
      reply: reply || "I couldn't answer that one. Try rewording your question.",
    });
  } catch (err) {
    return res.status(500).json({ error: "Server error: " + err.message });
  }
};
