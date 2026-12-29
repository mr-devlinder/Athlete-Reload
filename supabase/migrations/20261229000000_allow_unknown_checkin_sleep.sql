-- Sleep can be skipped, and is not asked again for a second event on the same day.
-- Store that as unknown instead of rejecting the check-in or inventing a value.
alter table public.check_ins
  alter column sleep drop not null,
  alter column sleep_quality drop not null,
  alter column sleep_quality drop default;
