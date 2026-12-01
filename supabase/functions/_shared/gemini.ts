// Shared AI helper — uses Lovable AI Gateway SDK (@lovable.dev/ai-gateway)
// Keeps the same interface so all edge functions work without changes.

import type {} from "./ai-gateway/models.d.ts";
import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamChatCompletion,
} from "npm:@lovable.dev/ai-gateway";

export interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

export interface GeminiMessage {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiRequest {
  model?: string;
  systemInstruction?: string;
  messages: GeminiMessage[];
  tools?: any[];
  toolConfig?: any;
}

interface GeminiResponse {
  text: string;
  toolCalls?: any[];
  raw: any;
}

type SupportedChatModel =
  | "openai/gpt-5.5"
  | "openai/gpt-5.4"
  | "openai/gpt-5.4-mini"
  | "openai/gpt-6-astra";

function mapModel(m?: string): SupportedChatModel {
  if (!m) return "openai/gpt-5.5";
  const modelMap: Record<string, SupportedChatModel> = {
    "gemini-2.5-flash": "openai/gpt-5.4-mini",
    "gemini-2.5-flash-lite": "openai/gpt-5.4-mini",
    "gemini-2.5-pro": "openai/gpt-5.5",
    "gpt-4o": "openai/gpt-5.5",
    "gpt-4o-mini": "openai/gpt-5.4-mini",
    "openai/gpt-5": "openai/gpt-5.5",
    "gpt-5": "openai/gpt-5.5",
    "openai/gpt-5-mini": "openai/gpt-5.4-mini",
    "gpt-5-mini": "openai/gpt-5.4-mini",
    "openai/gpt-5-nano": "openai/gpt-5.4-mini",
    "openai/gpt-5.5": "openai/gpt-5.5",
    "gpt-5.5": "openai/gpt-5.5",
    "openai/gpt-5.4": "openai/gpt-5.4",
    "gpt-5.4": "openai/gpt-5.4",
    "openai/gpt-5.4-mini": "openai/gpt-5.4-mini",
    "gpt-5.4-mini": "openai/gpt-5.4-mini",
    "openai/gpt-6-astra": "openai/gpt-6-astra",
    "gpt-6-astra": "openai/gpt-6-astra",
    "google/gemini-2.5-flash": "openai/gpt-5.4-mini",
    "google/gemini-2.5-flash-lite": "openai/gpt-5.4-mini",
    "google/gemini-2.5-pro": "openai/gpt-5.5",
    "google/gemini-3-flash-preview": "openai/gpt-5.4-mini",
  };
  return modelMap[m] || "openai/gpt-5.4-mini";
}

// Convert GeminiPart[] to OpenAI content array
function partsToContent(parts: GeminiPart[]): any {
  if (parts.length === 1 && parts[0].text && !parts[0].inlineData) {
    return parts[0].text;
  }
  return parts.map((p) => {
    if (p.inlineData) {
      return {
        type: "image_url" as const,
        image_url: {
          url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
        },
      };
    }
    return { type: "text" as const, text: p.text || "" };
  });
}

// Convert Gemini-style tools to OpenAI-style tools
function convertTools(tools?: any[]): any[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  const out: any[] = [];
  for (const t of tools) {
    if (t.functionDeclarations) {
      for (const fd of t.functionDeclarations) {
        out.push({
          type: "function",
          function: {
            name: fd.name,
            description: fd.description || "",
            parameters: fd.parameters || {},
          },
        });
      }
    } else {
      out.push(t);
    }
  }
  return out;
}

function convertToolConfig(toolConfig?: any): any {
  if (!toolConfig) return undefined;
  const fcc = toolConfig.functionCallingConfig;
  if (fcc?.mode === "ANY" && fcc.allowedFunctionNames?.length === 1) {
    return { type: "function", function: { name: fcc.allowedFunctionNames[0] } };
  }
  return undefined;
}

export async function callGemini(opts: GeminiRequest): Promise<GeminiResponse> {
  const messages: any[] = [];

  if (opts.systemInstruction) {
    messages.push({ role: "system", content: opts.systemInstruction });
  }

  for (const m of opts.messages) {
    messages.push({
      role: m.role === "model" ? "assistant" : "user",
      content: partsToContent(m.parts),
    });
  }

  const resolvedModel = mapModel(opts.model);
  const payload: any = {
    model: resolvedModel,
    messages,
    max_completion_tokens: 8192,
  };

  const convertedTools = convertTools(opts.tools);
  if (convertedTools) {
    payload.tools = convertedTools;
  }
  const toolChoice = convertToolConfig(opts.toolConfig);
  if (toolChoice) {
    payload.tool_choice = toolChoice;
  }

  try {
    const stream = await streamChatCompletion(payload);
    let text = "";
    const toolCallAcc = new Map<number, { name: string; arguments: string }>();
    let lastChunk: any = null;

    for await (const event of stream) {
      lastChunk = event;
      const delta = (event as any)?.choices?.[0]?.delta;
      if (!delta) continue;
      if (typeof delta.content === "string") {
        text += delta.content;
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === "number" ? tc.index : 0;
          const prev = toolCallAcc.get(idx) || { name: "", arguments: "" };
          if (tc.function?.name) prev.name += tc.function.name;
          if (tc.function?.arguments) prev.arguments += tc.function.arguments;
          toolCallAcc.set(idx, prev);
        }
      }
    }

    let toolCalls: any[] | undefined;
    if (toolCallAcc.size > 0) {
      toolCalls = [...toolCallAcc.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, tc]) => {
          let parsedArgs: any = tc.arguments;
          try {
            parsedArgs = tc.arguments ? JSON.parse(tc.arguments) : {};
          } catch {
            parsedArgs = {};
          }
          return {
            functionCall: {
              name: tc.name,
              args: parsedArgs,
            },
          };
        });
    }

    return { text, toolCalls, raw: lastChunk };
  } catch (err: any) {
    console.error("Lovable AI Gateway error:", err);
    if (err instanceof RateLimitError) {
      throw Object.assign(new Error("Limite de requisições excedido. Tente novamente."), { status: 429 });
    }
    if (err instanceof PaymentRequiredError) {
      throw Object.assign(new Error("Créditos de IA insuficientes. Verifique o saldo do espaço."), { status: 402 });
    }
    if (err instanceof GatewayError) {
      const status = err.httpStatus || 502;
      throw Object.assign(new Error(`Erro no serviço de IA (${err.code || status}). Tente novamente.`), { status });
    }
    throw err;
  }
}

// Helper to convert system+user to message format (unchanged interface)
export function toGeminiMessages(systemPrompt: string | null, userPrompt: string): { systemInstruction?: string; messages: GeminiMessage[] } {
  return {
    systemInstruction: systemPrompt || undefined,
    messages: [{ role: "user", parts: [{ text: userPrompt }] }],
  };
}

// Helper for multimodal requests (unchanged interface)
export function toGeminiMultimodal(parts: GeminiPart[], systemPrompt?: string): { systemInstruction?: string; messages: GeminiMessage[] } {
  return {
    systemInstruction: systemPrompt,
    messages: [{ role: "user", parts }],
  };
}
