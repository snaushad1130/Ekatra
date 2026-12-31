-- Up to 50 site visits for one buyer, with the published property, project, and builder names.
DROP PROCEDURE IF EXISTS list_buyer_visits;

CREATE PROCEDURE list_buyer_visits(IN user_id BIGINT, IN row_limit INT)
BEGIN
  SELECT
    v.id,
    p.seed_key,
    p.title,
    pr.name AS project_name,
    p.locality,
    p.city,
    b.name AS builder_name,
    v.visit_on,
    v.slot,
    v.status,
    v.note
  FROM site_visits AS v
  INNER JOIN properties AS p ON p.id = v.property_id
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN builders AS b ON b.id = p.builder_id
  WHERE v.user_id = user_id
    AND p.listing_status = 'Published'
  ORDER BY v.visit_on, v.slot, v.id
  LIMIT row_limit;
END
