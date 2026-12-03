-- Preserve the current Supabase database and profiles while accepting verified
-- Firebase Auth tokens from the web client. Firebase UIDs stay separate from
-- UUID profile IDs so existing table foreign keys continue to work.
begin;

alter table public.profiles
  add column if not exists firebase_uid text,
  add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles drop constraint if exists profiles_id_fkey;

create unique index if not exists profiles_firebase_uid_unique
  on public.profiles(firebase_uid) where firebase_uid is not null;

revoke select (email, firebase_uid) on public.profiles from anon, authenticated;

create or replace function public.current_profile_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  claims jsonb := auth.jwt();
  result_id uuid;
begin
  if claims->>'iss' = 'https://securetoken.google.com/hinkah-58756'
    and claims->>'aud' = 'hinkah-58756'
    and claims->>'email_verified' = 'true'
    and coalesce(claims->>'sub', '') <> '' then
    select id into result_id
    from public.profiles
    where firebase_uid = claims->>'sub';
    return result_id;
  end if;

  begin
    return auth.uid();
  exception when others then
    return null;
  end;
end;
$$;

create or replace function public.ensure_firebase_profile(p_full_name text default '')
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  claims jsonb := auth.jwt();
  firebase_id text;
  account_email text;
  profile_id uuid;
begin
  if claims->>'iss' <> 'https://securetoken.google.com/hinkah-58756'
    or claims->>'aud' <> 'hinkah-58756'
    or claims->>'email_verified' <> 'true'
    or coalesce(claims->>'sub', '') = ''
    or coalesce(claims->>'email', '') = '' then
    raise exception 'A verified Hinkah Firebase account is required';
  end if;

  firebase_id := claims->>'sub';
  account_email := lower(claims->>'email');

  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is not null then return profile_id; end if;

  -- Reuse an old Supabase profile with the same verified email, preserving
  -- its UUID and any existing references or role.
  select id into profile_id from public.profiles
  where firebase_uid is null and lower(email) = account_email
  order by created_at
  limit 1
  for update;

  if profile_id is not null then
    update public.profiles
      set firebase_uid = firebase_id,
          email = account_email,
          full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
          updated_at = now()
      where id = profile_id;
    return profile_id;
  end if;

  insert into public.profiles (firebase_uid, email, full_name, role, is_banned)
  values (firebase_id, account_email, nullif(trim(p_full_name), ''), 'user', false)
  returning id into profile_id;
  return profile_id;
exception when unique_violation then
  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is null then raise; end if;
  return profile_id;
end;
$$;

grant execute on function public.current_profile_id() to anon, authenticated;
grant execute on function public.ensure_firebase_profile(text) to anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = public.current_profile_id()
      and role = 'admin'
      and is_banned = false
  );
$$;

-- Adapt the live policies in place. Every identity check now resolves the
-- verified Firebase UID to the existing UUID profile, then applies the same
-- owner/admin predicates that were already on the production tables.
do $$
declare
  policy_row record;
  using_expr text;
  check_expr text;
  target_roles text;
begin
  for policy_row in
    select schemaname, tablename, policyname, roles, qual, with_check
    from pg_policies
    where schemaname = 'public'
  loop
    using_expr := policy_row.qual;
    check_expr := policy_row.with_check;
    if using_expr is not null then
      using_expr := replace(using_expr, 'auth.uid()', 'public.current_profile_id()');
    end if;
    if check_expr is not null then
      check_expr := replace(check_expr, 'auth.uid()', 'public.current_profile_id()');
    end if;

    if 'authenticated' = any(policy_row.roles) and not ('anon' = any(policy_row.roles)) then
      target_roles := ' TO anon, authenticated';
    else
      target_roles := '';
    end if;

    if using_expr is not distinct from policy_row.qual
      and check_expr is not distinct from policy_row.with_check
      and target_roles = '' then
      continue;
    end if;

    execute format('ALTER POLICY %I ON %I.%I%s%s',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename,
      target_roles,
      case
        when using_expr is not null and check_expr is not null
          then format(' USING (%s) WITH CHECK (%s)', using_expr, check_expr)
        when using_expr is not null then format(' USING (%s)', using_expr)
        when check_expr is not null then format(' WITH CHECK (%s)', check_expr)
        else ''
      end
    );
  end loop;
end;
$$;

-- Grant only columns required by the current client features; row access
-- remains limited by the transformed policies above.
grant insert (name, description, category_id, campus_id, building, floor, location_details, directions, submitted_by, status, is_hidden, image_path)
  on public.places to anon;
grant update (name, description, category_id, campus_id, building, floor, location_details, directions, status, is_hidden, rejection_reason, approved_by, approved_at)
  on public.places to anon;
grant delete on public.places to anon;
grant insert (place_id, user_id, rating, content, tags, is_hidden)
  on public.reviews to anon;
grant update (is_hidden, hidden_reason) on public.reviews to anon;
grant delete on public.reviews to anon;
grant insert (review_id, user_id, content, is_hidden) on public.review_replies to anon;
grant update (content) on public.review_replies to anon;
grant select (user_id, place_id), insert (user_id, place_id), delete
  on public.saved_places to anon;
grant select (id, reporter_id, reason, details, review_id, reply_id, created_at, status)
  on public.reports to anon;
grant insert (reporter_id, target_type, place_id, review_id, reply_id, reason, details)
  on public.reports to anon;

-- Storage paths use the Firebase UID. Verified Firebase users may upload and
-- remove files only within their own UID folder; approved images remain public.
drop policy if exists "Readers can view approved Hinkah place images" on storage.objects;
drop policy if exists "Users upload own Hinkah place images" on storage.objects;
drop policy if exists "Users delete own Hinkah place images" on storage.objects;

create policy "Readers can view approved Hinkah place images"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'place-images'
    and (
      (
        (storage.foldername(name))[1] = case
          when auth.jwt()->>'iss' = 'https://securetoken.google.com/hinkah-58756'
            and auth.jwt()->>'aud' = 'hinkah-58756'
            and auth.jwt()->>'email_verified' = 'true'
            then auth.jwt()->>'sub'
          else (select auth.uid())::text
        end
      )
      or exists (
        select 1 from public.places p
        where p.image_path = name and p.status = 'approved' and not p.is_hidden
      )
      or public.is_admin()
    )
  );

create policy "Users upload own Hinkah place images"
  on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'place-images'
    and auth.jwt()->>'iss' = 'https://securetoken.google.com/hinkah-58756'
    and auth.jwt()->>'aud' = 'hinkah-58756'
    and auth.jwt()->>'email_verified' = 'true'
    and (storage.foldername(name))[1] = auth.jwt()->>'sub'
  );

create policy "Users delete own Hinkah place images"
  on storage.objects for delete to anon, authenticated
  using (
    bucket_id = 'place-images'
    and auth.jwt()->>'iss' = 'https://securetoken.google.com/hinkah-58756'
    and auth.jwt()->>'aud' = 'hinkah-58756'
    and auth.jwt()->>'email_verified' = 'true'
    and (storage.foldername(name))[1] = auth.jwt()->>'sub'
  );

commit;
