-- Localities already stored for a city, from projects and listings.
DROP PROCEDURE IF EXISTS list_catalog_localities;

CREATE PROCEDURE list_catalog_localities(IN city_name VARCHAR(80), IN row_limit INT)
BEGIN
  SELECT locality
  FROM (
    SELECT DISTINCT locality
    FROM projects
    WHERE city = city_name
      AND locality <> ''
    UNION
    SELECT DISTINCT locality
    FROM properties
    WHERE city = city_name
      AND locality <> ''
  ) AS places
  ORDER BY locality
  LIMIT row_limit;
END
