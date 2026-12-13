-- Quotes shown on the guest home.
DROP PROCEDURE IF EXISTS list_testimonials;

CREATE PROCEDURE list_testimonials(IN row_limit INT)
BEGIN
  SELECT author_name, role, body
  FROM testimonials
  ORDER BY sort_order
  LIMIT row_limit;
END
