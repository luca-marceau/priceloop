-- Add SAP integration and product import tracking columns
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_connected boolean NOT NULL DEFAULT false;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_host text DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS sap_api_key text DEFAULT NULL;
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS products_imported boolean NOT NULL DEFAULT false;
