import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildExistingFileQuery,
  isSameDriveFileContent,
  withUploadLock,
  type ExistingDriveFile,
} from "../_shared/driveDedupe.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ── Refresh a Google OAuth token (with retry) ──────────────────────
async function refreshGoogleToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) throw new Error("GOOGLE_CLIENT_ID ou GOOGLE_CLIENT_SECRET não configurados.");

  const MAX_RETRIES = 3;
  let lastError = "";

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const resp = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });

      if (resp.ok) {
        return resp.json();
      }

      const errText = await resp.text();
      lastError = `${resp.status} ${errText}`;

      // Only throw immediately for permanent errors (invalid_grant = truly revoked)
      if (resp.status === 400 && /invalid_grant/i.test(errText)) {
        throw new Error(`Google OAuth refresh error: ${lastError}`);
      }

      // For transient errors (5xx, network), retry
      if (attempt < MAX_RETRIES) {
        console.warn(`Token refresh attempt ${attempt} failed (${resp.status}), retrying in ${attempt}s...`);
        await new Promise(r => setTimeout(r, attempt * 1000));
        continue;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/invalid_grant/i.test(msg)) throw e;
      lastError = msg;
      if (attempt < MAX_RETRIES) {
        console.warn(`Token refresh attempt ${attempt} error: ${msg}, retrying...`);
        await new Promise(r => setTimeout(r, attempt * 1000));
        continue;
      }
    }
  }

  throw new Error(`Google OAuth refresh error after ${MAX_RETRIES} attempts: ${lastError}`);
}

// ── Get access token for a specific user ────────────────────────────
async function getUserAccessToken(
  supabaseAdmin: any,
  userId: string
): Promise<{ accessToken: string; googleEmail: string } | null> {
  const { data: tokenData } = await supabaseAdmin
    .from("user_drive_tokens")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (!tokenData) return null;

  let accessToken = tokenData.access_token;
  const tokenExpiry = new Date(tokenData.token_expiry);

  // Refresh if expired (with 5 min buffer)
  if (tokenExpiry.getTime() - Date.now() < 5 * 60 * 1000) {
    console.log("Token expired, refreshing...");

    try {
      const refreshed = await refreshGoogleToken(tokenData.refresh_token);
      accessToken = refreshed.access_token;
      const newExpiry = new Date(Date.now() + refreshed.expires_in * 1000).toISOString();

      await supabaseAdmin
        .from("user_drive_tokens")
        .update({ access_token: accessToken, token_expiry: newExpiry, updated_at: new Date().toISOString() })
        .eq("user_id", userId);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);

      // Only remove tokens if TRULY revoked (invalid_grant confirmed)
      if (/invalid_grant/i.test(message)) {
        // Double-check: try one more time after a short delay to rule out transient Google errors
        await new Promise(r => setTimeout(r, 2000));
        try {
          const retryRefresh = await refreshGoogleToken(tokenData.refresh_token);
          accessToken = retryRefresh.access_token;
          const newExpiry = new Date(Date.now() + retryRefresh.expires_in * 1000).toISOString();
          await supabaseAdmin
            .from("user_drive_tokens")
            .update({ access_token: accessToken, token_expiry: newExpiry, updated_at: new Date().toISOString() })
            .eq("user_id", userId);
          console.log(`Token refresh succeeded on retry for user_id=${userId}`);
          return { accessToken, googleEmail: tokenData.google_email };
        } catch (retryErr) {
          console.warn(`Google token definitivamente inválido para user_id=${userId}. Removendo tokens.`);
          await supabaseAdmin.from("user_drive_tokens").delete().eq("user_id", userId);
          return null;
        }
      }

      // For non-permanent errors, don't delete tokens — just use existing access_token
      console.warn(`Token refresh failed (transient) for user_id=${userId}: ${message}. Using existing token.`);
      return { accessToken: tokenData.access_token, googleEmail: tokenData.google_email };
    }
  }

  return {
    accessToken,
    googleEmail: tokenData.google_email,
  };
}

// ── Google Drive Upload ─────────────────────────────────────────────
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyDriveFile(
  accessToken: string,
  fileId: string,
  expectedSize: number,
  expectedSha256: string,
  expectedMimeType: string,
): Promise<{ verified: boolean; sha256: string; size: number; mimeType: string }> {
  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,sha256Checksum,webViewLink&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Falha ao conferir arquivo salvo no Drive (${resp.status}): ${errText}`);
  }
  const remote = await resp.json();
  const remoteSize = Number(remote.size);
  const remoteSha = typeof remote.sha256Checksum === "string" ? remote.sha256Checksum.toLowerCase() : "";
  const remoteMime = String(remote.mimeType || "");

  if (!Number.isFinite(remoteSize) || remoteSize !== expectedSize) {
    throw new Error(`Tamanho divergente no Drive (esperado ${expectedSize} bytes, recebido ${remote.size ?? "indefinido"}).`);
  }
  if (remoteSha && remoteSha !== expectedSha256) {
    throw new Error("Checksum SHA-256 divergente após envio ao Drive.");
  }
  if (expectedMimeType && remoteMime && remoteMime !== expectedMimeType) {
    throw new Error(`Tipo do arquivo alterado no Drive (esperado ${expectedMimeType}, recebido ${remoteMime}).`);
  }

  return {
    verified: true,
    sha256: remoteSha || expectedSha256,
    size: remoteSize,
    mimeType: remoteMime || expectedMimeType,
  };
}

async function findExistingFileInFolder(
  accessToken: string,
  fileName: string,
  folderId: string | null,
): Promise<ExistingDriveFile | null> {
  try {
    const q = buildExistingFileQuery(fileName, folderId);
    const url = new URL("https://www.googleapis.com/drive/v3/files");
    url.searchParams.set("q", q);
    url.searchParams.set("fields", "files(id,name,webViewLink,size,sha256Checksum,mimeType,modifiedTime)");
    url.searchParams.set("orderBy", "modifiedTime desc");
    url.searchParams.set("pageSize", "1");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");

    const resp = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) {
      console.warn(`Busca de arquivo existente no Drive falhou (${resp.status}) — seguindo com upload normal.`);
      return null;
    }
    const data = await resp.json();
    const files = Array.isArray(data?.files) ? data.files : [];
    return files[0] ?? null;
  } catch (e) {
    console.warn(`Erro ao consultar duplicidade no Drive: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  fileBytes: Uint8Array,
  mimeType: string,
): { body: Uint8Array; boundary: string } {
  const boundary = "===BOUNDARY===";
  const metadataPart = JSON.stringify(metadata);
  const encoder = new TextEncoder();
  const parts = [
    encoder.encode(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
    ),
    fileBytes,
    encoder.encode(`\r\n--${boundary}--`),
  ];

  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  return { body, boundary };
}

async function updateDriveFile(
  accessToken: string,
  existingFileId: string,
  fileBytes: Uint8Array,
  fileName: string,
  mimeType: string,
  description?: string,
  operadorNome?: string,
  operadorEmail?: string,
): Promise<{ id: string; webViewLink: string }> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    description: description || "",
  };
  if (operadorNome || operadorEmail) {
    metadata.properties = {
      ...(operadorNome ? { operador_nome: operadorNome } : {}),
      ...(operadorEmail ? { operador_email: operadorEmail } : {}),
    };
  }

  const { body, boundary } = buildMultipartBody(metadata, fileBytes, mimeType);
  const resp = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,webViewLink,size,sha256Checksum,mimeType&supportsAllDrives=true`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: new Uint8Array(body).buffer,
    }
  );

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Drive update error: ${resp.status} ${errText}`);
  }

  return resp.json();
}

async function uploadToDrive(
  accessToken: string,
  fileBytes: Uint8Array,
  fileName: string,
  mimeType: string,
  folderId: string | null,
  description?: string,
  operadorNome?: string,
  operadorEmail?: string,
): Promise<{ id: string; webViewLink: string }> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    description: description || "",
    ...(folderId ? { parents: [folderId] } : {}),
  };

  if (operadorNome || operadorEmail) {
    metadata.properties = {
      ...(operadorNome ? { operador_nome: operadorNome } : {}),
      ...(operadorEmail ? { operador_email: operadorEmail } : {}),
    };
  }

  const { body, boundary } = buildMultipartBody(metadata, fileBytes, mimeType);

  const resp = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,size,sha256Checksum,mimeType&supportsAllDrives=true",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: new Uint8Array(body).buffer,
    }
  );

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Drive upload error: ${resp.status} ${errText}`);
  }

  return resp.json();
}

// ── Main Handler ────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 1. Extract user_id EXCLUSIVELY from JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jwt = authHeader.replace("Bearer ", "");
    const _sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsErr } = await _sb.auth.getUser(jwt);
    if (claimsErr || !claimsData?.user) {
      return new Response(JSON.stringify({ error: "Token inválido. Faça login novamente." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.user.id;
    const userEmail = claimsData.user.email;
    console.log(`Upload solicitado por: ${userEmail} (${userId})`);

    // 2. Get user's PERSONAL Drive token — NO service account fallback
    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const userToken = await getUserAccessToken(supabaseAdmin, userId);

    if (!userToken) {
      console.log(`Usuário ${userEmail} (${userId}) não tem Drive conectado.`);
      return new Response(
        JSON.stringify({
          error: "Conecte seu Google Drive em Configurações antes de enviar.",
          needsAuth: true,
          userEmail: userEmail,
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Usando conta Google de ${userToken.googleEmail} para usuário ${userEmail} (${userId})`);

    // Use user's configured folder, fallback to gabinete folder, then Drive root
    const PASTA_GABINETE = "1cdmdMwU9VV5aMosW9z03AUDXqidr-LvD";

    // Check if user has a personal folder configured
    const { data: tokenRow } = await supabaseAdmin
      .from("user_drive_tokens")
      .select("drive_folder_id")
      .eq("user_id", userId)
      .single();

    const targetFolder = tokenRow?.drive_folder_id || null;

    // 3. Parse request body
    const contentType = req.headers.get("content-type") || "";
    let fileBytes: Uint8Array;
    let fileName = "oficio.pdf";
    let mimeType = "application/pdf";
    let metadata: Record<string, string> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return new Response(JSON.stringify({ error: "Nenhum arquivo enviado" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      fileName = file.name || "oficio.pdf";
      mimeType = file.type || "application/pdf";
      fileBytes = new Uint8Array(await file.arrayBuffer());
      const metaStr = formData.get("metadata") as string | null;
      if (metaStr) {
        try { metadata = JSON.parse(metaStr); } catch { /* ignore */ }
      }
    } else {
      const body = await req.json();
      const base64Data = body.file;
      fileName = body.fileName || "oficio.pdf";
      mimeType = body.mimeType || "application/pdf";
      metadata = body.metadata || {};
      fileBytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
    }

    const operadorNome = metadata.operadorNome || "";
    const operadorEmail = metadata.operadorEmail || userEmail || "";
    const description = `Criado por: ${operadorNome || userEmail}${operadorEmail ? ` (${operadorEmail})` : ""}`;
    const localSha256 = await sha256Hex(fileBytes);

    // 4. Upload with the CORRECT user's token — try target folder, fallback to gabinete, then root
    let driveResult: { id: string; webViewLink: string };
    let uploadMode = "pasta_usuario";
    let reusedExisting = false;
    let updatedExisting = false;

    const foldersToTry = [
      ...(targetFolder ? [{ id: targetFolder, label: "pasta_usuario" }] : []),
      { id: PASTA_GABINETE, label: "gabinete" },
      { id: null, label: "raiz" },
    ];

    let lastError: string = "";
    for (const folder of foldersToTry) {
      try {
        const lockKey = `${folder.id || "root"}::${fileName}`;
        const result = await withUploadLock(lockKey, async () => {
          console.log(`Tentando upload de ${fileName} para ${folder.label} (${folder.id || "raiz"}) com ${userToken.googleEmail}`);
          const existing = await findExistingFileInFolder(userToken.accessToken, fileName, folder.id);
          if (existing && isSameDriveFileContent(existing, fileBytes.byteLength, localSha256)) {
            console.log(`Arquivo idêntico já existe no Drive (${existing.id}) — evitando duplicação.`);
            return {
              drive: {
                id: existing.id,
                webViewLink: existing.webViewLink || `https://drive.google.com/file/d/${existing.id}/view`,
              },
              reused: true,
              updated: false,
            };
          }
          if (existing?.id) {
            try {
              console.log(`Substituindo arquivo existente ${fileName} (${existing.id}) no Drive para evitar duplicação.`);
              const updated = await updateDriveFile(
                userToken.accessToken,
                existing.id,
                fileBytes,
                fileName,
                mimeType,
                description,
                operadorNome,
                operadorEmail,
              );
              return { drive: updated, reused: false, updated: true };
            } catch (patchErr) {
              console.warn(`Falha ao atualizar arquivo existente (${existing.id}), criando novo: ${patchErr instanceof Error ? patchErr.message : String(patchErr)}`);
            }
          }
          const created = await uploadToDrive(
            userToken.accessToken,
            fileBytes,
            fileName,
            mimeType,
            folder.id,
            description,
            operadorNome,
            operadorEmail,
          );
          return { drive: created, reused: false, updated: false };
        });
        driveResult = result.drive;
        reusedExisting = result.reused;
        updatedExisting = result.updated;
        uploadMode = folder.label;
        lastError = "";
        break;
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
        console.warn(`Falha no upload para ${folder.label}: ${lastError}`);
      }
    }

    if (lastError) {
      // Detect scope/permission errors and return friendly message
      if (/SCOPE_INSUFFICIENT|insufficientPermissions|insufficient authentication scopes/i.test(lastError)) {
        await supabaseAdmin.from("user_drive_tokens").delete().eq("user_id", userId);
        return new Response(
          JSON.stringify({
            error: "Permissões insuficientes. A conexão antiga foi removida; conecte novamente seu Google Drive em Configurações para liberar o envio.",
            needsReauth: true,
            googleEmail: userToken.googleEmail,
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`Todas as tentativas de upload falharam. Último erro: ${lastError}`);
    }
    console.log(`Uploaded! File ID: ${driveResult!.id}, modo: ${uploadMode}`);
    const integrity = await verifyDriveFile(
      userToken.accessToken,
      driveResult!.id,
      fileBytes.byteLength,
      localSha256,
      mimeType,
    );

    return new Response(
      JSON.stringify({
        success: true,
        driveFileId: driveResult!.id,
        driveLink: driveResult!.webViewLink,
        uploadMode,
        googleEmail: userToken.googleEmail,
        integrity,
        reusedExisting,
        updatedExisting,
        message: uploadMode === "raiz"
          ? `Arquivo salvo no Google Drive (raiz) com a conta de ${userToken.googleEmail}!`
          : `Arquivo salvo na pasta do ${uploadMode} com a conta de ${userToken.googleEmail}!`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("upload-to-drive error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
