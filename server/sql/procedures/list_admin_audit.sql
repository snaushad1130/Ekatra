-- Stored admin audit events. Newest first. At most 50.
DROP PROCEDURE IF EXISTS list_admin_audit;

CREATE PROCEDURE list_admin_audit(
  IN search_text VARCHAR(160),
  IN row_limit INT
)
BEGIN
  SELECT
    e.id,
    e.created_at,
    e.actor_label,
    e.action,
    e.target
  FROM audit_events AS e
  WHERE search_text IS NULL
    OR CHAR_LENGTH(TRIM(search_text)) = 0
    OR e.actor_label LIKE CONCAT('%', search_text, '%')
    OR e.action LIKE CONCAT('%', search_text, '%')
    OR e.target LIKE CONCAT('%', search_text, '%')
  ORDER BY e.created_at DESC, e.id DESC
  LIMIT row_limit;
END
