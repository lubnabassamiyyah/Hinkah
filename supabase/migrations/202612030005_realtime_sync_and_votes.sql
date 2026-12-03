begin;

-- Persist review and reply reactions while keeping voter identities private.
alter table public.reviews
  add column if not exists helpful_count integer not null default 0,
  add column if not exists unhelpful_count integer not null default 0;

alter table public.review_replies
  add column if not exists helpful_count integer not null default 0,
  add column if not exists unhelpful_count integer not null default 0;

create table if not exists public.review_reply_reactions (
  reply_id uuid not null references public.review_replies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction public.reaction_type not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

alter table public.review_reply_reactions enable row level security;
revoke all on public.review_reply_reactions from anon, authenticated;

create or replace function public.refresh_review_reaction_counts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_review_id uuid;
begin
  if tg_op = 'DELETE' then target_review_id := old.review_id;
  else target_review_id := new.review_id; end if;
  update public.reviews r
  set helpful_count = (select count(*)::integer from public.review_reactions v where v.review_id = target_review_id and v.reaction = 'like'),
      unhelpful_count = (select count(*)::integer from public.review_reactions v where v.review_id = target_review_id and v.reaction = 'dislike')
  where r.id = target_review_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists refresh_review_reaction_counts on public.review_reactions;
create trigger refresh_review_reaction_counts
after insert or update or delete on public.review_reactions
for each row execute function public.refresh_review_reaction_counts();

create or replace function public.refresh_reply_reaction_counts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_reply_id uuid;
begin
  if tg_op = 'DELETE' then target_reply_id := old.reply_id;
  else target_reply_id := new.reply_id; end if;
  update public.review_replies r
  set helpful_count = (select count(*)::integer from public.review_reply_reactions v where v.reply_id = target_reply_id and v.reaction = 'like'),
      unhelpful_count = (select count(*)::integer from public.review_reply_reactions v where v.reply_id = target_reply_id and v.reaction = 'dislike')
  where r.id = target_reply_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists refresh_reply_reaction_counts on public.review_reply_reactions;
create trigger refresh_reply_reaction_counts
after insert or update or delete on public.review_reply_reactions
for each row execute function public.refresh_reply_reaction_counts();

update public.reviews r
set helpful_count = (select count(*)::integer from public.review_reactions v where v.review_id = r.id and v.reaction = 'like'),
    unhelpful_count = (select count(*)::integer from public.review_reactions v where v.review_id = r.id and v.reaction = 'dislike');

update public.review_replies r
set helpful_count = (select count(*)::integer from public.review_reply_reactions v where v.reply_id = r.id and v.reaction = 'like'),
    unhelpful_count = (select count(*)::integer from public.review_reply_reactions v where v.reply_id = r.id and v.reaction = 'dislike');

create or replace function public.get_public_vote_summary()
returns table(target_type text, target_id uuid, likes integer, dislikes integer, my_vote smallint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select 'review'::text, r.id, r.helpful_count, r.unhelpful_count,
         case when v.reaction = 'like' then 1::smallint when v.reaction = 'dislike' then -1::smallint else null::smallint end
  from public.reviews r join public.places p on p.id = r.place_id
  left join public.review_reactions v on v.review_id = r.id and v.user_id = public.current_profile_id()
  where not r.is_hidden and p.status = 'approved' and not p.is_hidden
  union all
  select 'reply'::text, rr.id, rr.helpful_count, rr.unhelpful_count,
         case when rv.reaction = 'like' then 1::smallint when rv.reaction = 'dislike' then -1::smallint else null::smallint end
  from public.review_replies rr
  join public.reviews r on r.id = rr.review_id
  left join public.review_reply_reactions rv on rv.reply_id = rr.id and rv.user_id = public.current_profile_id()
  join public.places p on p.id = r.place_id
  where not r.is_hidden and not rr.is_hidden and p.status = 'approved' and not p.is_hidden;
$$;

create or replace function public.cast_review_vote(p_review_id uuid, p_vote smallint)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  profile_id uuid := public.current_profile_id();
  claims jsonb := auth.jwt();
begin
  if claims->>'iss' <> 'https://securetoken.google.com/hinkah-58756'
    or claims->>'aud' <> 'hinkah-58756'
    or claims->>'email_verified' <> 'true'
    or profile_id is null then
    raise exception 'سجّل الدخول بحساب حنكة موثّق للتفاعل.';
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
  claims jsonb := auth.jwt();
begin
  if claims->>'iss' <> 'https://securetoken.google.com/hinkah-58756'
    or claims->>'aud' <> 'hinkah-58756'
    or claims->>'email_verified' <> 'true'
    or profile_id is null then
    raise exception 'سجّل الدخول بحساب حنكة موثّق للتفاعل.';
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

revoke all on function public.get_public_vote_summary() from public;
revoke all on function public.cast_review_vote(uuid, smallint) from public;
revoke all on function public.cast_reply_vote(uuid, smallint) from public;
grant execute on function public.get_public_vote_summary() to anon, authenticated;
grant execute on function public.cast_review_vote(uuid, smallint) to anon, authenticated;
grant execute on function public.cast_reply_vote(uuid, smallint) to anon, authenticated;

-- Publish only content changes; vote rows remain private while count updates
-- flow through the public review/reply rows.
do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['places', 'reviews', 'review_replies', 'reports'] loop
      if to_regclass(format('public.%I', table_name)) is not null
        and not exists (
          select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
        ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;

commit;
