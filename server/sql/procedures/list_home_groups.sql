-- Live public groups for the guest home, stored sort order first.
DROP PROCEDURE IF EXISTS list_home_groups;

CREATE PROCEDURE list_home_groups(IN row_limit INT)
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
  WHERE g.group_type = 'Public'
    AND g.status IN (
      'Open',
      'Interest received',
      'Minimum target reached',
      'Offer pending builder confirmation',
      'Offer confirmed'
    )
  ORDER BY g.sort_order
  LIMIT row_limit;
END
