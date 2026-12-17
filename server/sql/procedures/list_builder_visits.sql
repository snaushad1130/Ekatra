-- One builder company's site visits. Latest dates first. At most 50.
DROP PROCEDURE IF EXISTS list_builder_visits;

CREATE PROCEDURE list_builder_visits(
  IN owner_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    v.id,
    v.visit_on,
    v.slot,
    v.status,
    v.note,
    u.name AS buyer_name,
    p.title AS property_title,
    pr.name AS project_name
  FROM site_visits AS v
  INNER JOIN properties AS p ON p.id = v.property_id
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN users AS u ON u.id = v.user_id
  WHERE p.builder_id = owner_id
  ORDER BY v.visit_on DESC, v.id DESC
  LIMIT row_limit;
END
