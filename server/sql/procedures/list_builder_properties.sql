-- One builder company's listings, newest first. At most 50.
DROP PROCEDURE IF EXISTS list_builder_properties;

CREATE PROCEDURE list_builder_properties(
  IN owner_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    pr.seed_key,
    pr.title,
    pr.category,
    pr.config,
    pr.price,
    pr.area,
    pr.inventory,
    pr.listing_status,
    pr.art_seed,
    (
      SELECT m.id
      FROM project_media AS m
      WHERE m.project_id = pr.project_id
        AND m.status = 'Live'
        AND m.kind IN ('Project images', 'Property images')
      ORDER BY m.id DESC
      LIMIT 1
    ) AS cover_media_id,
    pr.pricing,
    pj.seed_key AS project_seed,
    pj.name AS project_name,
    pj.kind AS kind
  FROM properties AS pr
  INNER JOIN projects AS pj ON pj.id = pr.project_id
  WHERE pr.builder_id = owner_id
  ORDER BY pr.id DESC
  LIMIT row_limit;
END
