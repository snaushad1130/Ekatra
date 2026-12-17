-- Localities that have a published listing in the selected city.
DROP PROCEDURE IF EXISTS list_explore_localities;

CREATE PROCEDURE list_explore_localities(IN city_name VARCHAR(80))
BEGIN
  SELECT DISTINCT p.locality
  FROM properties AS p
  WHERE p.listing_status = 'Published'
    AND p.city = city_name
    AND EXISTS (
      SELECT 1 FROM categories AS visible
      WHERE visible.name = p.category AND visible.enabled = 1
    )
  ORDER BY p.locality;
END
