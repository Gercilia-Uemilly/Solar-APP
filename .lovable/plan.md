# Auditoria e correção da geração inteligente de ofícios

## Objetivo
Corrigir as causas das falhas de interpretação, competência, dados insuficientes, formalidade e exportação, preservando o sistema e sem alterar documentos históricos.

## Diagnóstico já confirmado
- Os 54 testes atuais e a verificação de tipos passam.
- 2227 e 2245 terminam no destinatário correto, mas os campos de classificação ficaram como Saúde e Educação.
- 2247 usa localização ambígua e inclui horário interno; 2282 não identifica a paciente, mas ambos chegaram à geração.
- DMAE, Infraestrutura, Serviços Urbanos, Segurança Integrada e PMMG já possuem destinatário/vocativo oficiais cadastrados; a solução deve usar essa fonte, sem inventar órgãos.
- O GitHub está inacessível para criar a Issue obrigatória; a implementação depende da exceção solicitada em chat.

## Execução cirúrgica
1. **Interpretação e competências**
   - Centralizar a análise da demanda no fluxo de geração existente, considerando problema, providência, serviço e estrutura afetada.
   - Usar o cadastro oficial de órgãos/roteamento para destinatário e vocativo; manter a classificação validada pelo operador sem sobrescrita silenciosa.
   - Corrigir a matriz para os casos reais e separar segurança, limpeza, infraestrutura, DMAE e PMMG.

2. **Dados mínimos e múltiplas competências**
   - Classificar cada pedido como apto, rascunho com revisão ou bloqueado, com pendências objetivas.
   - Impedir geração final quando faltar localização essencial ou identificação do paciente.
   - Detectar pedidos de competências distintas e preparar documentos separados, mantendo a origem da demanda.

3. **Formalidade, revisão e rastreabilidade**
   - Ajustar somente os prompts/validações responsáveis por órgão no encerramento, vocativo, coerência e retirada de registros técnicos automáticos.
   - Apresentar ao operador o órgão escolhido, motivo, pendências e pontos de revisão, sem mudar o layout institucional.
   - Registrar decisões no histórico existente quando possível, sem duplicar tabelas nem alterar permissões.

4. **Exportação e Google Drive**
   - Manter o pipeline PDF atual e proibir reconversão para Google Docs quando já houver alternativa operacional.
   - Validar tipo, conteúdo e identificação do arquivo produzido; falha de integridade deve ser registrada e mostrada, não tratada como sucesso.
   - Não alterar cabeçalho, margens, fontes, paginação ou layout que já funcionam.

5. **Validação**
   - Criar testes obrigatórios para 2227, 2245, 2247, 2249, 2276, 2282, segurança+limpeza, PMMG e registro técnico.
   - Adicionar testes de preservação das regras atuais e da integridade da exportação.
   - Executar toda a suíte, verificar tipos e o preview; testar as funções publicadas com entradas reais controladas, sem criar documentos fictícios em produção.

## Entrega
Relatório em português com problemas, causas, arquivos alterados, prompts, classificação, integração Jr/Solar, Drive, testes e itens que ainda exigem validação humana. Documentos históricos só serão alterados com pedido específico.
