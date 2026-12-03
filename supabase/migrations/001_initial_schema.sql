-- ============================================================================
-- Cholen Cha Khai (চলেন চা খাই) — Initial PostgreSQL + PostGIS Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. TEA STALLS
CREATE TABLE IF NOT EXISTS public.tea_stalls (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 140),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 1500),
  district TEXT NOT NULL CHECK (char_length(trim(district)) BETWEEN 2 AND 80),
  upazila TEXT NOT NULL CHECK (char_length(trim(upazila)) BETWEEN 2 AND 100),
  address TEXT NOT NULL CHECK (char_length(trim(address)) BETWEEN 3 AND 400),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN 20.34 AND 26.65),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN 88.00 AND 92.69),
  location GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::GEOGRAPHY
  ) STORED,
  tea_price INTEGER CHECK (tea_price IS NULL OR (tea_price >= 1 AND tea_price <= 2000)),
  tea_types TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tea_stall_id UUID NOT NULL REFERENCES public.tea_stalls(id) ON DELETE CASCADE,
  taste_rating SMALLINT NOT NULL CHECK (taste_rating BETWEEN 1 AND 5),
  price_rating SMALLINT NOT NULL CHECK (price_rating BETWEEN 1 AND 5),
  environment_rating SMALLINT NOT NULL CHECK (environment_rating BETWEEN 1 AND 5),
  cleanliness_rating SMALLINT NOT NULL CHECK (cleanliness_rating BETWEEN 1 AND 5),
  service_rating SMALLINT NOT NULL CHECK (service_rating BETWEEN 1 AND 5),
  review_text TEXT CHECK (review_text IS NULL OR char_length(review_text) <= 1200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PHOTOS
CREATE TABLE IF NOT EXISTS public.photos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tea_stall_id UUID NOT NULL REFERENCES public.tea_stalls(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. REPORTS
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tea_stall_id UUID NOT NULL REFERENCES public.tea_stalls(id) ON DELETE CASCADE,
  report_reason TEXT NOT NULL CHECK (
    report_reason IN (
      'wrong_location',
      'duplicate',
      'fake_review',
      'permanently_closed',
      'inappropriate_photo',
      'other'
    )
  ),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. CONTRIBUTIONS (Moderation queue & audit trail — strictly anonymous, no PII/IP stored)
CREATE TABLE IF NOT EXISTS public.contributions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tea_stall_id UUID NOT NULL REFERENCES public.tea_stalls(id) ON DELETE CASCADE,
  submission_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    submission_status IN ('pending', 'approved', 'rejected')
  ),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_tea_stalls_location_gist ON public.tea_stalls USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_lat_lng ON public.tea_stalls (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_status ON public.tea_stalls (status);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_district ON public.tea_stalls (district);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_upazila ON public.tea_stalls (upazila);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_name_trgm ON public.tea_stalls USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tea_stalls_tea_types_gin ON public.tea_stalls USING GIN (tea_types);
CREATE INDEX IF NOT EXISTS idx_reviews_stall_id ON public.reviews (tea_stall_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_stall_id ON public.photos (tea_stall_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contributions_status ON public.contributions (submission_status, submitted_at DESC);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tea_stalls_updated_at ON public.tea_stalls;
CREATE TRIGGER trg_tea_stalls_updated_at
  BEFORE UPDATE ON public.tea_stalls
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.tea_stalls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributions ENABLE ROW LEVEL SECURITY;

-- Public read access ONLY for approved tea stalls and their reviews/photos.
-- All anonymous writes are handled exclusively by validated, rate-limited Next.js API routes
-- using the server-side service_role key.
DROP POLICY IF EXISTS "Public can read approved tea stalls" ON public.tea_stalls;
CREATE POLICY "Public can read approved tea stalls"
  ON public.tea_stalls
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS "Public can read reviews of approved tea stalls" ON public.reviews;
CREATE POLICY "Public can read reviews of approved tea stalls"
  ON public.reviews
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tea_stalls s
      WHERE s.id = reviews.tea_stall_id AND s.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Public can read photos of approved tea stalls" ON public.photos;
CREATE POLICY "Public can read photos of approved tea stalls"
  ON public.photos
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tea_stalls s
      WHERE s.id = photos.tea_stall_id AND s.status = 'approved'
    )
  );
