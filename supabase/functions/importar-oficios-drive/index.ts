// Importa ofícios antigos de uma pasta do Drive (subpastas impressos/protocolados/respondidos).
// Somente admin. Usa a conta Google conectada do próprio admin (user_drive_tokens).
// modo "analisar": só conta, não grava. modo "importar": grava até `max` ofícios por chamada.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { lerOficio, numeroDoNomeArquivo, statusDaPasta } from "../_shared/oficioPdfParser.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function tokenDoUsuario(admin: any, userId: string): Promise<string | null> {
  const { data: t } = await admin.from("user_drive_tokens").select("*").eq("user_id", userId).single();
  if (!t) return null;
  if (new Date(t.token_expiry).getTime() - Date.now() > 5 * 60 * 1000) return t.access_token;
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID") ?? "",
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
      refresh_token: t.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!resp.ok) return t.access_token;
  const r = await resp.json();
  await admin.from("user_drive_tokens").update({
    access_token: r.access_token,
    token_expiry: new Date(Date.now() + r.expires_in * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);
  return r.access_token;
}

interface ArquivoDrive { id: string; name: string; createdTime: string; webViewLink: string; status: string }

async function listarPdfs(token: string, pastaId: string): Promise<ArquivoDrive[]> {
  const h = { Authorization: `Bearer ${token}` };
  const listar = async (q: string) => {
    const out: any[] = [];
    let pageToken = "";
    do {
      const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name,mimeType,createdTime,webViewLink)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true${pageToken ? `&pageToken=${pageToken}` : ""}`;
      const r = await fetch(url, { headers: h });
      if (!r.ok) throw new Error(`Drive ${r.status}: ${await r.text()}`);
      const j = await r.json();
      out.push(...(j.files ?? []));
      pageToken = j.nextPageToken ?? "";
    } while (pageToken);
    return out;
  };
  const subpastas = await listar(`'${pastaId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const arquivos: ArquivoDrive[] = [];
  for (const sp of subpastas) {
    const status = statusDaPasta(sp.name);
    if (!status) continue;
    const pdfs = await listar(`'${sp.id}' in parents and mimeType='application/pdf' and trashed=false`);
    for (const f of pdfs) arquivos.push({ id: f.id, name: f.name, createdTime: f.createdTime, webViewLink: f.webViewLink, status });
  }
  return arquivos;
}

async function textoDoPdf(token: string, id: string): Promise<string> {
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`download ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const { extractText, getDocumentProxy } = await import("https://esm.sh/unpdf@0.12.1");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n\n") : String(text);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Não autenticado" }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: u, error: uerr } = await sb.auth.getUser(authHeader.replace("Bearer ", ""));
    if (uerr || !u?.user) return json({ error: "Sessão inválida" }, 401);
    const userId = u.user.id;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: papel } = await admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    if (!papel) return json({ error: "Somente administradores" }, 403);

    const { folder_id, modo = "analisar", max = 10 } = await req.json();
    if (!folder_id || typeof folder_id !== "string") return json({ error: "folder_id obrigatório" }, 400);

    const token = await tokenDoUsuario(admin, userId);
    if (!token) return json({ error: "Conecte sua conta Google em Configurações antes de importar." }, 400);

    const arquivos = await listarPdfs(token, folder_id);

    // ofícios que já existem (por número e por link do PDF)
    const existentes = new Set<string>();
    const links = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from("oficios").select("numero,link_pdf_drive").is("deleted_at", null).range(from, from + 999);
      if (error) throw error;
      for (const o of data ?? []) {
        const n = (o.numero ?? "").match(/(\d{1,5})\s*\/\s*(20\d{2})/);
        if (n) existentes.add(`${Number(n[1])}/${n[2]}`);
        if (o.link_pdf_drive) links.add(o.link_pdf_drive);
      }
      if (!data || data.length < 1000) break;
    }

    const jaExiste = (f: ArquivoDrive) => {
      if (links.has(f.webViewLink)) return true;
      const nn = numeroDoNomeArquivo(f.name);
      return nn ? existentes.has(`${nn.n}/${nn.ano}`) : false;
    };
    const pendentes = arquivos.filter((f) => !jaExiste(f));
    const resumo = {
      total_pdfs: arquivos.length,
      ja_existentes: arquivos.length - pendentes.length,
      pendentes: pendentes.length,
    };
    if (modo === "analisar") return json({ ...resumo, modo });

    const lote = pendentes.slice(0, Math.min(Number(max) || 10, 15));
    const importados: string[] = [];
    const pulados: { arquivo: string; motivo: string }[] = [];
    for (const f of lote) {
      try {
        const texto = await textoDoPdf(token, f.id);
        const lido = lerOficio(texto, f.name);
        if (!lido) { pulados.push({ arquivo: f.name, motivo: "sem número no texto nem no nome" }); continue; }
        if (existentes.has(`${lido.n}/${lido.ano}`)) { pulados.push({ arquivo: f.name, motivo: `número ${lido.n}/${lido.ano} já existe` }); continue; }
        const { error } = await admin.from("oficios").insert({
          numero: lido.numero,
          ano: lido.ano,
          assunto: lido.assunto,
          destinatario: lido.destinatario,
          conteudo: texto.slice(0, 60000),
          status: f.status,
          author_id: userId,
          operador_nome: "Importado do Drive",
          origem: "importado_drive",
          link_pdf_drive: f.webViewLink,
          data_geracao: lido.data,
          created_at: f.createdTime,
        });
        if (error) { pulados.push({ arquivo: f.name, motivo: error.message }); continue; }
        existentes.add(`${lido.n}/${lido.ano}`);
        importados.push(lido.numero);
      } catch (e) {
        pulados.push({ arquivo: f.name, motivo: e instanceof Error ? e.message : String(e) });
      }
    }
    return json({ ...resumo, modo, importados: importados.length, pulados, restantes: Math.max(0, pendentes.length - lote.length) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
