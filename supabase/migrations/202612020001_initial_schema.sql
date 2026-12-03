create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.create_profile_for_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.create_profile_for_user();

insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '') from auth.users
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create table if not exists public.places (
  id text primary key,
  name text not null,
  category text not null,
  branch text not null,
  building text not null,
  access text not null default '',
  price_level smallint not null default 1 check (price_level between 1 and 3),
  description text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  overall smallint not null check (overall between 1 and 10),
  tags text[] not null default '{}',
  body text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (place_id, user_id)
);

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  branch text not null,
  area text not null,
  building text not null,
  floor text not null default '',
  access text not null,
  description text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'needs_edit', 'rejected')),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id text not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create table if not exists public.review_replies (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.review_votes (
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  reply_id uuid references public.review_replies(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  check ((review_id is null) <> (reply_id is null))
);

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

create index if not exists reviews_place_status_idx on public.reviews (place_id, status);
create index if not exists suggestions_user_created_idx on public.suggestions (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.reviews enable row level security;
alter table public.suggestions enable row level security;
alter table public.favorites enable row level security;
alter table public.review_replies enable row level security;
alter table public.review_votes enable row level security;
alter table public.content_reports enable row level security;
alter table public.ux_friction_logs enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.places, public.reviews, public.suggestions, public.favorites, public.review_replies, public.review_votes, public.content_reports to authenticated;
grant select on public.places, public.reviews, public.review_replies to anon;

create policy "profiles are readable by their owner" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles are editable by their owner" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = 'user');
create policy "approved places are public" on public.places for select to anon, authenticated using (status = 'approved' or public.is_admin());
create policy "admins manage places" on public.places for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "approved reviews are public" on public.reviews for select to anon, authenticated using (status = 'approved' or user_id = auth.uid() or public.is_admin());
create policy "users submit own reviews" on public.reviews for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "admins update reviews" on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete reviews" on public.reviews for delete to authenticated using (public.is_admin());
create policy "users read own suggestions" on public.suggestions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "users submit own suggestions" on public.suggestions for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "admins manage suggestions" on public.suggestions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "users manage own favorites" on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "approved review replies are public" on public.review_replies for select to anon, authenticated using (exists (select 1 from public.reviews r where r.id = review_id and r.status = 'approved') or user_id = auth.uid() or public.is_admin());
create policy "users add own replies" on public.review_replies for insert to authenticated with check (user_id = auth.uid());
create policy "users manage own votes" on public.review_votes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "users submit reports" on public.content_reports for insert to authenticated with check (user_id = auth.uid());
create policy "admins read reports" on public.content_reports for select to authenticated using (public.is_admin());
create policy "clients submit minimal friction logs" on public.ux_friction_logs for insert to anon, authenticated with check (true);
create policy "admins read friction logs" on public.ux_friction_logs for select to authenticated using (public.is_admin());

grant insert on public.ux_friction_logs to anon, authenticated;
grant select on public.ux_friction_logs to authenticated;

insert into public.places (id, name, category, branch, building, access, price_level, description, status)
values
  ('barnz', 'بارنز', 'مقهى', 'الزاهر', 'أمام بوابة الجوهرة', 'قريب من بوابة الجوهرة الرئيسية', 2, 'قهوة مختصة ومكان هادئ، وينصح بالزيارة في غير أوقات الذروة.', 'approved'),
  ('mqahi-alsahah', 'مقهى الساحة', 'مقهى', 'الزاهر', 'الساحة الخارجية', 'في الساحة الخارجية أمام مبنى الجامعة', 2, 'القهوة لذيذة والمكان نظيف والتعامل سريع. أنصح بزيارته صباحاً.', 'approved'),
  ('yor-meel', 'يور ميل', 'مطعم', 'العبادية', 'داخل الجامعة', 'يحدد الموقع التفصيلي لاحقاً', 1, 'مطعم داخل الجامعة.', 'approved'),
  ('wahj-library', 'مكتبة وهج', 'خدمات جامعية', 'الزاهر', 'مبنى ط', 'الدور الأرضي، أمام بوابة الجوهرة', 1, 'خدمات مكتبية وطباعة.', 'approved'),
  ('onss', 'ONSS', 'خدمات جامعية', 'الزاهر', 'داخل الجامعة', 'حسب وصف المستخدم', 1, 'خدمات جامعية وأنشطة وفعاليات.', 'approved')
on conflict (id) do nothing;
