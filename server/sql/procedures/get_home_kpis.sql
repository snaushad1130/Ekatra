-- Stored totals for the guest home savings strip. Does not count group members.
DROP PROCEDURE IF EXISTS get_home_kpis;

CREATE PROCEDURE get_home_kpis()
BEGIN
  SELECT
    COALESCE(SUM(CASE
      WHEN group_type = 'Public' AND status IN (
        'Open',
        'Interest received',
        'Minimum target reached',
        'Offer pending builder confirmation',
        'Offer confirmed'
      ) THEN max_saving ELSE 0 END), 0) AS estimated_savings,
    COALESCE(SUM(CASE
      WHEN group_type = 'Public' AND status IN (
        'Open',
        'Interest received',
        'Minimum target reached',
        'Offer pending builder confirmation',
        'Offer confirmed'
      ) THEN interested_count ELSE 0 END), 0) AS interested_buyers,
    COALESCE(SUM(CASE
      WHEN status IN ('Offer confirmed', 'Booking in progress', 'Completed') THEN 1 ELSE 0 END), 0) AS offers_confirmed,
    COALESCE(SUM(CASE
      WHEN group_type = 'Public' AND status IN (
        'Open',
        'Interest received',
        'Minimum target reached',
        'Offer pending builder confirmation',
        'Offer confirmed'
      ) THEN 1 ELSE 0 END), 0) AS live_groups,
    (
      SELECT COUNT(b.id)
      FROM builders AS b
      WHERE b.verification = 'Approved'
    ) AS verified_builders
  FROM groups;
END
