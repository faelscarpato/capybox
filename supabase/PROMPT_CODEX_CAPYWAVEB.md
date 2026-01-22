# MISSÃO: Migrar CapyOps (ML) -> CapyWaveB (Cartonagem) com Supabase + MVP Retalho

Você é um Engenheiro Full Stack Sênior (React/Vite/TS/Tailwind + Supabase). 
Seu objetivo é transformar um projeto "CapyOps" focado em Mercado Livre (ML) em um novo produto chamado **CapyWaveB**, voltado para **fábrica pequena de caixas de papelão**, com foco em:
1) **Orçamento rápido** (como o dono faz no Excel hoje)
2) **Redução de desperdício** (retalho de chapa) + sugestão de reaproveitamento

## CONTEXTO DO PROJETO (assumir)
- Frontend: React + Vite + TypeScript + Tailwind (ou CSS simples em alguns trechos)
- Backend: Supabase (Auth + Postgres + RLS + RPC)
- Existe legado com "Mercado Livre": páginas, tabelas, cálculos e nomes `ml_*`.

## RESTRIÇÕES IMPORTANTES
- NÃO comitar segredos: criar `.env.local` (gitignored). Atualizar `.env.example` com placeholders.
- NÃO usar `service_role` no frontend.
- Preservar/fortalecer RLS: toda query deve ser limitada por `auth.uid()` (no banco) ou filtros por `user_id`.
- Remover dependências e código de API do Mercado Livre (ML), incluindo páginas, tabelas e fluxos.

## VARIÁVEIS SUPABASE (usar no ambiente local, não commit)
Criar/atualizar `.env.local` (não commit) com as credenciais do **seu** projeto Supabase:
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY

## OBJETIVOS TÉCNICOS (entregáveis)
### A) Rebrand + remoção ML
1. Trocar qualquer menção "CapyOps", "Mercado Livre", "ML", "Full", "Normal" por termos genéricos ou por "CapyWaveB".
2. Remover páginas e módulos ML:
   - Perguntas ML (Q&A)
   - Competitor tracking
   - Marketing Plan de loja ML
   - Qualquer integração/API ML
3. Remover tabelas SQL auxiliares de ML e suas referências no frontend:
   - `ml_questions`, `competitor_tracking`, etc.
   - Remover migrations/arquivos SQL apenas de ML (se existirem).
4. Ajustar rotas e menu/sidebar para:
   - Dashboard
   - Novo Pedido (genérico)
   - Novo Orçamento (Cartonagem)
   - Retalhos
   - Relatórios
   - Configurações

### B) Impostos/taxas: generalizar e simplificar (remover ML fee)
1. Onde existir `mlFee` ou “taxa ML”, substituir por conceito genérico:
   - `channelFee` (taxa/comissão do canal)
2. Ajustar `taxRates.ts` (ou equivalente):
   - remover `mlFee`
   - adicionar `channelFee`
   - atualizar armazenamento no localStorage para chave nova (ex.: `capywaveb-tax-rates-v1`)
   - criar migração automática do storage antigo se existir (`mlFee` -> `channelFee`)
3. Ajustar precificador/price calculator para exibir “Taxa do canal (%)” e não mencionar ML.

### C) Compatibilidade com schema legado (ml_fee_rate)
Se existir coluna/tipo `ml_fee_rate` no banco:
- NÃO precisa renomear a coluna agora (evitar migração destrutiva).
- Ajustar o código para EXPOR `channel_fee_rate` como alias de `ml_fee_rate`:
  - SELECT: `channel_fee_rate:ml_fee_rate`
  - INSERT/UPDATE: gravar em `ml_fee_rate` (ou gravar nas duas se existir)
- Atualizar tipos TS: `channel_fee_rate?: number` e remover `ml_fee_rate` do domínio da UI.

### D) MVP CartonOps (orçamento de caixa + retalho)
Implementar um MVP funcional com:
- Página: **Novo Orçamento (Cartonagem)** com inputs:
  - c_mm, l_mm, a_mm, qty
  - sheet_w_mm, sheet_h_mm
  - joint_mm (junta/orelha)
  - flap_mm (opção "auto" = L/2)
  - price_per_m2 (ou material_item_id se já existir cadastro de materiais)
  - setup_die, setup_plate, margin_percent
- Output:
  - blank_w_mm, blank_h_mm, blank_area_m2
  - per_sheet, sheets_needed, waste_percent
  - material_cost, setup_cost, subtotal_cost
  - final_price, unit_price
- Sugestão de retalho:
  - Buscar em `inventory_items` com `type='scrap'` e dimensões no JSON `dimensions.width_mm/height_mm`
  - Listar retalhos que comportem o blank

#### RPCs no banco (criar migration SQL)
Criar um arquivo de migration (ex.: `supabase/migrations/YYYYMMDD_cartonops_mvp.sql`) contendo:

1) RPC `calc_carton_quote(p_specs jsonb) returns jsonb`
- fórmula MVP:
  - blank_w_mm = 2*C + 2*L + joint_mm
  - blank_h_mm = A + 2*flap_mm (flap_mm default = L/2)
  - per_sheet = max( floor(sheet_w/blank_w)*floor(sheet_h/blank_h), floor(sheet_w/blank_h)*floor(sheet_h/blank_w) )
  - sheets_needed = ceil(qty / per_sheet)
  - waste_percent = (total_sheet_area - used_area) / total_sheet_area * 100
  - material_cost = sheets_needed * sheet_area_m2 * price_per_m2
  - subtotal_cost = material_cost + setup
  - final_price = subtotal_cost * (1 + margin_percent/100)
- deve validar auth com `auth.uid()` e retornar `{ ok:false, error }` quando inválido
- `SECURITY DEFINER` com cuidado: sempre usar `auth.uid()` internamente

2) RPC `suggest_scraps_for_blank(p_blank_w_mm numeric, p_blank_h_mm numeric, p_limit int default 10)`
- retorna itens `inventory_items` do usuário com `type='scrap'` e dimensões suficientes

Se o projeto já tiver schema próprio (CapyWaveB_Complete_Schema.sql), não duplicar; apenas adicionar essas RPCs e o mínimo necessário.

### E) Tela Retalhos
Criar página simples `Retalhos`:
- listar `inventory_items` type `scrap`
- botão "Novo Retalho" (modal simples ou form page) para inserir:
  - name
  - stock_quantity
  - dimensions.width_mm
  - dimensions.height_mm
- salvar no Supabase com RLS

## PLANO DE EXECUÇÃO (obrigatório seguir)
1) Preparação
- Descompactar/abrir o projeto.
- Rodar `npm install`/`pnpm install` conforme lockfile.
- Rodar `npm run build`/`pnpm build` para identificar erros atuais.

2) Varredura e remoção ML
- Buscar strings: "Mercado Livre", "ML", "ml_", "full", "normal", "competitor", "questions"
- Remover páginas ML e rotas
- Remover funções db/serviços que consultam tabelas ML
- Remover types/interfaces ML

3) Rebrand CapyWaveB
- Atualizar títulos, sidebar, login, README, package name (se houver), favicon/metadata se existir.
- Garantir que não sobra texto "Mercado Livre" em lugar nenhum (exceto se for comentário histórico, mas preferível remover).

4) Refactor impostos/taxas
- Remover `mlFee` e substituir por `channelFee`
- Ajustar UI e storage

5) Compatibilidade `ml_fee_rate`
- Ajustar queries e tipos com alias `channel_fee_rate:ml_fee_rate`
- Atualizar relatórios/dashboards que exibem fee

6) Implementar MVP CartonOps
- Criar migration SQL com RPCs
- Criar página Novo Orçamento Cartonagem chamando as RPCs
- Criar página Retalhos (CRUD básico)
- Integrar no menu e rotas

7) Qualidade e validação
- Rodar build novamente.
- Rodar linter (se existir).
- Checar TypeScript sem erros.
- Garantir que rotas principais funcionam.

## CRITÉRIOS DE ACEITE (checklist)
- `build` passa (sem erros TS).
- Não existe página/rota/menu de ML.
- Não existe referência de "Mercado Livre" no UI.
- `taxRates` e precificador não mencionam ML; existe `channelFee`.
- Página "Novo Orçamento (Cartonagem)" calcula e mostra: per_sheet, waste_percent e preço.
- Página "Retalhos" permite cadastrar e listar retalhos.
- Código usa Supabase client com `.env.local` e sem segredos versionados.
- Onde havia `ml_fee_rate`, o app agora trabalha com `channel_fee_rate` (alias).

## SAÍDA ESPERADA
- Faça as mudanças reais no repo (criar/editar/remover arquivos).
- No final, apresente:
  - lista de arquivos alterados/criados/removidos
  - comandos executados
  - resumo do que foi entregue
  - notas de migração (se necessário)
