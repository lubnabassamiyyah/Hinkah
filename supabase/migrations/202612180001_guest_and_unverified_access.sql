-- Phase 4 usability fix: let students use Hinkah without an e-mail verification
-- step, and as guests (Firebase Anonymous Auth), after testers reported that the
-- verification and reset e-mails blocked or delayed their tasks.
--
-- Safety rules kept:
--   * Only tokens issued for the hinkah-58756 Firebase project are accepted.
--   * An old profile is linked by e-mail ONLY when Firebase says the e-mail is verified,
--     so nobody can take over an existing profile by typing someone else's address.
--   * The admin role is granted ONLY to the two owner accounts AND only when verified.
begin;

create or replace function public.hinkah_firebase_claims_ok()
returns boolean
language sql
stable
set search_path = public, auth, pg_temp
as $$
  select auth.jwt()->>'iss' = 'https://securetoken.google.com/hinkah-58756'
     and auth.jwt()->>'aud' = 'hinkah-58756'
     and coalesce(auth.jwt()->>'sub', '') <> '';
$$;

create or replace function public.current_profile_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  result_id uuid;
begin
  if public.hinkah_firebase_claims_ok() then
    select id into result_id from public.profiles where firebase_uid = auth.jwt()->>'sub';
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
  verified boolean;
  is_guest boolean;
  is_owner_admin boolean;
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
          role = case when is_owner_admin then 'admin' else role end,
          updated_at = now()
      where id = profile_id and (is_owner_admin or (account_email is not null and email is distinct from account_email));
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
        set firebase_uid = firebase_id,
            email = account_email,
            full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
            role = case when is_owner_admin then 'admin' else role end,
            updated_at = now()
        where id = profile_id;
      return profile_id;
    end if;
  end if;

  insert into public.profiles (firebase_uid, email, full_name, role, is_banned)
  values (
    firebase_id,
    account_email,
    coalesce(nullif(trim(p_full_name), ''), case when is_guest then 'زائر' end),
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

grant execute on function public.hinkah_firebase_claims_ok() to anon, authenticated;
grant execute on function public.current_profile_id() to anon, authenticated;
grant execute on function public.ensure_firebase_profile(text) to anon, authenticated;

create or replace function public.cast_review_vote(p_review_id uuid, p_vote smallint)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  profile_id uuid := public.current_profile_id();
begin
  if not public.hinkah_firebase_claims_ok() or profile_id is null then
    raise exception 'افتح حنكة من جديد ثم حاول التفاعل.';
  end if;
  if p_vote is null or p_vote not in (-1, 0, 1) then raise exception 'قيمة التفاعل غير صالحة.'; end if;
  if not exists (select 1 from public.reviews r join public.places p on p.id = r.place_id where r.id = p_review_id and not r.is_hidden and p.status = 'approved' and not p.is_hidden) then
    raise exception 'هذا التقييم غير متاح للتفاعل.';
  end if;
  if p_vote = 0 then
    delete from public.review_reactions where review_id = p_review_id and user_id = profile_id;
  else
    insert into public.review_reactions (review_id, user_id, reaction)
    values (p_review_id, profile_id, case when p_vote = 1 then 'like'::public.reaction_type else 'dislike'::public.reaction_type end)
    on conflict (review_id, user_id) do update set reaction = excluded.reaction, updated_at = now();
  end if;
end;
$$;

create or replace function public.cast_reply_vote(p_reply_id uuid, p_vote smallint)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  profile_id uuid := public.current_profile_id();
begin
  if not public.hinkah_firebase_claims_ok() or profile_id is null then
    raise exception 'افتح حنكة من جديد ثم حاول التفاعل.';
  end if;
  if p_vote is null or p_vote not in (-1, 0, 1) then raise exception 'قيمة التفاعل غير صالحة.'; end if;
  if not exists (
    select 1 from public.review_replies rr
    join public.reviews r on r.id = rr.review_id
    join public.places p on p.id = r.place_id
    where rr.id = p_reply_id and not rr.is_hidden and not r.is_hidden and p.status = 'approved' and not p.is_hidden
  ) then raise exception 'هذا الرد غير متاح للتفاعل.'; end if;
  if p_vote = 0 then
    delete from public.review_reply_reactions where reply_id = p_reply_id and user_id = profile_id;
  else
    insert into public.review_reply_reactions (reply_id, user_id, reaction)
    values (p_reply_id, profile_id, case when p_vote = 1 then 'like'::public.reaction_type else 'dislike'::public.reaction_type end)
    on conflict (reply_id, user_id) do update set reaction = excluded.reaction, updated_at = now();
  end if;
end;
$$;

revoke all on function public.cast_review_vote(uuid, smallint) from public;
revoke all on function public.cast_reply_vote(uuid, smallint) from public;
grant execute on function public.cast_review_vote(uuid, smallint) to anon, authenticated;
grant execute on function public.cast_reply_vote(uuid, smallint) to anon, authenticated;

-- Place images: same folder-per-Firebase-UID rule, without the verified-e-mail requirement.
drop policy if exists "Readers can view approved Hinkah place images" on storage.objects;
drop policy if exists "Users upload own Hinkah place images" on storage.objects;
drop policy if exists "Users delete own Hinkah place images" on storage.objects;

create policy "Readers can view approved Hinkah place images"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'place-images'
    and (
      (storage.foldername(name))[1] = case
        when public.hinkah_firebase_claims_ok() then auth.jwt()->>'sub'
        else (select auth.uid())::text
      end
      or exists (select 1 from public.places p where p.image_path = name and p.status = 'approved' and not p.is_hidden)
      or public.is_admin()
    )
  );

create policy "Users upload own Hinkah place images"
  on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'place-images'
    and public.hinkah_firebase_claims_ok()
    and (storage.foldername(name))[1] = auth.jwt()->>'sub'
  );

create policy "Users delete own Hinkah place images"
  on storage.objects for delete to anon, authenticated
  using (
    bucket_id = 'place-images'
    and public.hinkah_firebase_claims_ok()
    and (storage.foldername(name))[1] = auth.jwt()->>'sub'
  );

commit;
