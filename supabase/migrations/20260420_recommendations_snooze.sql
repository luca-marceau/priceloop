-- Add snooze support to recommendations.
-- When a user "snoozes" a reco, we do NOT change its status — we set
-- snoozed_until in the future, which filters the reco out of the active
-- view while preserving audit trail and preventing duplicate generation.

alter table recommendations
  add column if not exists snoozed_until timestamptz;

-- Partial index so the filter in the actions page query stays cheap.
create index if not exists recommendations_active_not_snoozed_idx
  on recommendations (pharmacy_id, category, severity)
  where status = 'active' and (snoozed_until is null or snoozed_until < now());
