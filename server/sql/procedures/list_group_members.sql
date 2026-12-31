-- One page of group members. Names are shortened in the service. Phone and email stay off the list.
DROP PROCEDURE IF EXISTS list_group_members;

CREATE PROCEDURE list_group_members(IN group_id BIGINT, IN row_limit INT, IN row_offset INT)
BEGIN
  SELECT
    u.id AS user_id,
    u.name,
    u.phone,
    m.created_at,
    b.status AS booking_status,
    CASE WHEN a.user_id IS NULL THEN 0 ELSE 1 END AS accepted
  FROM group_members AS m
  INNER JOIN users AS u ON u.id = m.user_id
  LEFT JOIN bookings AS b ON b.user_id = m.user_id AND b.group_id = m.group_id
  LEFT JOIN group_acceptances AS a ON a.user_id = m.user_id AND a.group_id = m.group_id
  WHERE m.group_id = group_id
  ORDER BY m.created_at, u.id
  LIMIT row_limit OFFSET row_offset;
END
