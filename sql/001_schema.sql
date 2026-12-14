-- Estrutura do catálogo AMME SHOES (já aplicada no Supabase bancoCalcados).
-- Para recriar em outro projeto: cole no SQL Editor e execute.
-- Depois crie o bucket privado "tenis" em Storage > New bucket.

CREATE TABLE public.modelos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  drive_file_id text NOT NULL UNIQUE,
  filename text NOT NULL,
  size_number smallint NOT NULL,
  storage_path text NOT NULL,
  mime_type text,
  file_size bigint,
  drive_modified_time timestamptz,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT modelos_size_range CHECK (size_number BETWEEN 34 AND 47)
);
CREATE INDEX modelos_size_idx ON public.modelos (size_number, created_at DESC);
GRANT ALL ON public.modelos TO service_role;
ALTER TABLE public.modelos ENABLE ROW LEVEL SECURITY;
-- Tabela legada: sem acesso de visitantes; o catálogo usa o serviço de publicação de fotos.

CREATE TABLE public.sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',  -- running | success | partial | failed
  files_found integer NOT NULL DEFAULT 0,
  files_added integer NOT NULL DEFAULT 0,
  files_updated integer NOT NULL DEFAULT 0,
  files_removed integer NOT NULL DEFAULT 0,
  errors_count integer NOT NULL DEFAULT 0,
  error_message text
);
CREATE INDEX sync_runs_started_idx ON public.sync_runs (started_at DESC);
GRANT ALL ON public.sync_runs TO service_role;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
-- Sem políticas: histórico visível apenas no painel do Supabase / service_role.

-- Bucket privado sem políticas de leitura direta para visitantes.
-- O servidor publica somente imagens nas pastas 34..47 com links temporários.
