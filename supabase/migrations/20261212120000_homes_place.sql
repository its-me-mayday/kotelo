alter table public.homes
  add column latitude numeric(9, 6),
  add column longitude numeric(9, 6),
  add column place_ref text,
  add constraint homes_place_check check (
    (latitude is null and longitude is null and place_ref is null)
    or (
      latitude is not null
      and longitude is not null
      and place_ref is not null
      and latitude between -90 and 90
      and longitude between -180 and 180
      and char_length(place_ref) <= 80
    )
  );

grant insert (latitude, longitude, place_ref) on public.homes to authenticated;
grant update (latitude, longitude, place_ref) on public.homes to authenticated;
