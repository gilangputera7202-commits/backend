-- AlterTable
ALTER TABLE `facilities`
    ADD COLUMN `images` JSON NULL;

-- AlterTable
ALTER TABLE `teachers_staff`
    ADD COLUMN `is_featured` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `hierarchy_level` INTEGER NOT NULL DEFAULT 4;

-- CreateIndex
CREATE INDEX `teachers_staff_is_active_hierarchy_level_sort_order_idx` ON `teachers_staff`(`is_active`, `hierarchy_level`, `sort_order`);
