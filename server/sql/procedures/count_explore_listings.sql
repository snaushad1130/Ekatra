-- Matching total for the explore heading. Same filters as list_explore_listings.
DROP PROCEDURE IF EXISTS count_explore_listings;

CREATE PROCEDURE count_explore_listings(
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
  IN max_group_min INT
)
BEGIN
  SELECT COUNT(*) AS total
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
    );
END
