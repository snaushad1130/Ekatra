-- One buyer's inbox. Newest stored events first. At most 50.
DROP PROCEDURE IF EXISTS list_buyer_notifications;

CREATE PROCEDURE list_buyer_notifications(
  IN reader_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    combined.source_key,
    combined.title,
    combined.body,
    combined.created_at,
    combined.icon_name,
    combined.page_name,
    combined.page_id,
    CASE WHEN opened.source_key IS NULL THEN 0 ELSE 1 END AS is_read
  FROM (
    SELECT
      CONCAT('join:', g.id) AS source_key,
      'Group joined' AS title,
      g.name AS body,
      m.created_at AS created_at,
      'users' AS icon_name,
      'group' AS page_name,
      g.seed_key AS page_id
    FROM group_members AS m
    INNER JOIN groups AS g ON g.id = m.group_id
    WHERE m.user_id = reader_id

    UNION ALL

    SELECT
      CONCAT('visit:', v.id),
      'Site visit',
      CONCAT(p.title, ' · ', v.visit_on, ', ', v.slot, ' · ', v.status),
      v.updated_at,
      'cal',
      'visits',
      ''
    FROM site_visits AS v
    INNER JOIN properties AS p ON p.id = v.property_id
    WHERE v.user_id = reader_id

    UNION ALL

    SELECT
      CONCAT('booking:', b.id),
      'Booking status changed',
      CONCAT(p.title, ' · ', b.status),
      b.created_at,
      'file',
      'bookings',
      ''
    FROM bookings AS b
    INNER JOIN properties AS p ON p.id = b.property_id
    WHERE b.user_id = reader_id

    UNION ALL

    SELECT
      CONCAT('enquiry:', e.id),
      'Enquiry sent',
      p.title,
      e.created_at,
      'chat',
      'property',
      p.seed_key
    FROM buyer_enquiries AS e
    INNER JOIN properties AS p ON p.id = e.property_id
    WHERE e.user_id = reader_id

    UNION ALL

    SELECT
      CONCAT('complaint:', c.id),
      'Complaint update',
      CONCAT(c.subject, ' · ', c.status),
      c.created_at,
      'flag',
      'contact',
      ''
    FROM complaints AS c
    WHERE c.user_id = reader_id
  ) AS combined
  LEFT JOIN notification_reads AS opened
    ON opened.source_key = combined.source_key
    AND opened.user_id = reader_id
  ORDER BY combined.created_at IS NULL, combined.created_at DESC, combined.source_key DESC
  LIMIT row_limit;
END
