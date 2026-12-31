-- Current table shape for sign-in, sign-up, the buyer account, the guest home,
-- explore, group buying, joining a group, compare, site visits, contact, complaints, notifications, audit events, platform settings, password reset, buyer-created groups, project media, recently viewed listings, and group invitations.
-- InnoDB, utf8mb4. An existing database receives later changes through Alembic
-- and this file is updated in the same change.

CREATE TABLE IF NOT EXISTS users (
  id BIGINT NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL,
  company VARCHAR(160) NULL,
  phone VARCHAR(32) NULL,
  auth_provider VARCHAR(20) NOT NULL,
  google_sub VARCHAR(255) NULL,
  password_changed_at DATETIME NULL,
  deactivated_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT uq_users_google_sub UNIQUE (google_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buyer_profiles (
  user_id BIGINT NOT NULL,
  city VARCHAR(80) NULL,
  cities JSON NOT NULL,
  prefs JSON NOT NULL,
  budget_min BIGINT NULL,
  budget_max BIGINT NULL,
  notify_email TINYINT(1) NOT NULL,
  notify_sms TINYINT(1) NOT NULL,
  notify_whatsapp TINYINT(1) NOT NULL,
  notify_tiers TINYINT(1) NOT NULL,
  notify_visits TINYINT(1) NOT NULL,
  notify_marketing TINYINT(1) NOT NULL,
  photo_path VARCHAR(255) NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_buyer_profiles_user_id FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_login_attempts_email (email),
  KEY ix_login_attempts_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cities (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_cities_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  icon VARCHAR(40) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  group_name VARCHAR(40) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_categories_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS builders (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  name VARCHAR(160) NOT NULL,
  since_year INT NOT NULL,
  projects_delivered INT NOT NULL,
  verification VARCHAR(40) NOT NULL,
  logo_tone INT NOT NULL,
  sort_order INT NOT NULL,
  user_id BIGINT NULL,
  contact_name VARCHAR(120) NOT NULL DEFAULT '',
  business_email VARCHAR(255) NOT NULL DEFAULT '',
  business_phone VARCHAR(32) NOT NULL DEFAULT '',
  address VARCHAR(200) NOT NULL DEFAULT '',
  website VARCHAR(160) NOT NULL DEFAULT '',
  cin VARCHAR(40) NOT NULL DEFAULT '',
  rera_no VARCHAR(80) NOT NULL DEFAULT '',
  gstin VARCHAR(20) NOT NULL DEFAULT '',
  logo_path VARCHAR(255) NULL,
  profile_saved TINYINT(1) NOT NULL DEFAULT 0,
  rejection_reason VARCHAR(240) NOT NULL DEFAULT '',
  rejected_at DATETIME NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_builders_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_builders_user_id UNIQUE (user_id),
  CONSTRAINT fk_builders_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_builders_verification (verification)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS builder_documents (
  id BIGINT NOT NULL AUTO_INCREMENT,
  builder_id BIGINT NOT NULL,
  kind VARCHAR(20) NOT NULL,
  file_name VARCHAR(160) NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_builder_documents_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  CONSTRAINT uq_builder_documents_builder_kind UNIQUE (builder_id, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS builder_profile_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_builder_profile_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_builder_profile_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS builder_upload_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_builder_upload_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_builder_upload_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  builder_id BIGINT NOT NULL,
  name VARCHAR(160) NOT NULL,
  city VARCHAR(80) NOT NULL,
  locality VARCHAR(80) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  art_seed INT NOT NULL,
  construction VARCHAR(40) NOT NULL,
  possession CHAR(7) NOT NULL,
  status VARCHAR(40) NOT NULL,
  rera VARCHAR(80) NOT NULL,
  amenities JSON NOT NULL,
  sort_order INT NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  address VARCHAR(200) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT '',
  total_units INT NOT NULL DEFAULT 0,
  available_units INT NOT NULL DEFAULT 0,
  idempotency_key VARCHAR(80) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_projects_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_projects_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT fk_projects_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_projects_city (city),
  KEY ix_projects_status (status),
  KEY ix_projects_builder_id (builder_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_create_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_project_create_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_project_create_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS properties (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  project_id BIGINT NOT NULL,
  builder_id BIGINT NOT NULL,
  group_id BIGINT NULL,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  config VARCHAR(40) NOT NULL,
  city VARCHAR(80) NOT NULL,
  locality VARCHAR(80) NOT NULL,
  price BIGINT NOT NULL,
  area INT NOT NULL,
  plot_area INT NOT NULL,
  beds INT NOT NULL,
  baths INT NOT NULL,
  status VARCHAR(40) NOT NULL,
  possession CHAR(7) NOT NULL,
  listing_status VARCHAR(40) NOT NULL,
  art_seed INT NOT NULL,
  sort_order INT NOT NULL,
  inventory INT NOT NULL DEFAULT 0,
  idempotency_key VARCHAR(80) NULL,
  pricing JSON NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_properties_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_properties_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT fk_properties_project_id FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_properties_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_properties_city (city),
  KEY ix_properties_category (category),
  KEY ix_properties_status (status),
  KEY ix_properties_listing_status (listing_status),
  KEY ix_properties_builder_id (builder_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS property_create_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_property_create_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_property_create_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pricing_save_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_pricing_save_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_pricing_save_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS groups (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  property_id BIGINT NOT NULL,
  project_id BIGINT NOT NULL,
  builder_id BIGINT NOT NULL,
  name VARCHAR(160) NOT NULL,
  group_type VARCHAR(40) NOT NULL,
  status VARCHAR(60) NOT NULL,
  flagged TINYINT(1) NOT NULL DEFAULT 0,
  regular_price BIGINT NOT NULL,
  max_saving BIGINT NOT NULL,
  interested_count INT NOT NULL,
  verified_count INT NOT NULL,
  closing_on DATE NOT NULL,
  tiers JSON NOT NULL,
  updates JSON NOT NULL DEFAULT ('[]'),
  sort_order INT NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  conditions VARCHAR(240) NOT NULL DEFAULT '',
  eligible VARCHAR(80) NOT NULL DEFAULT '',
  max_buyers INT NOT NULL DEFAULT 0,
  starts_on DATE NULL,
  expires_on DATE NULL,
  idempotency_key VARCHAR(80) NULL,
  creator_user_id BIGINT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_groups_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_groups_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT fk_groups_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  CONSTRAINT fk_groups_project_id FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_groups_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  CONSTRAINT fk_groups_creator_user_id FOREIGN KEY (creator_user_id) REFERENCES users (id),
  KEY ix_groups_status (status),
  KEY ix_groups_builder_id (builder_id),
  KEY ix_groups_type_status (group_type, status),
  KEY ix_groups_creator_user_id (creator_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS offer_save_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_offer_save_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_offer_save_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE properties
  ADD CONSTRAINT fk_properties_group_id FOREIGN KEY (group_id) REFERENCES groups (id);

CREATE TABLE IF NOT EXISTS saved_properties (
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, property_id),
  CONSTRAINT fk_saved_properties_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_saved_properties_property_id FOREIGN KEY (property_id) REFERENCES properties (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS compared_properties (
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, property_id),
  CONSTRAINT fk_compared_properties_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_compared_properties_property_id FOREIGN KEY (property_id) REFERENCES properties (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_members (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  group_id BIGINT NOT NULL,
  idempotency_key VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, group_id),
  CONSTRAINT uq_group_members_id UNIQUE (id),
  CONSTRAINT fk_group_members_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_group_members_group_id FOREIGN KEY (group_id) REFERENCES groups (id),
  CONSTRAINT uq_group_members_idempotency_key UNIQUE (idempotency_key),
  KEY ix_group_members_group_id (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS join_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_join_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_join_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_acceptances (
  user_id BIGINT NOT NULL,
  group_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, group_id),
  CONSTRAINT fk_group_acceptances_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_group_acceptances_group_id FOREIGN KEY (group_id) REFERENCES groups (id),
  KEY ix_group_acceptances_group_id (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  user_id BIGINT NOT NULL,
  group_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  builder_id BIGINT NOT NULL,
  unit VARCHAR(20) NOT NULL,
  price BIGINT NOT NULL,
  status VARCHAR(40) NOT NULL,
  step TINYINT NOT NULL,
  idempotency_key VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_bookings_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_bookings_user_group UNIQUE (user_id, group_id),
  CONSTRAINT uq_bookings_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT fk_bookings_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_bookings_group_id FOREIGN KEY (group_id) REFERENCES groups (id),
  CONSTRAINT fk_bookings_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  CONSTRAINT fk_bookings_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_bookings_builder_id (builder_id),
  KEY ix_bookings_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_events (
  id BIGINT NOT NULL AUTO_INCREMENT,
  booking_id BIGINT NOT NULL,
  status VARCHAR(40) NOT NULL,
  step TINYINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_booking_events_booking_id FOREIGN KEY (booking_id) REFERENCES bookings (id),
  KEY ix_booking_events_booking_id (booking_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_booking_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_booking_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_visits (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  visit_on DATE NOT NULL,
  slot VARCHAR(16) NOT NULL,
  status VARCHAR(20) NOT NULL,
  note VARCHAR(160) NOT NULL DEFAULT '',
  idempotency_key VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_site_visits_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_site_visits_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  CONSTRAINT uq_site_visits_idempotency_key UNIQUE (idempotency_key),
  KEY ix_site_visits_user_id_visit_on (user_id, visit_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visit_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_visit_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_visit_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visit_save_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_visit_save_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_visit_save_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_messages (
  id BIGINT NOT NULL AUTO_INCREMENT,
  sender_name VARCHAR(120) NOT NULL,
  sender_email VARCHAR(255) NOT NULL,
  topic VARCHAR(80) NOT NULL,
  body VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_outbox (
  id BIGINT NOT NULL AUTO_INCREMENT,
  kind VARCHAR(40) NOT NULL,
  contact_message_id BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL,
  attempts INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_notification_outbox_contact_message_id
    FOREIGN KEY (contact_message_id) REFERENCES contact_messages (id),
  KEY ix_notification_outbox_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_reads (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  source_key VARCHAR(40) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_notification_reads_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT uq_notification_reads_user_key UNIQUE (user_id, source_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiry_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_enquiry_attempts_ip (ip),
  KEY ix_enquiry_attempts_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buyer_enquiries (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  message VARCHAR(500) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'New',
  follow_up VARCHAR(240) NOT NULL DEFAULT '',
  idempotency_key VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_buyer_enquiries_seed_key UNIQUE (seed_key),
  CONSTRAINT uq_buyer_enquiries_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT fk_buyer_enquiries_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_buyer_enquiries_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  KEY ix_buyer_enquiries_property_id (property_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiry_create_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_enquiry_create_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_enquiry_create_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiry_save_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_enquiry_save_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_enquiry_save_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS complaints (
  id BIGINT NOT NULL AUTO_INCREMENT,
  seed_key VARCHAR(16) NOT NULL,
  user_id BIGINT NULL,
  raised_by VARCHAR(120) NOT NULL,
  against_text VARCHAR(160) NOT NULL,
  subject VARCHAR(160) NOT NULL,
  details VARCHAR(2000) NOT NULL,
  priority VARCHAR(20) NOT NULL,
  status VARCHAR(40) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_complaints_seed_key UNIQUE (seed_key),
  CONSTRAINT fk_complaints_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_complaints_user_id (user_id),
  KEY ix_complaints_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS complaint_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_complaint_attempts_ip_created_at (ip, created_at),
  KEY ix_complaint_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_key VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body VARCHAR(240) NOT NULL,
  sort_order INT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_notification_templates_key UNIQUE (template_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT NOT NULL AUTO_INCREMENT,
  actor_user_id BIGINT NULL,
  actor_label VARCHAR(160) NOT NULL,
  action VARCHAR(80) NOT NULL,
  target VARCHAR(240) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_audit_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES users (id),
  KEY ix_audit_events_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_settings (
  id BIGINT NOT NULL,
  max_group_days INT NOT NULL,
  min_tier_gap INT NOT NULL,
  require_phone TINYINT(1) NOT NULL,
  auto_expire TINYINT(1) NOT NULL,
  moderation TINYINT(1) NOT NULL,
  platform_fee DECIMAL(5,2) NOT NULL,
  gst_residential_uc DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  gst_other_uc DECIMAL(5,2) NOT NULL DEFAULT 12.00,
  gst_ready DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  stamp_duty_pct DECIMAL(5,2) NOT NULL DEFAULT 7.00,
  disclaimer VARCHAR(500) NOT NULL,
  support_email VARCHAR(255) NOT NULL DEFAULT '',
  support_phone VARCHAR(32) NOT NULL DEFAULT '',
  support_hours VARCHAR(120) NOT NULL DEFAULT '',
  support_address VARCHAR(200) NOT NULL DEFAULT '',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS testimonials (
  id BIGINT NOT NULL AUTO_INCREMENT,
  author_name VARCHAR(120) NOT NULL,
  role VARCHAR(80) NOT NULL,
  body VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_password_reset_tokens_hash UNIQUE (token_hash),
  CONSTRAINT fk_password_reset_tokens_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_password_reset_tokens_user_id (user_id),
  KEY ix_password_reset_tokens_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_mail (
  id BIGINT NOT NULL AUTO_INCREMENT,
  token_id BIGINT NOT NULL,
  send_token VARCHAR(128) NULL,
  status VARCHAR(20) NOT NULL,
  attempts INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_password_reset_mail_token_id UNIQUE (token_id),
  CONSTRAINT fk_password_reset_mail_token_id FOREIGN KEY (token_id) REFERENCES password_reset_tokens (id),
  KEY ix_password_reset_mail_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_password_reset_attempts_email (email),
  KEY ix_password_reset_attempts_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_create_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_group_create_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  KEY ix_group_create_attempts_user_id_created_at (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_media (
  id BIGINT NOT NULL AUTO_INCREMENT,
  project_id BIGINT NOT NULL,
  builder_id BIGINT NOT NULL,
  kind VARCHAR(40) NOT NULL,
  file_name VARCHAR(160) NOT NULL,
  stored_path VARCHAR(240) NOT NULL,
  status VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_project_media_project_id FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_project_media_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_project_media_project_id_status (project_id, status),
  KEY ix_project_media_builder_id (builder_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recently_viewed (
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  viewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, property_id),
  CONSTRAINT fk_recently_viewed_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_recently_viewed_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  KEY ix_recently_viewed_user_viewed_at (user_id, viewed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_invites (
  id BIGINT NOT NULL AUTO_INCREMENT,
  group_id BIGINT NOT NULL,
  inviter_user_id BIGINT NOT NULL,
  channel VARCHAR(20) NOT NULL,
  recipient VARCHAR(255) NOT NULL DEFAULT '',
  token_hash CHAR(64) NOT NULL,
  status VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_group_invites_token_hash UNIQUE (token_hash),
  CONSTRAINT fk_group_invites_group_id FOREIGN KEY (group_id) REFERENCES groups (id),
  CONSTRAINT fk_group_invites_inviter_user_id FOREIGN KEY (inviter_user_id) REFERENCES users (id),
  KEY ix_group_invites_group_id (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
