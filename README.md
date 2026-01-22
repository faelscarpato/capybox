# CapyWaveB — Orçamentos de cartonagem + retalhos

CapyWaveB é um painel interno para **fábricas pequenas de caixas de papelão**, com foco em:

- orçamento rápido (como o dono faz no Excel hoje)
- redução de desperdício com sugestões de reaproveitamento de retalhos

Stack: **React + Vite + TypeScript + Tailwind** no frontend e **Supabase** (Auth + Postgres + RLS + RPCs) no backend.

---

## Rotas principais (MVP)

- `/` Dashboard
- `/novo-pedido` Novo pedido (genérico)
- `/novo-orcamento` Novo orçamento (cartonagem)
- `/retalhos` Retalhos (cadastro + lista)
- `/relatorios` Relatórios
- `/configuracoes` Configurações

---

## Setup local

1) Instalar dependências

```bash
npm install
npm run dev
```

2) Criar `.env.local` na raiz do projeto

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Abra: `http://localhost:5173`

---

## Supabase (obrigatório)

RPCs usadas no app:

- `ensure_daily_tasks` (Dashboard)
- `apply_sale` (Novo pedido)
- `calc_carton_quote` (Novo orçamento de cartonagem)
- `suggest_scraps_for_blank` (Sugestão de retalhos)

RLS: todas as tabelas devem filtrar por `auth.uid()` e as policies precisam permitir leitura/escrita do usuário autenticado.

---

## Precificação (modelo simplificado)

No precificador, o preço final segue:

```
base = custo_produto + embalagem + frete
totalRate = channelFee + CBS + IBS + IS + margem

preco_final = base / (1 - totalRate)
impostos_estimados = preco_final * (CBS + IBS + IS)
```

As taxas são digitadas em **%** e convertidas internamente para fração.

---

## Notas

- O app usa `inventory_items` com `type = 'scrap'` para retalhos.
- Onde o banco ainda tiver `ml_fee_rate`, o frontend usa o alias `channel_fee_rate`.

---

Projeto interno. Revise RLS antes de expor dados em produção.
