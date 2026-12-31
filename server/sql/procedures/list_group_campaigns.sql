-- One page of group campaigns for the group buying screen.
-- Same filters as count_group_campaigns. Counts stay on the group row.
DROP PROCEDURE IF EXISTS list_group_campaigns;

CREATE PROCEDURE list_group_campaigns(
  IN tab_name VARCHAR(16),
  IN user_id BIGINT,
  IN city_name VARCHAR(80),
  IN builder_key VARCHAR(16),
  IN category_name VARCHAR(80),
  IN size_key VARCHAR(16),
  IN min_discount INT,
  IN sort_key VARCHAR(20),
  IN row_limit INT,
  IN row_offset INT
)
BEGIN
  SELECT
    g.seed_key,
    g.name,
    g.group_type,
    g.status,
    g.regular_price,
    g.interested_count,
    g.verified_count,
    g.closing_on,
    g.tiers,
    p.seed_key AS property_seed,
    p.title AS property_title,
    p.category,
    p.config,
    p.city,
    p.locality,
    p.price,
    p.area,
    p.beds,
    p.baths,
    p.status AS property_status,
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
  FROM groups AS g
  INNER JOIN properties AS p ON p.id = g.property_id
  INNER JOIN projects AS pr ON pr.id = g.project_id
  INNER JOIN builders AS b ON b.id = g.builder_id
  WHERE (
      (
        tab_name = 'live'
        AND g.group_type = 'Public'
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
      )
      OR (
        tab_name = 'done'
        AND g.status IN ('Booking in progress', 'Completed', 'Expired', 'Cancelled')
      )
      OR (
        tab_name = 'mine'
        AND user_id > 0
        AND EXISTS (
          SELECT 1
          FROM group_members AS m
          WHERE m.group_id = g.id
            AND m.user_id = user_id
        )
      )
    )
    AND (city_name = '' OR p.city = city_name)
    AND (builder_key = '' OR b.seed_key = builder_key)
    AND (category_name = '' OR p.category = category_name)
    AND (
      size_key = ''
      OR (
        size_key = 'small'
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, CONCAT('$[', JSON_LENGTH(g.tiers) - 1, '].n'))) AS UNSIGNED) <= 10
      )
      OR (
        size_key = 'large'
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, CONCAT('$[', JSON_LENGTH(g.tiers) - 1, '].n'))) AS UNSIGNED) > 10
      )
    )
    AND (
      min_discount IS NULL
      OR (
        g.regular_price > 0
        AND g.max_saving * 100 >= g.regular_price * min_discount
      )
    )
  ORDER BY
    CASE
      WHEN sort_key = 'progress' THEN
        g.verified_count / NULLIF(CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, CONCAT('$[', JSON_LENGTH(g.tiers) - 1, '].n'))) AS DECIMAL(12, 4)), 0)
    END DESC,
    CASE
      WHEN sort_key = 'discount' THEN g.max_saving / NULLIF(g.regular_price, 0)
    END DESC,
    CASE WHEN sort_key = 'closing' THEN g.closing_on END ASC,
    g.sort_order ASC
  LIMIT row_limit OFFSET row_offset;
END
