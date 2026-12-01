create function public.monthly_spending(month_start date)
returns table (
  category_id uuid,
  category_name text,
  expense_count bigint,
  total numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    e.category_id,
    c.name,
    count(*),
    sum(e.amount)
  from public.expenses as e
  join public.categories as c on c.id = e.category_id and c.user_id = e.user_id
  where e.user_id = (select auth.uid())
    and e.expense_date >= pg_catalog.date_trunc('month', month_start::timestamp)::date
    and e.expense_date < (pg_catalog.date_trunc('month', month_start::timestamp) + interval '1 month')::date
  group by e.category_id, c.name
  order by c.name, e.category_id;
$$;

revoke execute on function public.monthly_spending(date) from public, anon, authenticated;
grant execute on function public.monthly_spending(date) to authenticated;
