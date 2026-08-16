-- Migration 5: Rename Encrypted Drops to Sealed Drops

ALTER TABLE public.stories
  RENAME COLUMN is_encrypted TO is_sealed;

ALTER TABLE public.stories
  RENAME COLUMN decrypt_threshold TO reveal_threshold;
