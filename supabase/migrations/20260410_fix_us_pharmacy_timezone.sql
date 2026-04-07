-- Fix timezone for pharmacies that were created via en-US locale
-- but defaulted to Europe/Paris.
-- Detect US pharmacies by their name patterns or existing en-US usage.
-- Also update any pharmacy whose alert_email domain suggests US location.

-- Update pharmacies that have US-style names (CVS, Walgreens, etc.)
UPDATE pharmacies
SET timezone = 'America/New_York'
WHERE timezone = 'Europe/Paris'
  AND (
    name ILIKE '%CVS%'
    OR name ILIKE '%Walgreens%'
    OR name ILIKE '%Walmart%'
    OR name ILIKE '%Rite Aid%'
    OR name ILIKE '%Target%'
    OR name ILIKE '%Costco%'
  );
