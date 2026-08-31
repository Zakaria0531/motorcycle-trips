-- Caches the ride's weather-at-start-time (fetched once from Open-Meteo,
-- see app/api/weather/route.ts) so it's never re-fetched on later views.
-- Null until fetched, or if the fetch failed/had no coverage for this
-- ride's date and location.
alter table public.rides add column if not exists weather jsonb;
