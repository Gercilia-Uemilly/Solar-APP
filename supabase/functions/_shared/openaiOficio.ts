// Isolated provider adapter: document generation uses the owner's OpenAI balance.
interface Request {
  systemInstruction?: string;
  messages: { role: "user" | "model"; parts: { text?: string }[] }[];
  json?: boolean;
}

export function toGeminiMessages(systemPrompt: string | null, userPrompt: string): Request {
  return {
    systemInstruction: systemPrompt || undefined,
    messages: [{ role: "user", parts: [{ text: userPrompt }] }],
  };
}

export async function callOpenAIOficio(
  opts: Request,
  apiKey: string | undefined,
  request: typeof fetch = fetch,
): Promise<{ text: string; raw: unknown }> {
  if (!apiKey) {
    throw Object.assign(new Error("A chave OpenAI não está configurada."), { status: 503 });
  }
  const messages = [
    ...(opts.systemInstruction ? [{ role: "system", content: opts.systemInstruction }] : []),
    ...opts.messages.map(message => ({
      role: message.role === "model" ? "assistant" : "user",
      content: message.parts.map(part => part.text || "").join("\n"),
    })),
  ];
  const response = await request("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o", messages, max_completion_tokens: 8192, ...(opts.json === false ? {} : { response_format: { type: "json_object" } }) }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null);
    const insufficientQuota = details?.error?.code === "insufficient_quota";
    const status = insufficientQuota ? 402 : response.status;
    const message = insufficientQuota || status === 402
      ? "Saldo da OpenAI insuficiente. Confira o faturamento da conta vinculada à chave salva."
      : status === 401 || status === 403
        ? "A OpenAI recusou a chave ou o acesso ao modelo. Confira a chave salva e suas permissões."
        : status === 429
          ? "Limite de requisições da OpenAI excedido. Aguarde e tente novamente."
          : "A OpenAI está indisponível no momento. Tente novamente.";
    // Never expose provider error bodies, which may contain sensitive account details.
    throw Object.assign(new Error(message), { status });
  }
  const raw = await response.json();
  const text = raw?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    throw Object.assign(new Error("A OpenAI não retornou conteúdo. Tente novamente."), { status: 502 });
  }
  return { text, raw };
}