-- CreateTable
CREATE TABLE `api_doc_documents` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(220) NOT NULL,
    `tab` VARCHAR(40) NOT NULL DEFAULT 'api',
    `group_name` VARCHAR(100) NOT NULL DEFAULT 'Dokumen Unggahan',
    `summary` VARCHAR(400) NULL,
    `content` LONGTEXT NOT NULL,
    `openapi_spec` JSON NULL,
    `original_name` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL DEFAULT 'text/markdown',
    `size_bytes` INTEGER NOT NULL DEFAULT 0,
    `file_url` VARCHAR(500) NULL,
    `uploaded_by_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `api_doc_documents_slug_key`(`slug`),
    INDEX `api_doc_documents_tab_group_name_created_at_idx`(`tab`, `group_name`, `created_at`),
    INDEX `api_doc_documents_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `api_doc_documents` ADD CONSTRAINT `api_doc_documents_uploaded_by_id_fkey` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
