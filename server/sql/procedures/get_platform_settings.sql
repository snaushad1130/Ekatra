-- The stored platform settings row.
DROP PROCEDURE IF EXISTS get_platform_settings;

CREATE PROCEDURE get_platform_settings()
BEGIN
  SELECT
    s.max_group_days,
    s.min_tier_gap,
    s.require_phone,
    s.auto_expire,
    s.moderation,
    s.platform_fee,
    s.gst_residential_uc,
    s.gst_other_uc,
    s.gst_ready,
    s.stamp_duty_pct,
    s.disclaimer,
    s.support_email,
    s.support_phone,
    s.support_hours,
    s.support_address
  FROM platform_settings AS s
  WHERE s.id = 1;
END
