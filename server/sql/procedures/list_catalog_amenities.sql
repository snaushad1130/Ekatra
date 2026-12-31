-- Amenity names already stored on projects.
DROP PROCEDURE IF EXISTS list_catalog_amenities;

CREATE PROCEDURE list_catalog_amenities(IN row_limit INT)
BEGIN
  SELECT DISTINCT amenity_rows.amenity_name AS amenity
  FROM projects AS p,
  JSON_TABLE(
    p.amenities,
    '$[*]' COLUMNS (amenity_name VARCHAR(80) PATH '$')
  ) AS amenity_rows
  WHERE amenity_rows.amenity_name IS NOT NULL
    AND amenity_rows.amenity_name <> ''
  ORDER BY amenity_rows.amenity_name
  LIMIT row_limit;
END
