alter table if exists public.accounts_receivable
  add column if not exists sale_id uuid;

create index if not exists accounts_receivable_sale_id_idx
  on public.accounts_receivable (sale_id);

create unique index if not exists accounts_receivable_unique_sale_id
  on public.accounts_receivable (sale_id)
  where sale_id is not null;
