-- Approved builders shown on the guest home.
DROP PROCEDURE IF EXISTS list_home_builders;

CREATE PROCEDURE list_home_builders(IN row_limit INT)
BEGIN
  SELECT
    seed_key,
    name,
    since_year,
    projects_delivered,
    verification,
    logo_tone
  FROM builders
  WHERE verification = 'Approved'
  ORDER BY sort_order
  LIMIT row_limit;
END
