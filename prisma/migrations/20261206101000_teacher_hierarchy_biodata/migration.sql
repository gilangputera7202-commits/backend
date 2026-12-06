-- Add slug, biodata fields, and hierarchy reporting relation onto teachers_staff
ALTER TABLE `teachers_staff`
    ADD COLUMN `slug` VARCHAR(191) NULL,
    ADD COLUMN `education` VARCHAR(255) NULL,
    ADD COLUMN `expertise` VARCHAR(255) NULL,
    ADD COLUMN `experience` TEXT NULL,
    ADD COLUMN `email` VARCHAR(160) NULL,
    ADD COLUMN `reports_to_id` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `teachers_staff_slug_key` ON `teachers_staff`(`slug`);

-- CreateIndex
CREATE INDEX `teachers_staff_reports_to_id_idx` ON `teachers_staff`(`reports_to_id`);

-- AddForeignKey
ALTER TABLE `teachers_staff` ADD CONSTRAINT `teachers_staff_reports_to_id_fkey` FOREIGN KEY (`reports_to_id`) REFERENCES `teachers_staff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
