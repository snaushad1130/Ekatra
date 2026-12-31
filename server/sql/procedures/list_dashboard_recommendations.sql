-- Published listings matching the buyer's preferred types, excluding ones they saved.
DROP PROCEDURE IF EXISTS list_dashboard_recommendations;

CREATE PROCEDURE list_dashboard_recommendations(IN user_id BIGINT, IN row_limit INT)
BEGIN
  SELECT
    p.seed_key,
    p.title,
    p.category,
    p.config,
    p.city,
    p.locality,
    p.price,
    p.area,
    p.beds,
    p.baths,
    p.status,
    p.listing_status,
    p.art_seed,
    p.inventory,
    p.pricing,
    (
      SELECT m.id
      FROM project_media AS m
      WHERE m.project_id = p.project_id
        AND m.status = 'Live'
        AND m.kind IN ('Project images', 'Property images')
      ORDER BY m.id DESC
      LIMIT 1
    ) AS cover_media_id,
    g.seed_key AS group_seed,
    g.name AS group_name,
    g.group_type,
    g.status AS group_status,
    g.regular_price,
    g.interested_count,
    g.verified_count,
    g.closing_on,
    g.tiers,
    pr.seed_key AS project_seed,
    pr.name AS project_name,
    pr.kind AS project_kind,
    pr.art_seed AS project_art_seed,
    pr.construction,
    pr.possession,
    pr.status AS project_status,
    pr.rera,
    pr.address AS project_address,
    pr.total_units,
    pr.available_units,
    b.seed_key AS builder_seed,
    b.name AS builder_name,
    b.since_year,
    b.projects_delivered,
    b.verification,
    b.logo_tone
  FROM properties AS p
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN builders AS b ON b.id = p.builder_id
  INNER JOIN buyer_profiles AS bp ON bp.user_id = user_id
  LEFT JOIN groups AS g ON g.id = p.group_id
  WHERE p.listing_status = 'Published'
    AND EXISTS (
      SELECT 1 FROM categories AS visible
      WHERE visible.name = p.category AND visible.enabled = 1
    )
    AND EXISTS (
      SELECT 1
      FROM JSON_TABLE(
        bp.prefs,
        '$[*]' COLUMNS (pref VARCHAR(80) PATH '$')
      ) AS jt
      WHERE jt.pref = p.category
    )
    AND NOT EXISTS (
      SELECT 1
      FROM saved_properties AS s
      WHERE s.user_id = user_id
        AND s.property_id = p.id
    )
  ORDER BY p.sort_order
  LIMIT row_limit;
END
