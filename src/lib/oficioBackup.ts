import { supabase } from "@/integrations/supabase/client";
import { reportError } from "@/lib/observability";

export type BackupResult = "saved" | "recent";

const MENSAGENS_BACKUP_CONHECIDAS = [
  "Sua sessão expirou. Entre novamente no Solar para criar a cópia de segurança.",
  "Seu usuário ainda não está aprovado para criar cópias de segurança.",
  "Ofício não encontrado para criar a cópia de segurança.",
  "Você só pode criar cópias de segurança dos seus próprios ofícios.",
];

export function mensagemErroBackup(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message || "")
      : String(error || "");
  const conhecida = MENSAGENS_BACKUP_CONHECIDAS.find((item) => message.includes(item));
  if (conhecida) return conhecida;
  if (/failed to fetch|networkerror|conexão instável/i.test(message)) {
    return "Conexão instável. A cópia de segurança não foi criada e nenhuma alteração foi salva. Tente novamente.";
  }
  return "Não foi possível criar a cópia de segurança. Nenhuma alteração foi salva. Tente novamente.";
}

/**
 * Saves a snapshot of the current oficio state before making changes.
 * The database reads the real row and checks the caller's permission, so
 * operators can back up their own documents without reading backup history.
 */
export async function saveBackupBeforeEdit(oficioId: string): Promise<BackupResult> {
  try {
    const { data, error } = await supabase.rpc("registrar_backup_oficio", {
      p_oficio_id: oficioId,
    });
    if (error) throw error;
    const status = (data as { status?: string } | null)?.status;
    return status === "recent" ? "recent" : "saved";
  } catch (error) {
    reportError(error, { contexto: "backup_oficio", oficioId });
    throw new Error(mensagemErroBackup(error));
  }
}

export interface BackupVersion {
  id: string;
  oficio_id: string;
  dados: Record<string, any>;
  backup_em: string | null;
}

/**
 * Fetch all backup versions for a given oficio.
 */
export async function fetchBackupVersions(oficioId: string): Promise<BackupVersion[]> {
  const { data, error } = await supabase
    .from("oficios_backup")
    .select("*")
    .eq("oficio_id", oficioId)
    .order("backup_em", { ascending: false })
    .limit(50);

  if (error || !data) return [];
  return data as BackupVersion[];
}

/**
 * Restore an oficio to a backup version.
 */
export async function restoreFromBackup(backup: BackupVersion): Promise<{ error?: string }> {
  // First save current state as a backup before restoring
  await saveBackupBeforeEdit(backup.oficio_id);

  const { id, created_at, author_id, deleted_at, deleted_by, deleted_by_name, ...fieldsToRestore } = backup.dados;

  const { error } = await supabase
    .from("oficios")
    .update(fieldsToRestore as any)
    .eq("id", backup.oficio_id);

  if (error) return { error: error.message };
  return {};
}
