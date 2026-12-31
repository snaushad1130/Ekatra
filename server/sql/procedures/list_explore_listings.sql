-- One page of published explore listings, with the project, builder, and linked group.
DROP PROCEDURE IF EXISTS list_explore_listings;

CREATE PROCEDURE list_explore_listings(
  IN q VARCHAR(160),
  IN city_name VARCHAR(80),
  IN locality_name VARCHAR(80),
  IN category_name VARCHAR(80),
  IN config_prefix VARCHAR(40),
  IN min_budget BIGINT,
  IN max_budget BIGINT,
  IN min_area INT,
  IN min_plot INT,
  IN min_beds INT,
  IN min_baths INT,
  IN status_name VARCHAR(40),
  IN possession_by CHAR(7),
  IN builder_key VARCHAR(16),
  IN rera_only TINYINT,
  IN amenity_list VARCHAR(800),
  IN group_only TINYINT,
  IN min_interested INT,
  IN max_group_min INT,
  IN sort_key VARCHAR(20),
  IN row_limit INT,
  IN row_offset INT
)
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
    p.plot_area,
    p.beds,
    p.baths,
    p.status,
    p.possession AS property_possession,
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
    pr.amenities AS project_amenities,
    b.seed_key AS builder_seed,
    b.name AS builder_name,
    b.since_year,
    b.projects_delivered,
    b.verification,
    b.logo_tone
  FROM properties AS p
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN builders AS b ON b.id = p.builder_id
  LEFT JOIN groups AS g ON g.id = p.group_id
  WHERE p.listing_status = 'Published'
    AND EXISTS (
      SELECT 1 FROM categories AS visible
      WHERE visible.name = p.category AND visible.enabled = 1
    )
    AND (
      q = ''
      OR p.title LIKE CONCAT('%', q, '%')
      OR p.locality LIKE CONCAT('%', q, '%')
      OR p.city LIKE CONCAT('%', q, '%')
      OR pr.name LIKE CONCAT('%', q, '%')
      OR b.name LIKE CONCAT('%', q, '%')
    )
    AND (city_name = '' OR p.city = city_name)
    AND (locality_name = '' OR p.locality = locality_name)
    AND (category_name = '' OR p.category = category_name)
    AND (config_prefix = '' OR p.config LIKE CONCAT(config_prefix, '%'))
    AND (min_budget IS NULL OR p.price >= min_budget)
    AND (max_budget IS NULL OR p.price <= max_budget)
    AND (min_area IS NULL OR p.area >= min_area)
    AND (min_plot IS NULL OR p.plot_area >= min_plot)
    AND (min_beds IS NULL OR p.beds >= min_beds)
    AND (min_baths IS NULL OR p.baths >= min_baths)
    AND (status_name = '' OR p.status = status_name)
    AND (possession_by = '' OR p.possession <= possession_by)
    AND (builder_key = '' OR b.seed_key = builder_key)
    AND (rera_only = 0 OR (pr.rera <> '' AND pr.rera NOT LIKE 'N/A%'))
    AND (
      amenity_list = '[]'
      OR (
        SELECT COUNT(*)
        FROM JSON_TABLE(
          amenity_list,
          '$[*]' COLUMNS (amenity VARCHAR(120) PATH '$')
        ) AS jt
        WHERE JSON_CONTAINS(pr.amenities, JSON_QUOTE(jt.amenity))
      ) = JSON_LENGTH(amenity_list)
    )
    AND (
      group_only = 0
      OR (
        g.id IS NOT NULL
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
      )
    )
    AND (
      min_interested IS NULL
      OR (
        g.id IS NOT NULL
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
        AND g.interested_count >= min_interested
      )
    )
    AND (
      max_group_min IS NULL
      OR (
        g.id IS NOT NULL
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, '$[0].n')) AS UNSIGNED) <= max_group_min
      )
    )
  ORDER BY
    CASE WHEN sort_key = 'low' THEN p.price END ASC,
    CASE WHEN sort_key = 'sqft' THEN p.price / NULLIF(p.area, 0) END ASC,
    CASE WHEN sort_key = 'high' THEN p.price END DESC,
    CASE WHEN sort_key = 'group' THEN IFNULL(g.interested_count, 0) END DESC,
    p.sort_order ASC
  LIMIT row_limit OFFSET row_offset;
END
