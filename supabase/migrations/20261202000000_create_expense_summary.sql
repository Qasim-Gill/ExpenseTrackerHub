create function public.get_expense_summary(start_date date, end_date date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with scoped as (
    select e.amount, c.name as category
    from public.expenses as e
    join public.categories as c on c.id = e.category_id and c.user_id = e.user_id
    where e.user_id = (select auth.uid())
      and e.expense_date between start_date and end_date
  ),
  breakdown as (
    select category, sum(amount) as total
    from scoped
    group by category
  )
  select jsonb_build_object(
    'total_expenses', coalesce(sum(amount), 0),
    'transaction_count', count(*),
    'largest_expense', coalesce(max(amount), 0),
    'category_breakdown', coalesce((
      select jsonb_agg(to_jsonb(breakdown) order by total desc, category)
      from breakdown
    ), '[]'::jsonb)
  )
  from scoped;
$$;

revoke execute on function public.get_expense_summary(date, date) from public, anon, authenticated;
grant execute on function public.get_expense_summary(date, date) to authenticated;
