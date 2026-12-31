-- Up to four published properties the buyer has compared, oldest compare first.
DROP PROCEDURE IF EXISTS list_compared_cards;

CREATE PROCEDURE list_compared_cards(IN user_id BIGINT, IN row_limit INT)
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
    p.plot_area,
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
  FROM compared_properties AS c
  INNER JOIN properties AS p ON p.id = c.property_id
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN builders AS b ON b.id = p.builder_id
  LEFT JOIN groups AS g ON g.id = p.group_id
  WHERE c.user_id = user_id
    AND p.listing_status = 'Published'
  ORDER BY c.created_at, p.seed_key
  LIMIT row_limit;
END
