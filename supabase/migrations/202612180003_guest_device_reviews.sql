-- Guest reviews that do not depend on Firebase Anonymous Auth.
-- The browser keeps a random secret "guest key" in localStorage. Reviews sent with that
-- key belong to a guest profile (firebase_uid = 'guest:' || md5(key)); only the key's
-- holder can later move them into a signed-in account, where they show the account's name.
begin;

create or replace function public.hinkah_guest_profile(p_guest_key text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid text;
  profile_id uuid;
begin
  if p_guest_key is null or p_guest_key !~ '^[A-Za-z0-9-]{20,64}$' then
    raise exception 'رمز الزائر غير صالح.';
  end if;
  uid := 'guest:' || md5(p_guest_key);
  select id into profile_id from public.profiles where firebase_uid = uid;
  if profile_id is null then
    insert into public.profiles (firebase_uid, email, full_name, role, is_banned)
    values (uid, null, 'زائر', 'user', false)
    on conflict do nothing
    returning id into profile_id;
    if profile_id is null then
      select id into profile_id from public.profiles where firebase_uid = uid;
    end if;
  end if;
  return profile_id;
end;
$$;
revoke all on function public.hinkah_guest_profile(text) from public, anon, authenticated;

create or replace function public.submit_guest_review(
  p_guest_key text, p_place_id text, p_rating integer, p_content text default '', p_tags text[] default '{}'
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  guest_id uuid;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'اختر تقييمًا من 1 إلى 5.'; end if;
  if length(coalesce(p_content, '')) > 500 then raise exception 'الحد الأقصى 500 حرف.'; end if;
  if coalesce(array_length(p_tags, 1), 0) > 12 then raise exception 'عدد الوسوم كبير.'; end if;
  if not exists (select 1 from public.places p where p.id::text = p_place_id and p.status = 'approved' and not p.is_hidden) then
    raise exception 'هذا المكان غير متاح للتقييم.';
  end if;
  guest_id := public.hinkah_guest_profile(p_guest_key);
  -- %L lets PostgreSQL cast the place id to whatever type the column uses.
  execute format(
    'insert into public.reviews (place_id, user_id, rating, content, tags, is_hidden) values (%L, %L, %s, %L, %L, false)',
    p_place_id, guest_id, p_rating, trim(coalesce(p_content, '')), coalesce(p_tags, '{}'::text[]));
end;
$$;

-- Moves the guest profile's rows into the signed-in account (same rules as claim_guest_contributions).
create or replace function public.claim_guest_key(p_guest_key text)
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  account_id uuid := public.current_profile_id();
  guest_id uuid;
  target record;
  row_ref record;
  moved integer := 0;
begin
  if not public.hinkah_firebase_claims_ok() or account_id is null
    or coalesce(auth.jwt()->'firebase'->>'sign_in_provider', '') = 'anonymous' then
    raise exception 'Sign in to an account first';
  end if;
  if p_guest_key is null or p_guest_key !~ '^[A-Za-z0-9-]{20,64}$' then return 0; end if;
  select id into guest_id from public.profiles where firebase_uid = 'guest:' || md5(p_guest_key);
  if guest_id is null or guest_id = account_id then return 0; end if;

  for target in
    select c.table_name, c.column_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and (c.table_name, c.column_name) in (
        ('reviews', 'user_id'), ('review_replies', 'user_id'), ('saved_places', 'user_id'),
        ('review_reactions', 'user_id'), ('review_reply_reactions', 'user_id'),
        ('reports', 'reporter_id'), ('places', 'submitted_by'))
  loop
    for row_ref in execute format('select ctid from public.%I where %I = $1', target.table_name, target.column_name) using guest_id
    loop
      begin
        execute format('update public.%I set %I = $1 where ctid = $2', target.table_name, target.column_name) using account_id, row_ref.ctid;
        moved := moved + 1;
      exception when unique_violation then
        execute format('delete from public.%I where ctid = $1', target.table_name) using row_ref.ctid;
      end;
    end loop;
  end loop;
  -- Retire the key so it cannot be reused.
  update public.profiles set firebase_uid = 'claimed:' || id::text, updated_at = now() where id = guest_id;
  return moved;
end;
$$;

revoke all on function public.submit_guest_review(text, text, integer, text, text[]) from public;
revoke all on function public.claim_guest_key(text) from public;
grant execute on function public.submit_guest_review(text, text, integer, text, text[]) to anon, authenticated;
grant execute on function public.claim_guest_key(text) to anon, authenticated;

commit;
