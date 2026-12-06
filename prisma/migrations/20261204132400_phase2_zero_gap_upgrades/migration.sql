-- AlterTable
ALTER TABLE `bkk_applications`
    ADD COLUMN `tracking_code` VARCHAR(40) NULL,
    ADD COLUMN `cv_url` VARCHAR(500) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `bkk_applications_tracking_code_key` ON `bkk_applications`(`tracking_code`);

-- CreateTable
CREATE TABLE `analytics_events_daily` (
    `id` VARCHAR(191) NOT NULL,
    `event_date` VARCHAR(12) NOT NULL,
    `metric_key` VARCHAR(80) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `analytics_events_daily_event_date_idx`(`event_date`),
    UNIQUE INDEX `analytics_events_daily_event_date_metric_key_key`(`event_date`, `metric_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
