-- User-chosen rename support for cloud-saved rides, mirroring the
-- existing customName field guest/localStorage rides already have.
-- Nullable: null means "no custom name, use the derived filename/date
-- label" — same fallback behavior already used for legacy rides with no
-- stored filename.
alter table public.rides add column if not exists display_name text;
