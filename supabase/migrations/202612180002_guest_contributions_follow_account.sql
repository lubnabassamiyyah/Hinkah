-- Guests' reviews follow them into an account:
--   1. A guest who REGISTERS keeps the same Firebase UID (linkWithCredential), so this
--      migration only has to replace the placeholder name "زائر" with the real name.
--   2. A guest who SIGNS IN to an existing account gets a new UID, so the guest first
--      asks for a one-time claim code, then the signed-in account redeems it and the
--      guest's rows are moved to the account. Duplicates (e.g. two reviews of one place)
--      keep the account's row and drop the guest's.
begin;

-- 1. Real name instead of "زائر" once a guest registers.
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
  verified boolean;
  is_guest boolean;
  is_owner_admin boolean;
  new_name text := nullif(trim(coalesce(p_full_name, '')), '');
  profile_id uuid;
begin
  if not public.hinkah_firebase_claims_ok() then
    raise exception 'A Hinkah Firebase session is required';
  end if;

  firebase_id := claims->>'sub';
  account_email := nullif(lower(coalesce(claims->>'email', '')), '');
  verified := coalesce(claims->>'email_verified', 'false') = 'true';
  is_guest := claims->'firebase'->>'sign_in_provider' = 'anonymous' or account_email is null;
  is_owner_admin := verified and account_email in ('lubna.bassamiyyah@gmail.com', 'hinkah.app@gmail.com');

  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is not null then
    update public.profiles
      set email = coalesce(account_email, email),
          full_name = case
            when new_name is not null and not is_guest and (full_name is null or full_name = 'زائر') then new_name
            else full_name end,
          role = case when is_owner_admin then 'admin' else role end,
          updated_at = now()
      where id = profile_id
        and (is_owner_admin
          or (account_email is not null and email is distinct from account_email)
          or (new_name is not null and not is_guest and (full_name is null or full_name = 'زائر')));
    return profile_id;
  end if;

  if verified and account_email is not null then
    select id into profile_id from public.profiles
    where firebase_uid is null and lower(email) = account_email
    order by created_at
    limit 1
    for update;
    if profile_id is not null then
      update public.profiles
        set firebase_uid = firebase_id, email = account_email,
            full_name = coalesce(new_name, full_name),
            role = case when is_owner_admin then 'admin' else role end,
            updated_at = now()
        where id = profile_id;
      return profile_id;
    end if;
  end if;

  insert into public.profiles (firebase_uid, email, full_name, role, is_banned)
  values (firebase_id, account_email, coalesce(new_name, case when is_guest then 'زائر' end),
          case when is_owner_admin then 'admin' else 'user' end, false)
  returning id into profile_id;
  return profile_id;
exception when unique_violation then
  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is null then raise; end if;
  return profile_id;
end;
$$;

-- 2. One-time claim codes for guest → existing account.
create table if not exists public.guest_claims (
  code uuid primary key default gen_random_uuid(),
  guest_profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.guest_claims enable row level security;
revoke all on public.guest_claims from anon, authenticated;

create or replace function public.create_guest_claim()
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  guest_id uuid := public.current_profile_id();
  new_code uuid;
begin
  if not public.hinkah_firebase_claims_ok()
    or coalesce(auth.jwt()->'firebase'->>'sign_in_provider', '') <> 'anonymous'
    or guest_id is null then
    return null;
  end if;
  delete from public.guest_claims where guest_profile_id = guest_id or created_at < now() - interval '1 hour';
  insert into public.guest_claims (guest_profile_id) values (guest_id) returning code into new_code;
  return new_code;
end;
$$;

-- Moves every row that points at the guest profile to the account, in every
-- table that exists in this database; rows that would duplicate one the
-- account already has are removed instead.
create or replace function public.claim_guest_contributions(p_code uuid)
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

  delete from public.guest_claims
  where code = p_code and created_at > now() - interval '1 hour'
  returning guest_profile_id into guest_id;
  if guest_id is null or guest_id = account_id then return 0; end if;

  for target in
    select c.table_name, c.column_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and (c.table_name, c.column_name) in (
        ('reviews', 'user_id'), ('review_replies', 'user_id'), ('saved_places', 'user_id'),
        ('review_reactions', 'user_id'), ('review_reply_reactions', 'user_id'),
        ('reports', 'reporter_id'), ('places', 'submitted_by'), ('favorites', 'user_id'),
        ('suggestions', 'user_id'), ('review_votes', 'user_id'), ('content_reports', 'user_id'))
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
  return moved;
end;
$$;

revoke all on function public.create_guest_claim() from public;
revoke all on function public.claim_guest_contributions(uuid) from public;
grant execute on function public.create_guest_claim() to anon, authenticated;
grant execute on function public.claim_guest_contributions(uuid) to anon, authenticated;

commit;
