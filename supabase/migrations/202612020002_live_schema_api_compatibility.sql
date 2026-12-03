-- Add the Phase 3 telemetry table and the least privileges needed by the
-- frontend against the existing production schema. Existing RLS policies
-- remain the source of row-level access decisions.

alter table public.reviews
  add column if not exists tags text[] not null default '{}';

create table if not exists public.ux_friction_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  task_id text not null check (task_id in ('login', 'register', 'review', 'place_suggestion')),
  field_key text not null check (field_key ~ '^[A-Za-z0-9_.:-]{1,80}$'),
  reason text not null check (reason in ('prolonged_dwell', 'repeated_errors')),
  dwell_ms integer check (dwell_ms between 0 and 600000),
  error_count smallint not null default 0 check (error_count between 0 and 100),
  created_at timestamptz not null default now()
);

alter table public.ux_friction_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ux_friction_logs'
      and policyname = 'Clients submit minimal friction logs'
  ) then
    create policy "Clients submit minimal friction logs"
      on public.ux_friction_logs for insert to anon, authenticated
      with check (true);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ux_friction_logs'
      and policyname = 'Admins read friction logs'
  ) then
    create policy "Admins read friction logs"
      on public.ux_friction_logs for select to authenticated
      using (public.is_admin());
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'places'
      and policyname = 'Place owners read their pending places'
  ) then
    create policy "Place owners read their pending places"
      on public.places for select to authenticated
      using (submitted_by = auth.uid() and status = 'pending');
  end if;
end;
$$;

-- Public reads are limited by existing RLS policies and column grants.
grant select (id, name, description, category_id, campus_id, building, floor, location_details, directions, image_url, status, is_hidden, submitted_by, created_at)
  on public.places to anon, authenticated;
grant select (id, name, is_active) on public.place_categories to anon, authenticated;
grant select (id, name, is_active) on public.campuses to anon, authenticated;
grant select (id, full_name) on public.profiles to anon, authenticated;
grant select (id, place_id, user_id, rating, content, tags, is_hidden, created_at)
  on public.reviews to anon, authenticated;
grant select (id, review_id, user_id, content, is_hidden, created_at)
  on public.review_replies to anon, authenticated;

-- Authenticated writes stay subject to the existing owner/admin RLS policies.
grant insert (name, description, category_id, campus_id, building, floor, location_details, directions, submitted_by, status, is_hidden)
  on public.places to authenticated;
grant update (status, approved_by, approved_at, is_hidden, rejection_reason)
  on public.places to authenticated;
grant insert (place_id, user_id, rating, content, tags, is_hidden)
  on public.reviews to authenticated;
grant update (is_hidden, hidden_reason) on public.reviews to authenticated;
grant insert (review_id, user_id, content, is_hidden)
  on public.review_replies to authenticated;
grant select (user_id, place_id), insert (user_id, place_id), delete
  on public.saved_places to authenticated;
grant select (id, reporter_id, reason, details, review_id, reply_id, created_at, status)
  on public.reports to authenticated;
grant insert (reporter_id, target_type, review_id, reply_id, reason, details)
  on public.reports to authenticated;

grant insert on public.ux_friction_logs to anon, authenticated;
grant select on public.ux_friction_logs to authenticated;
