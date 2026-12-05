-- =============================================================================
-- CipherCloud - Cloud Data Encryption & Security Simulator
-- Supabase PostgreSQL Schema
--
-- Note: Version 1 is a single-user educational demonstration.
-- All database and storage operations are performed exclusively by the Node.js
-- backend using the Supabase Service Role Key (never exposed to the browser).
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- Table: files
-- Stores metadata and cryptographic envelope fields for encrypted files.
-- Plaintext file bytes are NEVER stored in the database or storage.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_scope TEXT NOT NULL DEFAULT 'single-user-demo',
    original_filename TEXT NOT NULL,
    sanitized_filename TEXT NOT NULL,
    encrypted_path TEXT NOT NULL UNIQUE,
    file_size BIGINT NOT NULL CHECK (file_size >= 0),
    encrypted_size BIGINT NOT NULL CHECK (encrypted_size >= 0),
    mime_type TEXT NOT NULL,
    algorithm TEXT NOT NULL DEFAULT 'AES-256-GCM',
    iv TEXT NOT NULL,
    auth_tag TEXT NOT NULL,
    wrapped_key TEXT NOT NULL,
    encryption_duration_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    last_decryption_duration_ms DOUBLE PRECISION,
    decryption_count INTEGER NOT NULL DEFAULT 0 CHECK (decryption_count >= 0),
    status TEXT NOT NULL DEFAULT 'ENCRYPTED' CHECK (status IN ('ENCRYPTED', 'CORRUPTED', 'DELETED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast searching, filtering, and dashboard aggregation
CREATE INDEX IF NOT EXISTS idx_files_created_at ON public.files (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_status ON public.files (status);
CREATE INDEX IF NOT EXISTS idx_files_mime_type ON public.files (mime_type);
CREATE INDEX IF NOT EXISTS idx_files_owner_scope ON public.files (owner_scope);
CREATE INDEX IF NOT EXISTS idx_files_original_filename ON public.files (original_filename);

-- -----------------------------------------------------------------------------
-- Table: activities
-- Audit trail for uploads, encryptions, decryptions, deletions, and failures.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
    owner_scope TEXT NOT NULL DEFAULT 'single-user-demo',
    file_name TEXT NOT NULL,
    operation_type TEXT NOT NULL CHECK (
        operation_type IN ('UPLOAD', 'ENCRYPT', 'DECRYPT', 'DELETE', 'UPLOAD_FAILED', 'ENCRYPT_FAILED', 'DECRYPT_FAILED', 'DELETE_FAILED')
    ),
    status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED')),
    duration_ms DOUBLE PRECISION,
    details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for chronological audit log queries and filtering
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON public.activities (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_file_id ON public.activities (file_id);
CREATE INDEX IF NOT EXISTS idx_activities_operation_type ON public.activities (operation_type);
CREATE INDEX IF NOT EXISTS idx_activities_status ON public.activities (status);

-- -----------------------------------------------------------------------------
-- Automatic updated_at trigger for files table
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_files_updated_at ON public.files;
CREATE TRIGGER trg_files_updated_at
    BEFORE UPDATE ON public.files
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Enable RLS to deny anonymous/public client access via the Supabase anon key.
-- The Express backend uses the Service Role Key, which bypasses RLS safely
-- on the server side only.
-- -----------------------------------------------------------------------------
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

-- No public/anon policies are created intentionally so direct browser access
-- to tables with an anon key is blocked by default.

-- Grant explicit table privileges to service_role (required on newer Supabase projects)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.files TO service_role;
GRANT ALL ON TABLE public.activities TO service_role;

-- -----------------------------------------------------------------------------
-- Storage Bucket Reminder:
-- Create a PRIVATE bucket in Supabase Dashboard -> Storage:
--   Bucket name: ciphercloud-encrypted-files
--   Public bucket: OFF (Private)
-- -----------------------------------------------------------------------------
