-- City names for the guest home search bar.
DROP PROCEDURE IF EXISTS list_home_cities;

CREATE PROCEDURE list_home_cities(IN row_limit INT)
BEGIN
  SELECT name
  FROM cities
  ORDER BY sort_order
  LIMIT row_limit;
END
