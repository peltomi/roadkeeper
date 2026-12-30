# RoadKeeper: specification for version 1

Put this file in the repository root. The coding agent reads it before every task.

## Goal

A web app for one volunteer-run private road cooperative.

**Core story:** a resident reports road damage with a photo and a map location. The chair adds a cost estimate and immediately sees what the repair would cost each shareholder.

## Rules for the agent

- Use the `aws-amplify` skill and the new Amplify (Gen 3): `aws amplifygen3 ...`. Do not use Gen 2 (`ampx`, `amplify/backend.ts`, AppSync, DynamoDB).
- Stay on the free Basic plan. Do not add S3, Lambda, paid services or upgrades without asking.
- Build only what is listed under "In scope". Ask before adding features or libraries.
- UI language: English. Use only invented names and data. Never use real shareholder data.
- Never commit secrets, `.secrets/`, `amplify.local.json` or `.env*`.
- Never edit a migration that has been applied. Write a new one.
- Ask before deploying to production and before any delete or reset command.
- Never turn off row-level security to fix a permission error.

## Stack

- Next.js (App Router), TypeScript, Tailwind CSS
- Amplify backend: PostgreSQL, Auth (email and password), Data API
- `@aws-amplifygen3/backend-client-js` as the client SDK
- Leaflet with OpenStreetMap tiles. Keep the "© OpenStreetMap contributors" attribution visible.
- Vitest for the fee calculation

## In scope

### 1. `/` Landing page
One sentence on what the app does, and two buttons: "Report road damage" and "Chair sign-in".

### 2. `/report` Damage report, no sign-in
- Description, required, 5 to 1000 characters
- Location: "Use my location" button, or tap on the map. Both must work, because people can refuse location access.
- Photo, optional. Resize in the browser to at most 1280 px on the long side, encode as JPEG, and lower the quality until the data URL is at most 300,000 characters. Drawing through a canvas also removes the EXIF data.
- Note under the photo field: "Please avoid faces and licence plates."
- Clear confirmation after sending. If sending fails, keep everything the user entered.
- Signed-out visitors can insert reports but cannot read them. Insert without asking for the row back, otherwise the request fails.

### 3. `/login` Chair sign-in
Email and password. No sign-up page. A signed-in user who is not in `admins` sees "No access".

### 4. `/admin/reports` Reports
- List and map of reports, filter by status: New, In progress, Fixed
- Report view: photo, map, status, cost estimate in euros
- **Cost impact:** as the chair types an estimate, show the extra cost per unit and a table with each shareholder's share

### 5. `/admin/shareholders` Shareholders
Add, edit and delete: name, property, road units.

### 6. `/admin/fees` Annual fees
- Unit price, editable
- Table: shareholder, units, annual fee. Total at the bottom.

### 7. "Reset demo data" button in the admin area
Asks for confirmation, then calls the `reset_demo_data` function.

## Out of scope

Invoicing, email, calculating road units, several cooperatives, meetings, native mobile apps, translations.

## Fee calculation

Calculate in integer cents in `lib/fees.ts`, as pure functions.

- **Annual fee** = units x unit price, rounded to the nearest cent
- **Repair share** = repair cost x shareholder's units / total units
- The repair shares must add up exactly to the repair cost. Round every share down, then give the remaining cents one at a time to the largest remainders.
- If total units are 0, show a message instead of dividing.

**Test cases, using the demo data (200 units in total):**

| Case | Expected |
|---|---|
| Unit price 4.50 EUR, 40 units | 180.00 EUR |
| Unit price 4.50 EUR, all shareholders | 900.00 EUR |
| Repair 1200.00 EUR, extra per unit | 6.00 EUR |
| Repair 1200.00 EUR, 40 units | 240.00 EUR |
| Repair 100.00 EUR, three shareholders with 1 unit each | 33.34 + 33.33 + 33.33 EUR |

## Database

Create the migration with `aws amplifygen3 local migration create --description "initial schema"` and put this SQL in it.

```sql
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

-- Demo data. All names and places are invented. The repository ships the Finnish
-- version as a second migration (create or replace function, then run it);
-- the first migration is already applied and is not edited. Report locations
-- lie on Ylemmäisentie, a rural road near Juuka, about 400 m apart.
create function private.seed_demo() returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  delete from public.reports where true;
  delete from public.shareholders where true;
  delete from public.settings where true;

  insert into public.settings (cooperative_name, unit_price_cents)
  values ('Esimerkkijärven tiekunta', 450);

  insert into public.shareholders (name, property, units) values
    ('Matti Esimerkki',    'Mäntymäki',    40),
    ('Liisa Malliikas',    'Koivuranta',   35),
    ('Pekka Demonen',      'Järvenpää',    30),
    ('Anna Kuvitteellinen','Vanhamylly',   25),
    ('Ville Testinen',     'Pohjoispelto', 25),
    ('Sanna Keksitty',     'Mökki 1',      20),
    ('Jari Näytteinen',    'Mökki 2',      15),
    ('Outi Olematon',      'Metsäpalsta',  10);

  insert into public.reports (description, lat, lng, status, estimated_cost_cents) values
    ('Culvert has collapsed and water runs over the road.', 63.2775, 29.1604, 'new', null),
    ('Deep potholes on the hill before the bridge.',        63.2749, 29.1564, 'in_progress', 120000),
    ('Fallen tree blocked half of the road.',               63.2747, 29.1492, 'fixed', 15000);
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
```

## Access tests

Run these through the Data API, not with `aws amplifygen3 db`, because that role bypasses the policies.

| Caller | Action | Expected |
|---|---|---|
| Signed out | Insert a report | Works |
| Signed out | Insert a report with `status` or `estimated_cost_cents` | Refused |
| Signed out | Read reports, shareholders or settings | Refused |
| Signed in, not admin | Read reports, shareholders or settings | Empty list |
| Signed in, not admin | Call `reset_demo_data` | Refused |
| Admin | Everything in the admin area | Works |

Also run `aws amplifygen3 db lint --env preview --level error`.

## Done means

- Works at a public production URL on a phone and a computer
- Every page has loading, empty and error states
- Fee tests and access tests pass
- Form fields have labels, and everything works with a keyboard
- README lets a stranger run the app
