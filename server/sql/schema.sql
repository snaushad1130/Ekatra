-- Current table shape for sign-in, sign-up, the buyer account, the guest home,
-- explore, group buying, joining a group, compare, and the contact form.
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
  PRIMARY KEY (id),
  CONSTRAINT uq_builders_seed_key UNIQUE (seed_key),
  KEY ix_builders_verification (verification)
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
  PRIMARY KEY (id),
  CONSTRAINT uq_projects_seed_key UNIQUE (seed_key),
  CONSTRAINT fk_projects_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_projects_city (city),
  KEY ix_projects_status (status),
  KEY ix_projects_builder_id (builder_id)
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
  PRIMARY KEY (id),
  CONSTRAINT uq_properties_seed_key UNIQUE (seed_key),
  CONSTRAINT fk_properties_project_id FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_properties_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_properties_city (city),
  KEY ix_properties_category (category),
  KEY ix_properties_status (status),
  KEY ix_properties_listing_status (listing_status),
  KEY ix_properties_builder_id (builder_id)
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
  regular_price BIGINT NOT NULL,
  max_saving BIGINT NOT NULL,
  interested_count INT NOT NULL,
  verified_count INT NOT NULL,
  closing_on DATE NOT NULL,
  tiers JSON NOT NULL,
  sort_order INT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_groups_seed_key UNIQUE (seed_key),
  CONSTRAINT fk_groups_property_id FOREIGN KEY (property_id) REFERENCES properties (id),
  CONSTRAINT fk_groups_project_id FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_groups_builder_id FOREIGN KEY (builder_id) REFERENCES builders (id),
  KEY ix_groups_status (status),
  KEY ix_groups_builder_id (builder_id),
  KEY ix_groups_type_status (group_type, status)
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
  user_id BIGINT NOT NULL,
  group_id BIGINT NOT NULL,
  idempotency_key VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, group_id),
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

CREATE TABLE IF NOT EXISTS enquiry_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT,
  ip VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_enquiry_attempts_ip (ip),
  KEY ix_enquiry_attempts_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS testimonials (
  id BIGINT NOT NULL AUTO_INCREMENT,
  author_name VARCHAR(120) NOT NULL,
  role VARCHAR(80) NOT NULL,
  body VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
