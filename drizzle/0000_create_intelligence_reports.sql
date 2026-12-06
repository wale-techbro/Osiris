CREATE TABLE IF NOT EXISTS intelligence_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'complete'
    CHECK (status IN ('complete', 'partial')),
  report jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
