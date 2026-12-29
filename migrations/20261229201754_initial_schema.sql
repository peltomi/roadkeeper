create schema if not exists private;

create table public.admins (
  user_id text primary key
);

create table public.settings (
  id               boolean primary key default true check (id),
  cooperative_name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0)
);

create table public.shareholders (
  id       bigint generated always as identity primary key,
  name     text not null check (length(name) between 1 and 200),
  property text not null default '' check (length(property) <= 200),
  units    numeric(10,2) not null check (units >= 0)
);

create table public.reports (
  id                   uuid primary key default gen_random_uuid(),
  description          text not null check (length(description) between 5 and 1000),
  lat                  double precision not null check (lat between -90 and 90),
  lng                  double precision not null check (lng between -180 and 180),
  photo                text check (
                         photo is null
                         or (length(photo) <= 300000 and photo like 'data:image/jpeg;base64,%')
                       ),
  status               text not null default 'new'
                         check (status in ('new', 'in_progress', 'fixed')),
  estimated_cost_cents integer check (estimated_cost_cents >= 0),
  created_at           timestamptz not null default now()
);

create index reports_created_idx on public.reports (created_at desc);

-- Is the caller an admin?
create function private.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (
    select 1 from public.admins where user_id = (select auth.uid())
  ) $$;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- The report form is public, so cap it before someone fills the free database.
create function private.limit_reports() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
begin
  if (select count(*) from public.reports) >= 500
     or (select count(*) from public.reports
         where created_at > now() - interval '1 day') >= 50 then
    raise exception 'Report limit reached. Please try again later.';
  end if;
  return new;
end $$;

create trigger limit_reports before insert on public.reports
  for each row execute function private.limit_reports();

-- Row-level security
alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.shareholders enable row level security;
alter table public.reports enable row level security;

create policy "admins_see_self" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.admins to authenticated;

create policy "settings_admin_select" on public.settings for select to authenticated
  using ((select private.is_admin()));
create policy "settings_admin_update" on public.settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, update on public.settings to authenticated;

create policy "shareholders_admin_select" on public.shareholders for select to authenticated
  using ((select private.is_admin()));
create policy "shareholders_admin_insert" on public.shareholders for insert to authenticated
  with check ((select private.is_admin()));
create policy "shareholders_admin_update" on public.shareholders for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "shareholders_admin_delete" on public.shareholders for delete to authenticated
  using ((select private.is_admin()));
grant select, insert, update, delete on public.shareholders to authenticated;

-- Anyone can send a report, but only these columns. Only admins can read them.
create policy "reports_public_insert" on public.reports for insert to anon, authenticated
  with check (status = 'new' and estimated_cost_cents is null);
create policy "reports_admin_select" on public.reports for select to authenticated
  using ((select private.is_admin()));
create policy "reports_admin_update" on public.reports for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "reports_admin_delete" on public.reports for delete to authenticated
  using ((select private.is_admin()));
grant insert (description, lat, lng, photo) on public.reports to anon, authenticated;
grant select, delete on public.reports to authenticated;
grant update (status, estimated_cost_cents) on public.reports to authenticated;

-- Demo data. All names and places are invented.
create function private.seed_demo() returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  delete from public.reports where true;
  delete from public.shareholders where true;
  delete from public.settings where true;

  insert into public.settings (cooperative_name, unit_price_cents)
  values ('Example Lake Road Cooperative', 450);

  insert into public.shareholders (name, property, units) values
    ('Alex Example',   'Pine Hill',     40),
    ('Sam Sample',     'Birch Farm',    35),
    ('Robin Demo',     'Lakeside',      30),
    ('Kim Placeholder','Old Mill',      25),
    ('Toni Tester',    'North Field',   25),
    ('Jamie Mock',     'Cottage One',   20),
    ('Casey Fiction',  'Cottage Two',   15),
    ('Charlie Dummy',  'Forest Plot',   10);

  insert into public.reports (description, lat, lng, status, estimated_cost_cents) values
    ('Culvert has collapsed and water runs over the road.', 62.6000, 23.6000, 'new', null),
    ('Deep potholes on the hill before the bridge.',        62.6040, 23.6080, 'in_progress', 120000),
    ('Fallen tree blocked half of the road.',               62.5970, 23.5930, 'fixed', 15000);
end $$;

create function public.reset_demo_data() returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  if not private.is_admin() then
    raise exception 'Not allowed';
  end if;
  perform private.seed_demo();
end $$;
grant execute on function public.reset_demo_data() to authenticated;

select private.seed_demo();
