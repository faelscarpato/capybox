CAPYWAVEB AGENT DIRECTIVES

Contexto: guia base para trabalhar no repo CapyWaveB (cartonagem).

1) Identidade do Projeto
- Nome: CapyWaveB
- Stack: React (Vite) + TypeScript + TailwindCSS
- Backend/BaaS: Supabase (Postgres + Auth + RLS + RPCs)
- Foco: orcamento rapido de caixas e reaproveitamento de retalhos

2) Regras de Desenvolvimento

Banco de Dados (Supabase)
- Logica critica no banco: operacoes financeiras/estoque devem usar RPC.
- RLS: sempre filtrar por auth.uid() e garantir policies ativas.
- Snake_case em tabelas/colunas, camelCase em TS.
- Nao expor chaves de servico no frontend.

Cartonagem (MVP)
- Usar RPC calc_carton_quote para calculo de blank e preco.
- Retalhos em inventory_items com type = 'scrap' e dimensions JSON.
- Sugestao de retalhos via RPC suggest_scraps_for_blank.

3) UI/UX
- Layout limpo e responsivo.
- Formularios claros para dimensoes (mm) e custos.
- Estados de loading/erro para acoes assincronas.

4) Comandos Uteis
- Start: npm run dev
- Build: npm run build
