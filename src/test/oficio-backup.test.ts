import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, reportError } = vi.hoisted(() => ({ rpc: vi.fn(), reportError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/lib/observability", () => ({ reportError }));

import { mensagemErroBackup, saveBackupBeforeEdit } from "@/lib/oficioBackup";

describe("cópia de segurança antes da edição", () => {
  beforeEach(() => {
    rpc.mockReset();
    reportError.mockReset();
  });

  it("grava a cópia pela função segura do banco", async () => {
    rpc.mockResolvedValue({ data: { status: "saved" }, error: null });
    await expect(saveBackupBeforeEdit("oficio-1")).resolves.toBe("saved");
    expect(rpc).toHaveBeenCalledWith("registrar_backup_oficio", { p_oficio_id: "oficio-1" });
  });

  it("reconhece a deduplicação de cinco minutos sem tratar como falha", async () => {
    rpc.mockResolvedValue({ data: { status: "recent" }, error: null });
    await expect(saveBackupBeforeEdit("oficio-1")).resolves.toBe("recent");
  });

  it("avisa a operadora e registra a falha em vez de ignorá-la", async () => {
    const erro = { message: "Você só pode criar cópias de segurança dos seus próprios ofícios." };
    rpc.mockResolvedValue({ data: null, error: erro });
    await expect(saveBackupBeforeEdit("oficio-2")).rejects.toThrow(erro.message);
    expect(reportError).toHaveBeenCalledWith(erro, { contexto: "backup_oficio", oficioId: "oficio-2" });
  });

  it("não expõe detalhes internos quando o banco falha", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "permission denied for table private_backup" } });
    await expect(saveBackupBeforeEdit("oficio-3")).rejects.toThrow(
      "Não foi possível criar a cópia de segurança. Nenhuma alteração foi salva. Tente novamente.",
    );
  });

  it("orienta a pessoa quando a sessão expirou", () => {
    expect(mensagemErroBackup(new Error("Sua sessão expirou. Entre novamente no Solar para criar a cópia de segurança.")))
      .toBe("Sua sessão expirou. Entre novamente no Solar para criar a cópia de segurança.");
  });
});
