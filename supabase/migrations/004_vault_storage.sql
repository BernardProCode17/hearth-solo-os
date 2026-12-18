-- ============================================================
-- Hearth — Solo OS | 004_vault_storage.sql
--
-- Private Vault Storage bucket + per-user `storage.objects` RLS.
-- Files are stored under `<auth.uid()>/<timestamp>-<filename>` so every
-- object is scoped to its owner's folder.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('vault', 'vault', false, 20971520)
on conflict (id) do nothing;

drop policy if exists "vault_select_own" on storage.objects;
create policy "vault_select_own" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_insert_own" on storage.objects;
create policy "vault_insert_own" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_update_own" on storage.objects;
create policy "vault_update_own" on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "vault_delete_own" on storage.objects;
create policy "vault_delete_own" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
