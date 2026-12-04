-- 011_candidate_padron_and_photo.sql
-- Vincula candidatos al padrón electoral (mock_citizens) y habilita foto en Supabase Storage.

ALTER TABLE candidates
  ADD COLUMN IF NOT EXISTS citizen_ci VARCHAR(20) REFERENCES mock_citizens(ci) ON DELETE SET NULL;

ALTER TABLE candidates
  ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_candidates_citizen_ci_unique
  ON candidates(citizen_ci)
  WHERE citizen_ci IS NOT NULL;

-- Bucket público en Supabase Storage para fotografías de candidatos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'candidate-images',
  'candidate-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read candidate images" ON storage.objects;
CREATE POLICY "Public read candidate images" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'candidate-images');

DROP POLICY IF EXISTS "Anon upload candidate images" ON storage.objects;
CREATE POLICY "Anon upload candidate images" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'candidate-images');

DROP POLICY IF EXISTS "Anon update candidate images" ON storage.objects;
CREATE POLICY "Anon update candidate images" ON storage.objects
  FOR UPDATE TO anon, authenticated
  USING (bucket_id = 'candidate-images')
  WITH CHECK (bucket_id = 'candidate-images');

DROP POLICY IF EXISTS "Anon delete candidate images" ON storage.objects;
CREATE POLICY "Anon delete candidate images" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'candidate-images');
