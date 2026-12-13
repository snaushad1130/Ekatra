-- Localities that have a published listing in the selected city.
DROP PROCEDURE IF EXISTS list_explore_localities;

CREATE PROCEDURE list_explore_localities(IN city_name VARCHAR(80))
BEGIN
  SELECT DISTINCT p.locality
  FROM properties AS p
  WHERE p.listing_status = 'Published'
    AND p.city = city_name
  ORDER BY p.locality;
END
