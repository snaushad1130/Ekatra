-- Matching total for a group buying tab. Same filters as list_group_campaigns.
DROP PROCEDURE IF EXISTS count_group_campaigns;

CREATE PROCEDURE count_group_campaigns(
  IN tab_name VARCHAR(16),
  IN user_id BIGINT,
  IN city_name VARCHAR(80),
  IN builder_key VARCHAR(16),
  IN category_name VARCHAR(80),
  IN size_key VARCHAR(16),
  IN min_discount INT
)
BEGIN
  SELECT COUNT(*) AS total
  FROM groups AS g
  INNER JOIN properties AS p ON p.id = g.property_id
  INNER JOIN projects AS pr ON pr.id = g.project_id
  INNER JOIN builders AS b ON b.id = g.builder_id
  WHERE (
      (
        tab_name = 'live'
        AND g.group_type = 'Public'
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
      )
      OR (
        tab_name = 'done'
        AND g.status IN ('Booking in progress', 'Completed', 'Expired', 'Cancelled')
      )
      OR (
        tab_name = 'mine'
        AND user_id > 0
        AND EXISTS (
          SELECT 1
          FROM group_members AS m
          WHERE m.group_id = g.id
            AND m.user_id = user_id
        )
      )
    )
    AND (city_name = '' OR p.city = city_name)
    AND (builder_key = '' OR b.seed_key = builder_key)
    AND (category_name = '' OR p.category = category_name)
    AND (
      size_key = ''
      OR (
        size_key = 'small'
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, CONCAT('$[', JSON_LENGTH(g.tiers) - 1, '].n'))) AS UNSIGNED) <= 10
      )
      OR (
        size_key = 'large'
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(g.tiers, CONCAT('$[', JSON_LENGTH(g.tiers) - 1, '].n'))) AS UNSIGNED) > 10
      )
    )
    AND (
      min_discount IS NULL
      OR (
        g.regular_price > 0
        AND g.max_saving * 100 >= g.regular_price * min_discount
      )
    );
END
