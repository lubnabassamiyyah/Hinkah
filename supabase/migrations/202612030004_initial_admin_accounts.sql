-- Grant admin to the two owner-controlled, verified email accounts and keep
-- that role when Firebase creates or reconnects their UUID profile rows.
begin;

update public.profiles
set role = 'admin', updated_at = now()
where lower(email) in ('lubna.bassamiyyah@gmail.com', 'hinkah.app@gmail.com')
  and role <> 'admin';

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
  is_owner_admin boolean;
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
  is_owner_admin := account_email in ('lubna.bassamiyyah@gmail.com', 'hinkah.app@gmail.com');

  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is not null then
    if is_owner_admin then
      update public.profiles
      set role = 'admin', email = account_email, updated_at = now()
      where id = profile_id;
    end if;
    return profile_id;
  end if;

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
          role = case when is_owner_admin then 'admin' else role end,
          updated_at = now()
      where id = profile_id;
    return profile_id;
  end if;

  insert into public.profiles (firebase_uid, email, full_name, role, is_banned)
  values (
    firebase_id,
    account_email,
    nullif(trim(p_full_name), ''),
    case when is_owner_admin then 'admin' else 'user' end,
    false
  )
  returning id into profile_id;
  return profile_id;
exception when unique_violation then
  select id into profile_id from public.profiles where firebase_uid = firebase_id;
  if profile_id is null then raise; end if;
  return profile_id;
end;
$$;

commit;
