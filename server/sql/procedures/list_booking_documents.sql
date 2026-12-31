-- Live project files a buyer can open from a stored booking.
DROP PROCEDURE IF EXISTS list_booking_documents;

CREATE PROCEDURE list_booking_documents(IN user_id BIGINT, IN row_limit INT)
BEGIN
  SELECT
    m.id,
    m.kind,
    m.file_name,
    b.seed_key AS booking_seed,
    p.title AS property_title,
    pr.name AS project_name
  FROM bookings AS b
  INNER JOIN properties AS p ON p.id = b.property_id
  INNER JOIN projects AS pr ON pr.id = p.project_id
  INNER JOIN project_media AS m ON m.project_id = pr.id
  WHERE b.user_id = user_id
    AND m.status = 'Live'
    AND m.kind IN ('Brochures', 'Supporting documents', 'Floor plans')
  ORDER BY b.id DESC, m.id DESC
  LIMIT row_limit;
END
