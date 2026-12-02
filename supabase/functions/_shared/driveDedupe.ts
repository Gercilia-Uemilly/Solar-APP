export interface ExistingDriveFile {
  id: string;
  name?: string;
  webViewLink?: string;
  size?: string | number;
  sha256Checksum?: string;
  mimeType?: string;
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function buildExistingFileQuery(fileName: string, folderId: string | null): string {
  const escapedName = escapeDriveQueryValue(fileName);
  const parentClause = folderId
    ? `'${escapeDriveQueryValue(folderId)}' in parents`
    : `'root' in parents`;
  return `name = '${escapedName}' and ${parentClause} and trashed = false`;
}

export function isSameDriveFileContent(
  existing: ExistingDriveFile | null | undefined,
  expectedSize: number,
  expectedSha256: string,
): boolean {
  if (!existing?.id) return false;
  const existingSize = Number(existing.size);
  const existingSha = typeof existing.sha256Checksum === "string"
    ? existing.sha256Checksum.toLowerCase()
    : "";
  if (!Number.isFinite(existingSize) || existingSize !== expectedSize) return false;
  if (!existingSha || !expectedSha256) return false;
  return existingSha === expectedSha256.toLowerCase();
}

const inFlightLocks = new Map<string, Promise<unknown>>();

export async function withUploadLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = inFlightLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  inFlightLocks.set(key, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (inFlightLocks.get(key) === chained) {
      inFlightLocks.delete(key);
    }
  }
}