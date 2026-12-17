-- One builder company's projects, newest first. At most 50.
-- Listing and group figures count those rows, not group members.
DROP PROCEDURE IF EXISTS list_builder_projects;

CREATE PROCEDURE list_builder_projects(
  IN owner_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    p.seed_key,
    p.name,
    p.category,
    p.kind,
    p.city,
    p.locality,
    p.construction,
    p.possession,
    p.status,
    p.rera,
    p.description,
    p.address,
    p.total_units,
    p.available_units,
    p.art_seed,
    p.amenities,
    (SELECT COUNT(*) FROM properties WHERE project_id = p.id) AS listing_count,
    (SELECT COUNT(*) FROM groups WHERE project_id = p.id) AS group_count
  FROM projects AS p
  WHERE p.builder_id = owner_id
  ORDER BY p.id DESC
  LIMIT row_limit;
END
