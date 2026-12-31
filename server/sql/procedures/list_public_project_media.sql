-- Live media for a project that has at least one published listing.
DROP PROCEDURE IF EXISTS list_public_project_media;

CREATE PROCEDURE list_public_project_media(IN project_key VARCHAR(16), IN row_limit INT, IN row_offset INT)
BEGIN
  SELECT
    m.id,
    m.kind,
    m.file_name,
    m.status,
    m.created_at
  FROM project_media AS m
  INNER JOIN projects AS pr ON pr.id = m.project_id
  WHERE pr.seed_key = project_key
    AND m.status = 'Live'
    AND EXISTS (
      SELECT 1
      FROM properties AS p
      WHERE p.project_id = pr.id
        AND p.listing_status = 'Published'
    )
  ORDER BY m.id DESC
  LIMIT row_limit OFFSET row_offset;
END
