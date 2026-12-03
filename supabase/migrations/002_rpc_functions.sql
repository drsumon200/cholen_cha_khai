-- ============================================================================
-- Cholen Cha Khai — PostGIS RPC Functions & Bayesian Rating Queries
-- ============================================================================

-- 1. Efficient geospatial + filtered query for tea stalls
CREATE OR REPLACE FUNCTION public.get_stalls_catalog(
  user_lat DOUBLE PRECISION DEFAULT NULL,
  user_lng DOUBLE PRECISION DEFAULT NULL,
  radius_meters DOUBLE PRECISION DEFAULT NULL,
  search_query TEXT DEFAULT NULL,
  district_filter TEXT DEFAULT NULL,
  tea_type_filter TEXT DEFAULT NULL,
  max_price INTEGER DEFAULT NULL,
  min_rating DOUBLE PRECISION DEFAULT NULL,
  sort_by TEXT DEFAULT 'highest_rated',
  page_limit INTEGER DEFAULT 24,
  page_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  district TEXT,
  upazila TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  tea_price INTEGER,
  tea_types TEXT[],
  status TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  avg_rating DOUBLE PRECISION,
  weighted_rating DOUBLE PRECISION,
  review_count BIGINT,
  taste_avg DOUBLE PRECISION,
  price_avg DOUBLE PRECISION,
  environment_avg DOUBLE PRECISION,
  cleanliness_avg DOUBLE PRECISION,
  service_avg DOUBLE PRECISION,
  distance_meters DOUBLE PRECISION,
  photos JSONB
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  WITH global_stats AS (
    SELECT
      COALESCE(
        AVG((taste_rating + price_rating + environment_rating + cleanliness_rating + service_rating) / 5.0),
        3.8
      ) AS global_mean
    FROM public.reviews r
    JOIN public.tea_stalls ts ON ts.id = r.tea_stall_id
    WHERE ts.status = 'approved'
  ),
  review_agg AS (
    SELECT
      r.tea_stall_id,
      COUNT(*)::BIGINT AS review_count,
      ROUND(AVG(r.taste_rating)::NUMERIC, 2)::DOUBLE PRECISION AS taste_avg,
      ROUND(AVG(r.price_rating)::NUMERIC, 2)::DOUBLE PRECISION AS price_avg,
      ROUND(AVG(r.environment_rating)::NUMERIC, 2)::DOUBLE PRECISION AS environment_avg,
      ROUND(AVG(r.cleanliness_rating)::NUMERIC, 2)::DOUBLE PRECISION AS cleanliness_avg,
      ROUND(AVG(r.service_rating)::NUMERIC, 2)::DOUBLE PRECISION AS service_avg,
      ROUND(
        AVG((r.taste_rating + r.price_rating + r.environment_rating + r.cleanliness_rating + r.service_rating) / 5.0)::NUMERIC,
        2
      )::DOUBLE PRECISION AS avg_rating
    FROM public.reviews r
    GROUP BY r.tea_stall_id
  ),
  photo_agg AS (
    SELECT
      p.tea_stall_id,
      COALESCE(
        JSONB_AGG(
          JSONB_BUILD_OBJECT(
            'id', p.id,
            'tea_stall_id', p.tea_stall_id,
            'image_url', p.image_url,
            'created_at', p.created_at
          ) ORDER BY p.created_at DESC
        ),
        '[]'::JSONB
      ) AS photos
    FROM public.photos p
    GROUP BY p.tea_stall_id
  ),
  enriched AS (
    SELECT
      s.id,
      s.name,
      s.description,
      s.district,
      s.upazila,
      s.address,
      s.latitude,
      s.longitude,
      s.tea_price,
      s.tea_types,
      s.status,
      s.created_at,
      s.updated_at,
      COALESCE(ra.avg_rating, 0)::DOUBLE PRECISION AS avg_rating,
      CASE
        WHEN COALESCE(ra.review_count, 0) = 0 THEN 0::DOUBLE PRECISION
        ELSE ROUND(
          (
            (ra.review_count * ra.avg_rating + 5.0 * gs.global_mean)
            / (ra.review_count + 5.0)
          )::NUMERIC,
          2
        )::DOUBLE PRECISION
      END AS weighted_rating,
      COALESCE(ra.review_count, 0)::BIGINT AS review_count,
      COALESCE(ra.taste_avg, 0)::DOUBLE PRECISION AS taste_avg,
      COALESCE(ra.price_avg, 0)::DOUBLE PRECISION AS price_avg,
      COALESCE(ra.environment_avg, 0)::DOUBLE PRECISION AS environment_avg,
      COALESCE(ra.cleanliness_avg, 0)::DOUBLE PRECISION AS cleanliness_avg,
      COALESCE(ra.service_avg, 0)::DOUBLE PRECISION AS service_avg,
      CASE
        WHEN user_lat IS NOT NULL AND user_lng IS NOT NULL THEN
          ST_Distance(
            s.location,
            ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::GEOGRAPHY
          )
        ELSE NULL
      END AS distance_meters,
      COALESCE(pa.photos, '[]'::JSONB) AS photos
    FROM public.tea_stalls s
    CROSS JOIN global_stats gs
    LEFT JOIN review_agg ra ON ra.tea_stall_id = s.id
    LEFT JOIN photo_agg pa ON pa.tea_stall_id = s.id
    WHERE s.status = 'approved'
      AND (
        user_lat IS NULL OR user_lng IS NULL OR radius_meters IS NULL
        OR ST_DWithin(
          s.location,
          ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::GEOGRAPHY,
          radius_meters
        )
      )
      AND (
        search_query IS NULL OR trim(search_query) = ''
        OR s.name ILIKE '%' || trim(search_query) || '%'
        OR s.district ILIKE '%' || trim(search_query) || '%'
        OR s.upazila ILIKE '%' || trim(search_query) || '%'
        OR s.address ILIKE '%' || trim(search_query) || '%'
        OR COALESCE(s.description, '') ILIKE '%' || trim(search_query) || '%'
      )
      AND (
        district_filter IS NULL OR trim(district_filter) = ''
        OR lower(s.district) = lower(trim(district_filter))
      )
      AND (
        tea_type_filter IS NULL OR trim(tea_type_filter) = ''
        OR trim(tea_type_filter) = ANY(s.tea_types)
      )
      AND (
        max_price IS NULL OR (s.tea_price IS NOT NULL AND s.tea_price <= max_price)
      )
  )
  SELECT *
  FROM enriched e
  WHERE (min_rating IS NULL OR e.avg_rating >= min_rating)
  ORDER BY
    CASE WHEN sort_by = 'nearest' AND e.distance_meters IS NOT NULL THEN e.distance_meters END ASC NULLS LAST,
    CASE WHEN sort_by = 'lowest_price' THEN COALESCE(e.tea_price, 999999) END ASC,
    CASE WHEN sort_by = 'recently_added' THEN EXTRACT(EPOCH FROM e.created_at) END DESC,
    CASE WHEN sort_by = 'best_taste' THEN e.taste_avg END DESC,
    CASE WHEN sort_by = 'cleanest' THEN e.cleanliness_avg END DESC,
    CASE WHEN sort_by = 'highest_rated' THEN e.weighted_rating END DESC,
    e.review_count DESC,
    e.created_at DESC
  LIMIT GREATEST(1, LEAST(page_limit, 100))
  OFFSET GREATEST(0, page_offset);
$$;

-- 2. Nearby duplicate check (checks pending + approved stalls within radius)
CREATE OR REPLACE FUNCTION public.find_nearby_stalls_for_dedup(
  target_lat DOUBLE PRECISION,
  target_lng DOUBLE PRECISION,
  radius_meters DOUBLE PRECISION DEFAULT 120
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  district TEXT,
  upazila TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT,
  distance_meters DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.id,
    s.name,
    s.district,
    s.upazila,
    s.latitude,
    s.longitude,
    s.status,
    ST_Distance(
      s.location,
      ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::GEOGRAPHY
    ) AS distance_meters
  FROM public.tea_stalls s
  WHERE s.status IN ('approved', 'pending')
    AND ST_DWithin(
      s.location,
      ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::GEOGRAPHY,
      radius_meters
    )
  ORDER BY distance_meters ASC
  LIMIT 10;
$$;

-- 3. Platform statistics
CREATE OR REPLACE FUNCTION public.get_platform_stats()
RETURNS TABLE (
  total_stalls BIGINT,
  total_contributions BIGINT,
  districts_covered BIGINT,
  total_ratings BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.tea_stalls WHERE status = 'approved')::BIGINT AS total_stalls,
    (SELECT COUNT(*) FROM public.contributions)::BIGINT AS total_contributions,
    (SELECT COUNT(DISTINCT district) FROM public.tea_stalls WHERE status = 'approved')::BIGINT AS districts_covered,
    (
      SELECT COUNT(*)
      FROM public.reviews r
      JOIN public.tea_stalls s ON s.id = r.tea_stall_id
      WHERE s.status = 'approved'
    )::BIGINT AS total_ratings;
$$;
