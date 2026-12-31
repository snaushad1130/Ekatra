-- One page of stored invitations for a group.
DROP PROCEDURE IF EXISTS list_group_invites;

CREATE PROCEDURE list_group_invites(IN group_id BIGINT, IN row_limit INT, IN row_offset INT)
BEGIN
  SELECT
    id,
    channel,
    recipient,
    status,
    created_at
  FROM group_invites
  WHERE group_invites.group_id = group_id
  ORDER BY id DESC
  LIMIT row_limit OFFSET row_offset;
END
