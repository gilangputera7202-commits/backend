-- Additive migration: BKK Poster Showcase (4-10 posters), Reusable Media Embeds, and Video/Embed columns on NewsArticle

-- 1. Create bkk_posters table
CREATE TABLE `bkk_posters` (
  `id` VARCHAR(191) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `company_name` VARCHAR(180) NOT NULL,
  `category` ENUM('LOWONGAN', 'MAGANG', 'CAMPUS_HIRING', 'INFO_BKK') NOT NULL DEFAULT 'LOWONGAN',
  `image_url` VARCHAR(500) NOT NULL,
  `caption` TEXT NULL,
  `link_url` VARCHAR(500) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  INDEX `bkk_posters_is_active_sort_order_idx`(`is_active`, `sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Create media_embeds table (reusable Instagram/YouTube/TikTok/Video embeds across multiple pages)
CREATE TABLE `media_embeds` (
  `id` VARCHAR(191) NOT NULL,
  `title` VARCHAR(220) NOT NULL,
  `platform` ENUM('INSTAGRAM', 'YOUTUBE', 'TIKTOK', 'VIDEO_UPLOAD') NOT NULL DEFAULT 'INSTAGRAM',
  `source_url` VARCHAR(500) NOT NULL,
  `caption` TEXT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `target_pages` JSON NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `media_embeds_source_url_key`(`source_url`),
  INDEX `media_embeds_is_active_sort_order_idx`(`is_active`, `sort_order`),
  INDEX `media_embeds_platform_is_active_idx`(`platform`, `is_active`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Add optional video_url, embed_url, embed_id columns to news_articles
ALTER TABLE `news_articles`
  ADD COLUMN `video_url` VARCHAR(500) NULL,
  ADD COLUMN `embed_url` VARCHAR(500) NULL,
  ADD COLUMN `embed_id` VARCHAR(191) NULL;

CREATE INDEX `news_articles_embed_id_idx` ON `news_articles`(`embed_id`);

ALTER TABLE `news_articles`
  ADD CONSTRAINT `news_articles_embed_id_fkey`
  FOREIGN KEY (`embed_id`) REFERENCES `media_embeds`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
