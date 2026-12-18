import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const callerClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) throw new Error("Não autenticado");

    const { data: isAdmin } = await callerClient.rpc("is_admin", { _user_id: caller.id });
    if (!isAdmin) throw new Error("Apenas administradores podem remover usuários");

    const { userId } = await req.json();
    if (!userId) throw new Error("userId é obrigatório");
    if (userId === caller.id) throw new Error("Você não pode remover a si mesmo");

    const adminClient = createClient(supabaseUrl, serviceKey);

    // Quem sai do Solar não é apagado: apagar a conta apagava junto todos os
    // ofícios da pessoa. Agora a conta fica desativada (sem acesso) e os
    // ofícios continuam na lista, com o autor marcado como "Usuário inativo".
    const { error: profileError } = await adminClient
      .from("profiles")
      .update({ active: false })
      .eq("id", userId);
    if (profileError) throw profileError;

    const { error } = await adminClient.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
    if (error) throw error;

    return new Response(JSON.stringify({ success: true, deactivated: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erro interno" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
