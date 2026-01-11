-- Add OOC (out-of-character) tracking fields to parties table
ALTER TABLE public.parties
ADD COLUMN discord_username TEXT,
ADD COLUMN discord_id TEXT,
ADD COLUMN ooc_notes TEXT;