# Plano de migração do Solar para um banco externo

## Objetivo e garantias

Migrar o Solar para um projeto Supabase externo, por ser compatível com a tecnologia já usada pelo sistema, sem apagar o banco, as contas, os arquivos ou os backups atuais.

- O banco atual só poderá ser exportado depois que estiver ativo novamente.
- Não usar “Remove database”, não apagar buckets, funções ou usuários do ambiente atual.
- Não alterar regras de negócio, layout, exportação de ofícios ou envio ao Google Drive.
- Não conectar o projeto principal ao banco externo antes de homologação e autorização final.
- A conexão do Supabase externo não oferece retorno automático ao Lovable Cloud. Depois dela, uma reversão exigiria outra migração manual.
- A execução que tocar autenticação, sessão, RLS ou a integração WhatsApp/n8n exigirá autorização específica, conforme as zonas protegidas do projeto.
- Criar a Issue e a branch `chore/<numero>-migracao-banco-externo`; a entrega seguirá por PR com `Closes #N`, sem reutilizar exceções autorizadas para tarefas anteriores.

## Etapa 1 — Reativar e preservar o ambiente atual

1. Confirmar que o banco atual está ativo e que o login voltou a funcionar.
2. Registrar data e hora e evitar qualquer restauração de backup antigo.
3. Exportar o banco completo em More → Database → Manage → Settings → Export project data → Export data → Export → Start export.
4. Baixar o arquivo pela mensagem recebida ou em More → Storage e guardar cópias fora do Lovable.
5. Confirmar que o arquivo baixa corretamente e registrar nome, tamanho, data e hash de integridade.
6. Baixar separadamente todos os arquivos em More → Storage, mantendo buckets, pastas e nomes, e guardar cópias fora do Lovable.
7. Não usar o backup diário como substituto da exportação: ele não inclui os arquivos do Storage e só restaura o mesmo projeto no ponto daquele snapshot.

A exportação completa contém estrutura, dados, contas e hashes de senha. Não contém arquivos do Storage, código das funções, secrets, configurações de login nem chaves de API. O serviço permite uma exportação a cada 24 horas; esse intervalo será considerado no cronograma.

## Etapa 2 — Inventário e comparação

Com o ambiente ativo, levantar e salvar um inventário sem expor valores secretos:

- Tabelas, colunas, relações, índices, extensões, triggers, functions SQL, grants e RLS.
- Quantidade de registros por tabela, incluindo ofícios, numeração, backups, lixeira, respostas, anexos, contatos e histórico.
- Contas, perfis, aprovações e papéis de administrador/operador.
- Buckets, arquivos, tamanhos, caminhos e policies do Storage.
- Funções publicadas, versões, secrets necessários e variáveis de ambiente.
- Tarefas agendadas, Realtime, webhooks, Z-API, n8n, Google Drive, OAuth e serviços de IA/conversão.
- Endereços de retorno configurados nos provedores externos.

O código contém 44 funções e 115 arquivos de migração. Esses números são apenas o inventário do repositório; a etapa confirmará o que está realmente publicado e quais dados existem no banco ativo.

## Etapa 3 — Homologação no banco externo

1. Criar um projeto Supabase externo vazio, em conta controlada pela usuária, com capacidade e região adequadas.
2. Restaurar a primeira exportação no destino com `pg_restore` e ferramentas PostgreSQL 16 ou mais recentes, conforme a documentação da migração.
3. Não executar as 115 migrações novamente sobre um banco já restaurado; comparar o resultado e aplicar somente correções novas e necessárias.
4. Recriar as configurações que não fazem parte da exportação: provedores de login, URLs do site e redirecionamentos, e-mail, secrets e variáveis.
5. Criar os buckets e transferir os arquivos baixados, preservando caminhos e permissões.
6. Publicar as funções a partir da versão de código aprovada e conferir uma por uma.
7. Recriar tarefas agendadas e Realtime; manter integrações externas apontando para o ambiente atual até a janela de troca.
8. Validar o destino isoladamente, sem conectar o Solar principal a ele.

## Etapa 4 — Critérios de aceite da homologação

A troca só será proposta quando todos estes testes passarem no banco externo:

- Login de administrador e operador, aprovação, sessão e encerramento por inatividade.
- As senhas existentes continuam funcionando após a restauração; sessões antigas precisarão entrar novamente após a troca.
- Cada operador vê e edita somente o que suas permissões atuais permitem.
- Contagens e amostras de registros conferem entre origem e destino, inclusive ofícios antigos e o 2512/2026 se já estiver restaurado.
- Numeração, reservas, finalizados, cancelados, lixeira e backups mantêm seus dados.
- Busca e listagem continuam encontrando números antigos, sem regressão de paginação.
- Upload e abertura de imagens, áudios, PDFs e respostas funcionam nos mesmos caminhos.
- Criação, revisão e geração de ofício com IA mantêm classificação, assunto e regras atuais.
- Preview, Word, PDF e anexos mantêm paridade visual e de conteúdo.
- Envio ao Drive mantém PDF, nome, pasta, autenticação individual e proteção contra duplicação.
- Realtime, chat, notificações e atualizações de listagem funcionam.
- WhatsApp/n8n e tarefas agendadas são testados somente em ambiente controlado, sem mensagens reais duplicadas.
- Testes automatizados, verificação do projeto e testes de navegador passam sem novos erros.

Qualquer divergência impede a conexão do projeto principal.

## Etapa 5 — Janela final de migração

1. Agendar uma janela com a usuária e avisar os operadores.
2. Usar uma segunda exportação, respeitando o intervalo mínimo de 24 horas, para incluir as alterações feitas depois da homologação.
3. Durante a exportação e a troca, pausar temporariamente novas gravações no Solar e os fluxos externos que gravam dados; não desativar nem apagar integrações.
4. Restaurar a exportação final em um destino externo limpo, sem tocar no banco original.
5. Repetir as verificações de contagem, login, permissões, arquivos, funções e integrações.
6. Obter autorização final explícita para conectar o Solar ao Supabase externo.
7. Conectar em Settings → General → External Supabase → Connect, sem remover o Lovable Cloud.
8. Atualizar somente pela plataforma as configurações geradas do cliente; não editar manualmente arquivos gerados.
9. Publicar, liberar os acessos e acompanhar erros, chamadas de funções e gravações reais controladas.

## Etapa 6 — Depois da troca

- Manter o banco atual e todas as cópias externas preservados, sem remover o Cloud.
- Monitorar login, geração, anexos, exportações, Drive, Realtime e integrações durante o período combinado.
- Corrigir qualquer problema no destino sem apagar a origem.
- Se houver falha antes da conexão, o Solar continua no banco atual. Se houver falha depois da conexão, não prometer retorno automático: isolar o problema e, se necessário, preparar uma reversão manual separada com nova autorização.
- Só discutir uma eventual remoção do Cloud em um pedido futuro, depois de aceite prolongado do ambiente externo e novas cópias verificadas; a remoção não faz parte deste plano.

## Detalhes técnicos

- Origem: exportação completa do Lovable Cloud; destino: projeto Supabase externo vazio.
- Restauração: arquivo `.backup`, `pg_restore`, ferramentas PostgreSQL 16+.
- Código: manter o cliente único `@/integrations/supabase/client` e os usos existentes de `VITE_SUPABASE_URL`; a plataforma atualiza a configuração da conexão.
- Funções: publicar a partir de `supabase/functions/` e validar os módulos compartilhados em `_shared/`.
- Segurança: comparar RLS, grants, policies de Storage, papéis e aprovação de operadores; nenhuma policy permissiva será usada para “fazer funcionar”.
- Dados: comparar contagens, identificadores, números/anos de ofícios, datas e amostras de conteúdo; arquivos também por quantidade, tamanho e hash.
- Segredos: cadastrar somente no destino seguro, sem imprimir valores no chat ou no código.
- Evidências: anexar à PR o inventário, os resultados dos testes e o registro da homologação, sem dados pessoais ou segredos.
