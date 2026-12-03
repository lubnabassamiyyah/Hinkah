-- Let users manage only their own contributions. Approved places are archived
-- so existing ratings and favorites remain referentially intact.

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'places'
      and policyname = 'Place owners read their own submissions'
  ) then
    create policy "Place owners read their own submissions"
      on public.places for select to authenticated
      using (submitted_by = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'places'
      and policyname = 'Place owners delete pending submissions'
  ) then
    create policy "Place owners delete pending submissions"
      on public.places for delete to authenticated
      using (submitted_by = auth.uid() and status in ('pending', 'rejected'));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'places'
      and policyname = 'Place owners archive approved submissions'
  ) then
    create policy "Place owners archive approved submissions"
      on public.places for update to authenticated
      using (submitted_by = auth.uid() and status = 'approved')
      with check (submitted_by = auth.uid() and status = 'archived' and is_hidden);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'places'
      and policyname = 'Place owners resubmit edited submissions'
  ) then
    create policy "Place owners resubmit edited submissions"
      on public.places for update to authenticated
      using (submitted_by = auth.uid())
      with check (submitted_by = auth.uid() and status = 'pending' and not is_hidden);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reviews'
      and policyname = 'Users delete own reviews'
  ) then
    create policy "Users delete own reviews"
      on public.reviews for delete to authenticated
      using (user_id = auth.uid());
  end if;
end;
$$;

grant select (id, name, building, location_details, status, submitted_by)
  on public.places to authenticated;
grant delete on public.places, public.reviews to authenticated;
grant update (status, is_hidden) on public.places to authenticated;
grant update (name, description, category_id, campus_id, building, floor, location_details, directions)
  on public.places to authenticated;
