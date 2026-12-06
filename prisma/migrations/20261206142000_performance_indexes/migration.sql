-- CreateIndex
CREATE INDEX `admin_sessions_revoked_at_expires_at_idx` ON `admin_sessions`(`revoked_at`, `expires_at`);

-- CreateIndex
CREATE INDEX `admin_sessions_refresh_token_hash_idx` ON `admin_sessions`(`refresh_token_hash`);

-- CreateIndex
CREATE INDEX `announcements_status_expires_at_published_at_idx` ON `announcements`(`status`, `expires_at`, `published_at`);

-- CreateIndex
CREATE INDEX `audit_logs_created_at_idx` ON `audit_logs`(`created_at`);

-- CreateIndex
CREATE INDEX `bkk_jobs_status_created_at_idx` ON `bkk_jobs`(`status`, `created_at`);

-- CreateIndex
CREATE INDEX `media_assets_created_at_idx` ON `media_assets`(`created_at`);

-- CreateIndex
CREATE INDEX `media_assets_mime_type_created_at_idx` ON `media_assets`(`mime_type`, `created_at`);

-- CreateIndex
CREATE INDEX `news_articles_status_published_at_idx` ON `news_articles`(`status`, `published_at`);

-- RenameIndex
ALTER TABLE `achievements` RENAME INDEX `achievements_program_id_fkey` TO `achievements_program_id_idx`;
