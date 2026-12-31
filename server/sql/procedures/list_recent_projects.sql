-- Newest published projects for the guest home.
DROP PROCEDURE IF EXISTS list_recent_projects;

CREATE PROCEDURE list_recent_projects(IN row_limit INT)
BEGIN
  SELECT
    pr.seed_key,
    pr.name,
    pr.city,
    pr.locality,
    pr.kind,
    pr.art_seed,
    pr.construction,
    pr.possession,
    pr.status,
    pr.rera,
    pr.address,
    pr.total_units,
    pr.available_units,
    (
      SELECT m.id
      FROM project_media AS m
      WHERE m.project_id = pr.id
        AND m.status = 'Live'
        AND m.kind IN ('Project images', 'Property images')
      ORDER BY m.id DESC
      LIMIT 1
    ) AS cover_media_id,
    b.seed_key AS builder_seed,
    b.name AS builder_name,
    b.since_year,
    b.projects_delivered,
    b.verification,
    b.logo_tone
  FROM projects AS pr
  INNER JOIN builders AS b ON b.id = pr.builder_id
  WHERE pr.status = 'Published'
  ORDER BY pr.sort_order DESC
  LIMIT row_limit;
END
