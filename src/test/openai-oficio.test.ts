import { describe, it, expect, vi } from "vitest";
import { callOpenAIOficio, toGeminiMessages } from "../../supabase/functions/_shared/openaiOficio";

describe("OpenAI própria para ofícios", () => {
  it("envia diretamente à OpenAI, sem consumir o gateway Lovable", async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"oficio":"ok"}' } }] })));
    const result = await callOpenAIOficio(toGeminiMessages("Somente JSON", "Solicitação de teste"), "test-only-not-a-credential", request);
    expect(request.mock.calls[0][0]).toBe("https://api.openai.com/v1/chat/completions");
    const body = JSON.parse(request.mock.calls[0][1].body);
    expect(body.model).toBe("gpt-4o");
    expect(body.messages).toEqual([{ role: "system", content: "Somente JSON" }, { role: "user", content: "Solicitação de teste" }]);
    expect(result.text).toBe('{"oficio":"ok"}');
  });

  it.each([402, 403, 429])("preserva o tratamento de erro %s", async status => {
    const request = vi.fn().mockResolvedValue(new Response("{}", { status }));
    await expect(callOpenAIOficio(toGeminiMessages(null, "Teste"), "test-only-not-a-credential", request)).rejects.toMatchObject({ status });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("identifica saldo insuficiente da própria OpenAI", async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: "insufficient_quota" } }), { status: 429 }));
    await expect(callOpenAIOficio(toGeminiMessages(null, "Teste"), "test-only-not-a-credential", request)).rejects.toMatchObject({ status: 402 });
  });

  it("não tenta outro provedor quando falta a chave", async () => {
    const request = vi.fn();
    await expect(callOpenAIOficio(toGeminiMessages(null, "Teste"), undefined, request)).rejects.toMatchObject({ status: 503 });
    expect(request).not.toHaveBeenCalled();
  });
});