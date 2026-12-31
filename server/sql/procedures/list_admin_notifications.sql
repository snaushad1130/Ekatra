-- The admin inbox. Newest stored events first. At most 50.
DROP PROCEDURE IF EXISTS list_admin_notifications;

CREATE PROCEDURE list_admin_notifications(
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
      CONCAT('verification:', b.id) AS source_key,
      'Builder verification submitted' AS title,
      b.name AS body,
      NULL AS created_at,
      'shield' AS icon_name,
      'a-verify' AS page_name,
      b.seed_key AS page_id
    FROM builders AS b
    WHERE b.verification IN ('Submitted', 'Under review')

    UNION ALL

    SELECT
      CONCAT('listing:', p.id),
      'Listing awaiting approval',
      p.title,
      NULL,
      'building',
      'a-listings',
      p.seed_key
    FROM properties AS p
    WHERE p.listing_status = 'Pending approval'

    UNION ALL

    SELECT
      CONCAT('complaint:', c.id),
      'Open complaint',
      CONCAT(c.seed_key, ' · ', c.subject),
      c.created_at,
      'flag',
      'a-complaints',
      ''
    FROM complaints AS c
    WHERE c.status <> 'Resolved'
  ) AS combined
  LEFT JOIN notification_reads AS opened
    ON opened.source_key = combined.source_key
    AND opened.user_id = reader_id
  ORDER BY combined.created_at IS NULL, combined.created_at DESC, combined.source_key DESC
  LIMIT row_limit;
END
