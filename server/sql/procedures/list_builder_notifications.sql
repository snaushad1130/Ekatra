-- One builder company's inbox. Newest stored events first. At most 50.
DROP PROCEDURE IF EXISTS list_builder_notifications;

CREATE PROCEDURE list_builder_notifications(
  IN owner_id BIGINT,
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
    CASE WHEN opened.source_key IS NULL THEN 0 ELSE 1 END AS is_read
  FROM (
    SELECT
      CONCAT('enquiry:', e.id) AS source_key,
      'New enquiry' AS title,
      p.title AS body,
      e.created_at AS created_at,
      'users' AS icon_name,
      'b-interests' AS page_name
    FROM buyer_enquiries AS e
    INNER JOIN properties AS p ON p.id = e.property_id
    WHERE p.builder_id = owner_id

    UNION ALL

    SELECT
      CONCAT('join:', m.id),
      'Buyer joined a group',
      g.name,
      m.created_at,
      'users',
      'b-groups'
    FROM group_members AS m
    INNER JOIN groups AS g ON g.id = m.group_id
    WHERE g.builder_id = owner_id

    UNION ALL

    SELECT
      CONCAT('visit:', v.id),
      'Site visit requested',
      CONCAT(COALESCE(NULLIF(u.name, ''), 'Buyer'), ' · ', v.visit_on, ', ', v.slot),
      v.created_at,
      'cal',
      'b-visits'
    FROM site_visits AS v
    INNER JOIN properties AS p ON p.id = v.property_id
    INNER JOIN users AS u ON u.id = v.user_id
    WHERE p.builder_id = owner_id
      AND v.status = 'Requested'

    UNION ALL

    SELECT
      CONCAT('project:', pr.id),
      'Project pending approval',
      pr.name,
      NULL,
      'building',
      'b-projects'
    FROM projects AS pr
    WHERE pr.builder_id = owner_id
      AND pr.status = 'Pending approval'

    UNION ALL

    SELECT
      CONCAT('listing:', p.id),
      'Listing pending approval',
      p.title,
      NULL,
      'alert',
      'b-projects'
    FROM properties AS p
    WHERE p.builder_id = owner_id
      AND p.listing_status = 'Pending approval'

    UNION ALL

    SELECT
      CONCAT('verification:', b.id),
      'Verification rejected',
      b.rejection_reason,
      b.rejected_at,
      'alert',
      'b-verify'
    FROM builders AS b
    WHERE b.id = owner_id
      AND b.verification = 'Rejected'
      AND CHAR_LENGTH(TRIM(b.rejection_reason)) > 0
  ) AS combined
  LEFT JOIN notification_reads AS opened
    ON opened.source_key = combined.source_key
    AND opened.user_id = reader_id
  ORDER BY combined.created_at IS NULL, combined.created_at DESC, combined.source_key DESC
  LIMIT row_limit;
END
