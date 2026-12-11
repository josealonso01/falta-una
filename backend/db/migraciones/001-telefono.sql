-- Migration 1: WhatsApp number of each player (optional).
-- For a database that already has data (Neon): run this once in the SQL Editor.
-- It only ADDS a column: nothing existing is deleted. "IF NOT EXISTS" makes it safe
-- to run twice. (schema.sql already includes it, for new databases.)
-- Saved as 10 digits, area code + number, without 0 or 15 (e.g. 2494123456).
ALTER TABLE usuarias ADD COLUMN IF NOT EXISTS telefono TEXT CHECK (telefono ~ '^[0-9]{10}$');
