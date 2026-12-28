import { friendlyInvokeError } from "@/lib/invokeWithRetry";

/** Read the function response instead of displaying the SDK's generic non-2xx error. */
export async function mensagemErroReservaNumero(error: any, data?: any): Promise<string> {
  let resposta = data;
  const contexto = error?.context;
  if (contexto instanceof Response) {
    try {
      resposta = await contexto.clone().json();
    } catch {
      // A proxy may return HTML or no body; use the HTTP status below.
    }
    if (contexto.status === 401) return "Sua sessão expirou. Entre novamente no Solar e tente reservar o número.";
    if (contexto.status === 403) return "Não foi possível autorizar a reserva. Peça ao administrador para verificar seu acesso.";
  }
  if (typeof resposta?.error === "string" && resposta.error.trim()) {
    if (resposta.error === "Não foi possível reservar número") {
      return "Não foi possível reservar o número agora. Tente novamente; se continuar, informe o administrador.";
    }
    return resposta.error;
  }
  return error ? friendlyInvokeError(error) : "O Solar não retornou um número. Tente novamente.";
}