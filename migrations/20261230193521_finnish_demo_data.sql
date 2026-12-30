create or replace function private.seed_demo() returns void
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

  -- Locations: Ylemmäisentie, a rural road near Juuka, about 400 m apart.
  insert into public.reports (description, lat, lng, status, estimated_cost_cents) values
    ('Culvert has collapsed and water runs over the road.', 63.2775, 29.1604, 'new', null),
    ('Deep potholes on the hill before the bridge.',        63.2749, 29.1564, 'in_progress', 120000),
    ('Fallen tree blocked half of the road.',               63.2747, 29.1492, 'fixed', 15000);
end $$;

select private.seed_demo();
