-- Live or non-draft groups for one builder company. Counts stay on the group row.
DROP PROCEDURE IF EXISTS list_builder_groups;

CREATE PROCEDURE list_builder_groups(
  IN owner_id BIGINT,
  IN live_only TINYINT,
  IN row_limit INT
)
BEGIN
  SELECT
    g.seed_key,
    g.name,
    g.status,
    g.interested_count,
    g.verified_count,
    g.tiers,
    p.seed_key AS project_seed,
    p.name AS project_name
  FROM groups AS g
  INNER JOIN projects AS p ON p.id = g.project_id
  WHERE g.builder_id = owner_id
    AND (
      (
        live_only = 1
        AND g.status IN (
          'Open',
          'Interest received',
          'Minimum target reached',
          'Offer pending builder confirmation',
          'Offer confirmed'
        )
      )
      OR (live_only = 0 AND g.status <> 'Draft')
    )
  ORDER BY g.verified_count DESC, g.sort_order ASC
  LIMIT row_limit;
END
