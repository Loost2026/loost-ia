exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Método não permitido." }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "A chave GEMINI_API_KEY ainda não foi configurada no Netlify."
      })
    };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const rules = typeof body.rules === "string" ? body.rules : "Você é a Loost, uma assistente de IA especialista em jogos. Responda em português do Brasil, curto e direto.";
    const turns = Array.isArray(body.turns) ? body.turns.slice(-12) : [];

    const contents = turns.map(function (t) {
      return {
        role: t.role === "assistant" ? "model" : "user",
        parts: [{ text: String(t.content || "") }]
      };
    });

    if (contents.length === 0) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Envie uma pergunta." })
      };
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: rules }] },
        contents: contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 350
        }
      })
    });

    const data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      const msg = (data.error && data.error.message) || "Erro ao consultar a IA.";
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Erro da IA: " + msg })
      };
    }

    const text =
      (data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts &&
        data.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("").trim()) ||
      "Não consegui montar uma resposta. Tenta reformular a pergunta.";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Falha interna ao falar com a Loost IA." })
    };
  }
};
