insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
);

-- Object paths follow <user-id>/<expense-id>/<file-name>.
create policy "Users attach receipts to their own expenses"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and array_length(storage.foldername(name), 1) = 2
    and exists (
      select 1 from public.expenses
      where user_id = (select auth.uid())
        and id::text = (storage.foldername(storage.objects.name))[2]
    )
  );

create policy "Users read their own receipts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipts'
    and owner_id = (select auth.uid()::text)
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users delete their own receipts"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'receipts'
    and owner_id = (select auth.uid()::text)
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
