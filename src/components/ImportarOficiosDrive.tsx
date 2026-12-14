import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";

type Resumo = { total_pdfs: number; ja_existentes: number; pendentes: number; importados?: number; restantes?: number; pulados?: { arquivo: string; motivo: string }[] };

export function pastaIdDoLink(valor: string): string {
  const m = valor.match(/folders\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : valor.trim();
}

export default function ImportarOficiosDrive() {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [pulados, setPulados] = useState<{ arquivo: string; motivo: string }[]>([]);
  const [importados, setImportados] = useState(0);
  const [erro, setErro] = useState("");

  const chamar = async (modo: "analisar" | "importar") => {
    const { data, error } = await supabase.functions.invoke("importar-oficios-drive", {
      body: { folder_id: pastaIdDoLink(link), modo, max: 10 },
    });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data as Resumo;
  };

  const analisar = async () => {
    setBusy(true); setErro(""); setPulados([]); setImportados(0);
    try { setResumo(await chamar("analisar")); } catch (e) { setErro((e as Error).message); }
    setBusy(false);
  };

  const importar = async () => {
    setBusy(true); setErro("");
    try {
      let total = 0;
      const todosPulados: { arquivo: string; motivo: string }[] = [];
      for (let i = 0; i < 400; i++) {
        const r = await chamar("importar");
        total += r.importados ?? 0;
        todosPulados.push(...(r.pulados ?? []));
        setImportados(total); setPulados([...todosPulados]); setResumo(r);
        if (!r.restantes || (r.importados ?? 0) === 0) break;
      }
    } catch (e) { setErro((e as Error).message); }
    setBusy(false);
  };

  return (
    <div className="bg-card rounded-xl border border-border p-6 space-y-3">
      <h3 className="text-sm font-medium text-foreground">📥 Importar ofícios antigos do Drive (admin)</h3>
      <p className="text-xs text-muted-foreground">
        Cole o link da pasta "Ofícios (novo formato)". Entram os PDFs das subpastas impressos, protocolados e respondidos. Números que já existem no Solar são pulados. Use sua conta Google conectada acima.
      </p>
      <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/drive/folders/..." className="bg-card border-border" />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={busy || !link} onClick={analisar}>
          {busy && <Loader2 size={14} className="mr-1 animate-spin" />} 1) Analisar (não grava)
        </Button>
        <Button size="sm" disabled={busy || !resumo || resumo.pendentes === 0} onClick={importar}>2) Importar</Button>
      </div>
      {resumo && (
        <p className="text-xs text-foreground">
          PDFs na pasta: {resumo.total_pdfs} · já no Solar: {resumo.ja_existentes} · a importar: {resumo.pendentes}
          {importados > 0 && ` · importados agora: ${importados}`}
        </p>
      )}
      {erro && <p className="text-xs text-destructive">{erro}</p>}
      {pulados.length > 0 && (
        <details className="text-xs">
          <summary>{pulados.length} pulados (ver lista)</summary>
          <ul className="list-disc pl-4">{pulados.map((p, i) => <li key={i}>{p.arquivo}: {p.motivo}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
