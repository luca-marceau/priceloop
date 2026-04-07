-- Replace simplified API key auth with real SAP Business One Service Layer credentials
ALTER TABLE pharmacies DROP COLUMN IF EXISTS sap_api_key;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_company_db text DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_username text DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_password text DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_last_sync_at timestamptz DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_session_id text DEFAULT NULL;

-- Add SAP item code to products for mapping back to SAP Items
ALTER TABLE products ADD COLUMN IF NOT EXISTS sap_item_code text DEFAULT NULL;
