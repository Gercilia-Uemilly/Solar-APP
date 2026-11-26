export interface DriveIntegrity {
  verified: boolean;
  sha256: string;
  size: number;
}

export async function sha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Blob(blob: Blob): Promise<string> {
  return sha256Hex(await blob.arrayBuffer());
}

export function validarIntegridadeDrive(resultado: any, esperado: { sha256: string; size: number }): DriveIntegrity {
  const integridade = resultado?.integrity;
  if (!resultado?.success || !resultado?.driveFileId || !resultado?.driveLink) {
    throw new Error("O Drive não confirmou o arquivo com identificação e link.");
  }
  if (!integridade?.verified || integridade.sha256 !== esperado.sha256 || integridade.size !== esperado.size) {
    throw new Error("O arquivo no Drive não passou na conferência de integridade. Não altere o status; envie novamente.");
  }
  return integridade as DriveIntegrity;
}
