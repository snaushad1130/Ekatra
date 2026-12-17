-- Property types and published listing counts for the guest home tiles.
DROP PROCEDURE IF EXISTS list_home_categories;

CREATE PROCEDURE list_home_categories(IN row_limit INT)
BEGIN
  SELECT
    c.name,
    c.icon,
    c.kind,
    c.group_name,
    (
      SELECT COUNT(p.id)
      FROM properties AS p
      WHERE p.category = c.name
        AND p.listing_status = 'Published'
    ) AS listing_count
  FROM categories AS c
  WHERE c.enabled = 1
  ORDER BY c.sort_order
  LIMIT row_limit;
END
