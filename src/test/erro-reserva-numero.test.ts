import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { mensagemErroReservaNumero } from "@/lib/erroReservaNumero";

describe("mensagemErroReservaNumero", () => {
  it("preserva o motivo da função em vez do erro genérico do SDK", async () => {
    const context = new Response(JSON.stringify({ error: "Reserva indisponível. Tente novamente." }), { status: 409 });
    expect(await mensagemErroReservaNumero({ context, message: "Edge Function returned a non-2xx status code" }))
      .toBe("Reserva indisponível. Tente novamente.");
    expect(context.bodyUsed).toBe(false);
  });
  it("orienta entrar novamente quando a sessão expirou", async () => {
    expect(await mensagemErroReservaNumero({ context: new Response('{}', { status: 401 }) }))
      .toBe("Sua sessão expirou. Entre novamente no Solar e tente reservar o número.");
  });
  it("não divulga detalhes internos do banco", async () => {
    expect(await mensagemErroReservaNumero(null, { error: "Não foi possível reservar número", details: "SQL constraint private_table" }))
      .toBe("Não foi possível reservar o número agora. Tente novamente; se continuar, informe o administrador.");
  });
  it("trata resposta inválida e falha de conexão", async () => {
    expect(await mensagemErroReservaNumero({ context: new Response('html', { status: 503 }), message: "non-2xx" }))
      .toBe("Servidor temporariamente indisponível. Aguarde alguns segundos e tente de novo.");
    expect(await mensagemErroReservaNumero({ message: "Failed to fetch" })).toContain("Conexão instável");
  });
  it("informa quando o retorno não contém um número", async () => {
    expect(await mensagemErroReservaNumero(null, {})).toBe("O Solar não retornou um número. Tente novamente.");
  });
});