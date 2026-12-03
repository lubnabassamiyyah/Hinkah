-- Store optional place photos privately in Supabase Storage. Only the uploader
-- and readers of approved places can request short-lived signed image URLs.

alter table public.places
  add column if not exists image_path text;

grant select (image_path) on public.places to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'place-images',
  'place-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Readers can view approved Hinkah place images'
  ) then
      create policy "Readers can view approved Hinkah place images"
      on storage.objects for select to anon, authenticated
      using (
        bucket_id = 'place-images'
        and (
          (storage.foldername(name))[1] = (select auth.uid())::text
          or exists (
            select 1 from public.places p
            where p.image_path = name and p.status = 'approved' and not p.is_hidden
          )
          or public.is_admin()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users upload own Hinkah place images'
  ) then
    create policy "Users upload own Hinkah place images"
      on storage.objects for insert to authenticated
      with check (
        bucket_id = 'place-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users delete own Hinkah place images'
  ) then
    create policy "Users delete own Hinkah place images"
      on storage.objects for delete to authenticated
      using (
        bucket_id = 'place-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;
end;
$$;
