-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `role` ENUM('SUPER_ADMIN', 'HUMAS_EDITOR', 'BKK_OFFICER', 'SPMB_PANITIA') NOT NULL DEFAULT 'HUMAS_EDITOR',
    `avatar_url` VARCHAR(500) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `failed_login_count` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_is_active_idx`(`role`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `admin_sessions` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `refresh_token_hash` VARCHAR(255) NOT NULL,
    `ip_address` VARCHAR(64) NULL,
    `user_agent` VARCHAR(500) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `admin_sessions_user_id_expires_at_idx`(`user_id`, `expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `actor_email` VARCHAR(191) NULL,
    `action` VARCHAR(80) NOT NULL,
    `entity` VARCHAR(80) NOT NULL,
    `entity_id` VARCHAR(100) NULL,
    `summary` VARCHAR(500) NOT NULL,
    `metadata` JSON NULL,
    `ip_address` VARCHAR(64) NULL,
    `user_agent` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entity_created_at_idx`(`entity`, `created_at`),
    INDEX `audit_logs_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_assets` (
    `id` VARCHAR(191) NOT NULL,
    `filename` VARCHAR(255) NOT NULL,
    `original_name` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `url` VARCHAR(500) NOT NULL,
    `folder` VARCHAR(80) NOT NULL DEFAULT 'general',
    `uploaded_by_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `media_assets_folder_created_at_idx`(`folder`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `announcements` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `summary` TEXT NOT NULL,
    `content` LONGTEXT NOT NULL,
    `category` ENUM('SPMB', 'AKADEMIK', 'BKK', 'PRESTASI', 'UMUM') NOT NULL DEFAULT 'UMUM',
    `priority` ENUM('NORMAL', 'IMPORTANT', 'URGENT') NOT NULL DEFAULT 'NORMAL',
    `is_pinned` BOOLEAN NOT NULL DEFAULT false,
    `attachment_url` VARCHAR(500) NULL,
    `attachment_label` VARCHAR(150) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'PUBLISHED',
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NULL,
    `author_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `announcements_slug_key`(`slug`),
    INDEX `announcements_status_is_pinned_published_at_idx`(`status`, `is_pinned`, `published_at`),
    INDEX `announcements_category_status_idx`(`category`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `programs` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `short_name` VARCHAR(80) NOT NULL,
    `tagline` VARCHAR(300) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `accent_color` VARCHAR(30) NOT NULL DEFAULT '#007cc3',
    `hero_bg_url` VARCHAR(500) NULL,
    `hero_student_left_url` VARCHAR(500) NULL,
    `hero_student_right_url` VARCHAR(500) NULL,
    `head_of_program` VARCHAR(150) NULL,
    `quota_info` VARCHAR(120) NULL,
    `competencies` JSON NOT NULL,
    `career_prospects` JSON NOT NULL,
    `tools_and_tech` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `programs_slug_key`(`slug`),
    UNIQUE INDEX `programs_code_key`(`code`),
    INDEX `programs_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `program_projects` (
    `id` VARCHAR(191) NOT NULL,
    `program_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `student_author` VARCHAR(180) NOT NULL,
    `batch_year` VARCHAR(40) NULL,
    `description` TEXT NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `demo_url` VARCHAR(500) NULL,
    `tags` JSON NOT NULL,
    `is_featured` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `program_projects_program_id_sort_order_idx`(`program_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `achievements` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `rank_title` VARCHAR(120) NOT NULL,
    `level` ENUM('KABUPATEN', 'PROVINSI', 'NASIONAL', 'INTERNASIONAL') NOT NULL DEFAULT 'PROVINSI',
    `year` INTEGER NOT NULL,
    `competition_name` VARCHAR(220) NOT NULL,
    `organizer` VARCHAR(200) NOT NULL,
    `student_names` VARCHAR(255) NOT NULL,
    `program_id` VARCHAR(191) NULL,
    `category` VARCHAR(100) NOT NULL DEFAULT 'Akademik & Vokasi',
    `description` TEXT NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `certificate_url` VARCHAR(500) NULL,
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'PUBLISHED',
    `achieved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `achievements_slug_key`(`slug`),
    INDEX `achievements_status_year_level_idx`(`status`, `year`, `level`),
    INDEX `achievements_is_featured_status_idx`(`is_featured`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `news_articles` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `excerpt` TEXT NOT NULL,
    `content` LONGTEXT NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `image_url` VARCHAR(500) NOT NULL,
    `author_name` VARCHAR(150) NOT NULL DEFAULT 'Humas SMK Marhas',
    `author_role` VARCHAR(150) NOT NULL DEFAULT 'Redaksi Sekolah',
    `read_time` VARCHAR(40) NOT NULL DEFAULT '4 mnt baca',
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `views_count` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'PUBLISHED',
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `author_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `news_articles_slug_key`(`slug`),
    INDEX `news_articles_status_is_featured_published_at_idx`(`status`, `is_featured`, `published_at`),
    INDEX `news_articles_category_status_idx`(`category`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `industry_partners` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `logo_url` VARCHAR(500) NOT NULL,
    `website_url` VARCHAR(500) NULL,
    `sector` VARCHAR(120) NOT NULL DEFAULT 'Manufaktur & Teknologi',
    `city` VARCHAR(100) NULL,
    `is_wordmark` BOOLEAN NOT NULL DEFAULT false,
    `marquee_row` INTEGER NOT NULL DEFAULT 1,
    `is_featured` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `industry_partners_slug_key`(`slug`),
    INDEX `industry_partners_is_featured_sort_order_idx`(`is_featured`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bkk_jobs` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(220) NOT NULL,
    `company_name` VARCHAR(180) NOT NULL,
    `company_logo` VARCHAR(500) NULL,
    `partner_id` VARCHAR(191) NULL,
    `major` ENUM('SEMUA', 'PPLG', 'TEKNIK_MESIN') NOT NULL DEFAULT 'SEMUA',
    `job_type` ENUM('FULL_TIME', 'MAGANG_PKL') NOT NULL DEFAULT 'FULL_TIME',
    `location` VARCHAR(150) NOT NULL,
    `city_tag` VARCHAR(80) NOT NULL DEFAULT 'Bandung',
    `salary_range` VARCHAR(150) NOT NULL,
    `quota` VARCHAR(80) NOT NULL,
    `deadline` DATETIME(3) NULL,
    `deadline_label` VARCHAR(80) NOT NULL,
    `summary` TEXT NOT NULL,
    `skills` JSON NOT NULL,
    `requirements` JSON NOT NULL,
    `documents` JSON NOT NULL,
    `is_urgent` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('OPEN', 'CLOSED', 'DRAFT') NOT NULL DEFAULT 'OPEN',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bkk_jobs_slug_key`(`slug`),
    INDEX `bkk_jobs_status_major_job_type_idx`(`status`, `major`, `job_type`),
    INDEX `bkk_jobs_city_tag_status_idx`(`city_tag`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bkk_applications` (
    `id` VARCHAR(191) NOT NULL,
    `job_id` VARCHAR(191) NOT NULL,
    `applicant_name` VARCHAR(160) NOT NULL,
    `whatsapp` VARCHAR(40) NOT NULL,
    `email` VARCHAR(191) NULL,
    `batch_class` VARCHAR(80) NULL,
    `major` VARCHAR(80) NOT NULL,
    `portfolio_url` VARCHAR(500) NULL,
    `cover_note` TEXT NULL,
    `status` ENUM('NEW', 'REVIEWING', 'INTERVIEW', 'ACCEPTED', 'REJECTED') NOT NULL DEFAULT 'NEW',
    `admin_notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bkk_applications_job_id_status_idx`(`job_id`, `status`),
    INDEX `bkk_applications_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teachers_staff` (
    `id` VARCHAR(191) NOT NULL,
    `full_name` VARCHAR(160) NOT NULL,
    `nip_nuptk` VARCHAR(60) NULL,
    `role_title` VARCHAR(160) NOT NULL,
    `unit` VARCHAR(120) NOT NULL,
    `bio` TEXT NULL,
    `photo_url` VARCHAR(500) NULL,
    `is_leadership` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `teachers_staff_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `facilities` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `subtitle` VARCHAR(200) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `specs` JSON NOT NULL,
    `capacity` VARCHAR(100) NOT NULL,
    `image_url` VARCHAR(500) NOT NULL,
    `show_on_home` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `facilities_slug_key`(`slug`),
    INDEX `facilities_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `extracurriculars` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `schedule` VARCHAR(120) NOT NULL,
    `coach_name` VARCHAR(150) NULL,
    `description` TEXT NOT NULL,
    `achievements_note` VARCHAR(255) NULL,
    `image_url` VARCHAR(500) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `extracurriculars_slug_key`(`slug`),
    INDEX `extracurriculars_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gallery_items` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `caption` TEXT NULL,
    `image_url` VARCHAR(500) NOT NULL,
    `event_date` VARCHAR(60) NULL,
    `is_featured` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `gallery_items_category_sort_order_idx`(`category`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `testimonials` (
    `id` VARCHAR(191) NOT NULL,
    `headline` VARCHAR(200) NOT NULL,
    `quote` TEXT NOT NULL,
    `author_name` VARCHAR(150) NOT NULL,
    `author_role` VARCHAR(160) NOT NULL,
    `image_url` VARCHAR(500) NOT NULL,
    `image_bg` VARCHAR(60) NOT NULL DEFAULT 'bg-[#dce9fe]',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `testimonials_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faqs` (
    `id` VARCHAR(191) NOT NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `category` VARCHAR(80) NOT NULL DEFAULT 'SPMB & Umum',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `faqs_is_active_sort_order_idx`(`is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contact_inquiries` (
    `id` VARCHAR(191) NOT NULL,
    `first_name` VARCHAR(100) NOT NULL,
    `last_name` VARCHAR(100) NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(50) NULL,
    `subject` VARCHAR(200) NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('UNREAD', 'READ', 'REPLIED', 'ARCHIVED') NOT NULL DEFAULT 'UNREAD',
    `internal_notes` TEXT NULL,
    `ip_address` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `contact_inquiries_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `school_settings` (
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,
    `description` VARCHAR(255) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `admin_sessions` ADD CONSTRAINT `admin_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_uploaded_by_id_fkey` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `program_projects` ADD CONSTRAINT `program_projects_program_id_fkey` FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `achievements` ADD CONSTRAINT `achievements_program_id_fkey` FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `news_articles` ADD CONSTRAINT `news_articles_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bkk_jobs` ADD CONSTRAINT `bkk_jobs_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `industry_partners`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bkk_applications` ADD CONSTRAINT `bkk_applications_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `bkk_jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
