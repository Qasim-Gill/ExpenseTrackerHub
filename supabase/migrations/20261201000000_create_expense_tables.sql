begin;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  category_id uuid not null,
  title text not null check (length(trim(title)) > 0),
  amount numeric(12, 2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  description text,
  expense_date date not null,
  receipt_path text,
  created_at timestamptz not null default now(),
  constraint expenses_category_owner_fk
    foreign key (category_id, user_id)
    references public.categories (id, user_id) on delete restrict,
  check (receipt_path is null or split_part(receipt_path, '/', 1) = user_id::text)
);

create index expenses_user_date_idx on public.expenses (user_id, expense_date desc, id);
create index expenses_category_owner_idx on public.expenses (category_id, user_id);

alter table public.categories enable row level security;
alter table public.expenses enable row level security;

revoke all on public.categories, public.expenses from anon;
grant select, insert, update, delete on public.categories, public.expenses to authenticated;

create policy categories_own
  on public.categories for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy expenses_own
  on public.expenses for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
