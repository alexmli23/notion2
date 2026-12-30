-- Removes bios and locations. Display names and profile pictures stay.
alter table public.profiles
  drop column if exists bio,
  drop column if exists location;
