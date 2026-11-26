import { describe, expect, it } from "vitest";
import { sha256Hex, validarIntegridadeDrive } from "../lib/exportIntegrity";

describe("integridade do arquivo enviado ao Drive", () => {
  it("aceita somente o mesmo hash e tamanho verificados no arquivo remoto", () => {
    const sha256 = "a".repeat(64);
    expect(validarIntegridadeDrive({ success: true, driveFileId: "id", driveLink: "https://drive", integrity: { verified: true, sha256, size: 123 } }, { sha256, size: 123 })).toEqual({ verified: true, sha256, size: 123 });
  });

  it("rejeita sucesso da API sem conferência remota", () => {
    expect(() => validarIntegridadeDrive({ success: true, driveFileId: "id", driveLink: "https://drive" }, { sha256: "a", size: 123 })).toThrow("integridade");
  });

  it("rejeita conteúdo remoto divergente", () => {
    expect(() => validarIntegridadeDrive({ success: true, driveFileId: "id", driveLink: "https://drive", integrity: { verified: true, sha256: "b", size: 123 } }, { sha256: "a", size: 123 })).toThrow("integridade");
  });

  it("calcula hash SHA-256 real", async () => {
    expect(await sha256Hex(new TextEncoder().encode("Solar"))).toBe("31ce6e79178093b714406b55954c625a9fd47b70c7a6802d5fb5e744422e475c");
  });
});
