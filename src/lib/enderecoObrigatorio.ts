// A regra mora em supabase/functions/_shared para a tela do Solar e a geração
// automática dos ofícios do WhatsApp usarem exatamente a mesma lista.
export {
  AVISO_ENDERECO,
  exigeEndereco,
  faltaEndereco,
} from "../../supabase/functions/_shared/enderecoObrigatorio";
