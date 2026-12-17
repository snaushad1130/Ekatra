-- One builder company's offers, including drafts. Newest first. At most 50.
DROP PROCEDURE IF EXISTS list_builder_offers;

CREATE PROCEDURE list_builder_offers(
  IN owner_id BIGINT,
  IN row_limit INT
)
BEGIN
  SELECT
    g.seed_key,
    g.name,
    g.status,
    g.regular_price,
    g.max_saving,
    g.interested_count,
    g.verified_count,
    g.closing_on,
    g.starts_on,
    g.expires_on,
    g.max_buyers,
    g.eligible,
    g.conditions,
    g.description,
    g.group_type,
    g.tiers,
    g.updates,
    p.seed_key AS property_seed,
    p.title AS property_title,
    p.config,
    p.listing_status,
    p.price AS property_price,
    pr.name AS project_name
  FROM groups AS g
  INNER JOIN properties AS p ON p.id = g.property_id
  INNER JOIN projects AS pr ON pr.id = g.project_id
  WHERE g.builder_id = owner_id
  ORDER BY g.id DESC
  LIMIT row_limit;
END
