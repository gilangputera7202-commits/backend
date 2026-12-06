-- AlterTable
ALTER TABLE `facilities`
    ADD COLUMN `campus` ENUM('KAMPUS_1', 'KAMPUS_2') NOT NULL DEFAULT 'KAMPUS_1',
    ADD COLUMN `gallery_images` JSON NULL;

-- CreateIndex
CREATE INDEX `facilities_is_active_campus_sort_order_idx` ON `facilities`(`is_active`, `campus`, `sort_order`);

-- AlterTable
ALTER TABLE `extracurriculars`
    ADD COLUMN `objectives` JSON NULL,
    ADD COLUMN `activities` JSON NULL,
    ADD COLUMN `gallery_images` JSON NULL,
    ADD COLUMN `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'PUBLISHED';

-- CreateIndex
CREATE INDEX `extracurriculars_status_is_active_sort_order_idx` ON `extracurriculars`(`status`, `is_active`, `sort_order`);

-- AlterTable
ALTER TABLE `gallery_items`
    ADD COLUMN `media_type` ENUM('PHOTO', 'VIDEO') NOT NULL DEFAULT 'PHOTO',
    ADD COLUMN `video_url` VARCHAR(500) NULL;

-- CreateIndex
CREATE INDEX `gallery_items_media_type_category_sort_order_idx` ON `gallery_items`(`media_type`, `category`, `sort_order`);
