-- One builder company's enquiries. Newest first. At most 50.
DROP PROCEDURE IF EXISTS list_builder_enquiries;

CREATE PROCEDURE list_builder_enquiries(
  IN owner_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    e.seed_key,
    e.message,
    e.status,
    e.follow_up,
    e.created_at,
    u.name AS buyer_name,
    u.phone AS buyer_phone,
    p.seed_key AS property_seed,
    p.title AS property_title
  FROM buyer_enquiries AS e
  INNER JOIN properties AS p ON p.id = e.property_id
  INNER JOIN users AS u ON u.id = e.user_id
  WHERE p.builder_id = owner_id
  ORDER BY e.id DESC
  LIMIT row_limit;
END
