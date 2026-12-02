import { describe, expect, it } from "vitest";
import {
  buildExistingFileQuery,
  escapeDriveQueryValue,
  isSameDriveFileContent,
  withUploadLock,
} from "../../supabase/functions/_shared/driveDedupe";

describe("Prevenção de arquivos duplicados no Google Drive", () => {
  it("escapa aspas simples e barras no nome do arquivo para consulta na API do Drive", () => {
    expect(escapeDriveQueryValue("2472-2026 D'Ávila\\teste.pdf")).toBe("2472-2026 D\\'Ávila\\\\teste.pdf");
  });

  it("monta consulta na pasta do gabinete ou na raiz sem incluir arquivos da lixeira", () => {
    expect(buildExistingFileQuery("2472-2026 R33739.pdf", "1cdmdMwU9VV5aMosW9z03AUDXqidr-LvD")).toBe(
      "name = '2472-2026 R33739.pdf' and '1cdmdMwU9VV5aMosW9z03AUDXqidr-LvD' in parents and trashed = false",
    );
    expect(buildExistingFileQuery("2472-2026 R33739.pdf", null)).toBe(
      "name = '2472-2026 R33739.pdf' and 'root' in parents and trashed = false",
    );
  });

  it("reconhece arquivo idêntico por tamanho e SHA-256 para evitar novo envio", () => {
    expect(
      isSameDriveFileContent(
        { id: "file-1", size: "12345", sha256Checksum: "ABCDEF1234" },
        12345,
        "abcdef1234",
      ),
    ).toBe(true);
    expect(
      isSameDriveFileContent(
        { id: "file-1", size: "12345", sha256Checksum: "0000000000" },
        12345,
        "abcdef1234",
      ),
    ).toBe(false);
    expect(
      isSameDriveFileContent(
        { id: "file-1", size: "99999", sha256Checksum: "abcdef1234" },
        12345,
        "abcdef1234",
      ),
    ).toBe(false);
  });

  it("serializa envios simultâneos do mesmo arquivo para não gerar dois uploads paralelos", async () => {
    const events: string[] = [];
    const first = withUploadLock("gabinete::2472-2026 R33739.pdf", async () => {
      events.push("start-1");
      await new Promise((r) => setTimeout(r, 30));
      events.push("end-1");
      return "id-1";
    });
    const second = withUploadLock("gabinete::2472-2026 R33739.pdf", async () => {
      events.push("start-2");
      events.push("end-2");
      return "id-2";
    });
    const results = await Promise.all([first, second]);
    expect(results).toEqual(["id-1", "id-2"]);
    expect(events).toEqual(["start-1", "end-1", "start-2", "end-2"]);
  });
});