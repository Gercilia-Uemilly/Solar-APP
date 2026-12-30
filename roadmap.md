# Roadmap

- [x] Corrigir cópia antes da edição (Issue #41, PR #43) — função segura aplicada, 177 testes e build OK; cópia real validada como administradora e como Kellen, com deduplicação e sem leitura de backups pela operadora.
- [x] Restaurar os ofícios apagados de Loanne Simão Fagundes (Issue #42) — 8 ofícios recuperados das cópias, totalizando 106 ativos; números, datas, textos e operadora preservados. Exclusão de usuário confirmada como desativação, com ofícios preservados. O 2548/2026 continua sem cópia disponível.
- [x] Corrigir aviso genérico da reserva de número (Issue #39) — 16 testes passaram; navegador validou reserva real 2680/2026 como Kellen e aviso de sessão expirada simulado. Autenticação, WhatsApp/n8n e envio ao Drive intactos; nenhum ofício salvo.
- [ ] Confirmar causa da falha original da reserva (Issue #39) — não reproduziu nas contas da administradora e Kellen; aguarda nova ocorrência com o aviso detalhado. Reservas temporárias dos testes expiram normalmente, sem alteração de documentos existentes.

- [x] Corrigir redação de textos elaborados sem resumir detalhes ou eliminar perguntas — exceção de Issue/PR autorizada; 19 testes passaram, revisão independente sem achados críticos/graves e generate-oficio publicada. Geração real autenticada retornou 200 com dez parágrafos, três perguntas e detalhes preservados, sem salvar documentos. OpenAI própria, autenticação, WhatsApp/n8n e envio ao Drive intactos.

- [x] Corrigir alerta QA de edição de duplicados antigos mantendo o número original — 11 testes passaram e verificação automática OK; salvamentos manual, automático, Meus Ofícios e regra histórica conferidos por código, sem teste de salvamento na tela para não gravar dados reais. Exceção de Issue/PR autorizada nesta tarefa; dados e zonas protegidas intactos.

- [ ] Migrar o Solar para banco externo sem apagar os dados originais — plano preparado; execução aguarda o banco atual voltar, exportação validada, homologação e autorização final.

- [x] Geração de ofícios voltou à OpenAI própria; somente generate-oficio publicada, 36 testes passaram e geração autenticada na tela retornou 200 com assunto automático e prévia; envio ao Drive intacto.

- [x] Localizar o ofício 434 da operadora Kellem: número usado em 20/03/2026 por Gercilia Uemilly, sem documento vinculado, registro na lixeira ou backup; primeiro ofício da Kellen é o 616, de 02/04/2026.
- [x] FabZap/Júnior: SQL ajustado aprovado; exceção de Issue/PR autorizada somente nesta tarefa.
- [ ] Aplicar SQL aprovado, conferir dados/types e criar bucket privado fabzap-midia sem alterar objetos existentes.
- [ ] Criar, testar e publicar contato-bot conforme o segundo arquivo, preservando correções da equipe e datas mais recentes.

- [x] Permitir que operadores visualizem ofícios próprios e dos colegas sem baixar PDF, mantendo edição restrita ao autor/admin — exceção de Issue/PR autorizada.

- [x] Corrigir seleção múltipla e colagem contínua de prints na página Respostas — 8 testes passaram; prévia validada com dois prints selecionados e um terceiro colado.
- [x] Permitir colar e arrastar arquivos em todas as áreas de envio, sem alterar permissões — exceção de Issue/PR autorizada.

- [x] Redefinição de senha corrigida com updateUserById, 2 testes passaram e função publicada — exceção de Issue/PR autorizada nesta tarefa.

- [x] SOS Uberlândia: importação agendada corrigida (token de cron seguro + mescla manual) — matérias atualizadas até 02/09/2026
- [x] Scripts "Mais procurados": Escola/Educação, Saúde e Casas Populares fixadas no topo
- [ ] Validar correção completa do editor: não fechar durante edição, exibir/exportar numeração e impedir fotos duplicadas

- [x] Corrigir erros de verificação das funções (buffers binários e erros desconhecidos): verificação automática OK, 10 testes passaram e prévia abre sem erros.
- [ ] Abrir Issue/PR desta correção — bloqueado por ausência de acesso ao GitHub.
- [x] Sincronizar com a main do GitHub (commit 43b33f2) e publicar a função oficio-pdf-bot — código local já idêntico ao commit; função publicada e respondendo (401 sem o segredo do bot).

- [x] Encerramento do ofício segue o destinatário (caso 1889) — função generate-oficio publicada, 4 testes.
- [x] Último parágrafo dos ofícios 2286, 2292 e 1870 corrigido para bater com o destinatário.
- [x] Nome do arquivo dos ofícios do Jr: número + 4 últimos dígitos do telefone (3 testes).
- [x] Nova chave do ConvertAPI salva; PDF de teste gerado pelo ConvertAPI.

## Auditoria de geração inteligente (documentos enviados em 26/11/2026)
- [x] Ler as regras de preservação e confirmar os seis ofícios reais citados.
- [x] Exceção à Issue obrigatória autorizada pela usuária; GitHub sem credencial neste ambiente.
- [x] Auditar Jr/Solar, classificação, prompts, revisão e exportação ao Drive sem tocar zonas protegidas.
- [x] Corrigir classificação semântica e matriz de competências com casos 2227, 2245, 2249, 2276, segurança+limpeza e PMMG.
- [x] Bloquear ou marcar pendências de dados essenciais (2247 e 2282), mostrando o motivo ao operador.
- [x] Separar demandas multi-secretaria sem alterar documentos históricos.
- [x] Impedir registros técnicos/horários internos no corpo e revisar coerência formal.
- [x] Preservar paridade e validar integridade da exportação ao Google Drive sem mudar o layout.
- [x] Criar/rodar testes de regressão (71/71 passando), publicar as 4 funções e validar casos ao vivo (upload real ao Google Drive fica dependente de teste com conta Google conectada).

## Restauração do ofício 2548/2026 (30/12/2026)
- [x] Recuperar o 2548/2026 do PDF enviado: texto, assunto, destinatário e data 10/12/2026 preservados, Loanne como operadora, status Impresso.
- [x] Limpar a origem padrão "WhatsApp Gabinete" e a marca "aguardando" que o gatilho automático colocou ao salvar; nenhum ofício foi enviado ao WhatsApp.
- [x] Conferir na tela: busca por "2548" em Todos os Ofícios mostra o documento restaurado.
