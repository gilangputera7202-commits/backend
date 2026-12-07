import {
  AchievementLevel,
  AdminRole,
  AnnouncementCategory,
  AnnouncementPriority,
  ApplicationStatus,
  BkkPosterCategory,
  EmbedPlatform,
  InquiryStatus,
  JobMajor,
  JobStatus,
  JobType,
  PrismaClient,
  PublishStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function hashSecret(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function main() {
  console.log('🌱 Memulai proses seeding database SMK Marhas Margahayu...');

  // 1. Admin Users
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@smkmarhas.sch.id';
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'MarhasUnggul#2027!';
  const adminName = process.env.INITIAL_ADMIN_NAME || 'Super Admin SMK Marhas';

  const superAdmin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
    create: {
      email: adminEmail,
      passwordHash: await hashSecret(adminPassword),
      fullName: adminName,
      role: AdminRole.SUPER_ADMIN,
      avatarUrl: '/images/logo-marhas.webp',
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'humas@smkmarhas.sch.id' },
    update: { isActive: true },
    create: {
      email: 'humas@smkmarhas.sch.id',
      passwordHash: await hashSecret('MarhasHumas#2027!'),
      fullName: 'Redaksi Humas SMK Marhas',
      role: AdminRole.HUMAS_EDITOR,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'bkk@smkmarhas.sch.id' },
    update: { isActive: true },
    create: {
      email: 'bkk@smkmarhas.sch.id',
      passwordHash: await hashSecret('MarhasBkk#2027!'),
      fullName: 'Koordinator BKK SMK Marhas',
      role: AdminRole.BKK_OFFICER,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'spmb@smkmarhas.sch.id' },
    update: { isActive: true },
    create: {
      email: 'spmb@smkmarhas.sch.id',
      passwordHash: await hashSecret('MarhasSpmb#2027!'),
      fullName: 'Panitia SPMB SMK Marhas',
      role: AdminRole.SPMB_PANITIA,
      isActive: true,
    },
  });

  // 2. School Settings
  const settingsData = [
    {
      key: 'general_info',
      description: 'Informasi umum identitas sekolah dan kepala sekolah',
      value: {
        schoolName: 'SMK Marhas Margahayu',
        shortTitle: 'SMK Pusat Keunggulan',
        npsn: '20227948',
        accreditation: 'Terakreditasi A (Unggul)',
        principalName: 'Hj. Siti Maryam, S.H., M.M.',
        principalPhoto: '/images/kepsek-cutout.webp',
        tagline:
          'Mencetak lulusan berakhlak mulia, kompeten secara teknis, dan siap bersaing di dunia industri modern.',
      },
    },
    {
      key: 'contact_info',
      description: 'Kontak resmi, alamat kampus, dan tautan media sosial',
      value: {
        address:
          'Jl. Terusan Kopo No.385/299, Margahayu Sel., Kec. Margahayu, Kabupaten Bandung, Jawa Barat 40226',
        whatsapp: '+62 811-2120-040',
        whatsappUrl: 'https://wa.me/628112120040',
        email: 'smkmarhasmargahayu2004@gmail.com',
        instagramUrl: 'https://www.instagram.com/marhasupdate/',
        tiktokUrl: 'https://www.tiktok.com/@marhasupdate',
        youtubeUrl: 'https://www.youtube.com/@smkmarhasmargahayu',
        facebookUrl:
          'https://www.facebook.com/search/top?q=SMK%20Marhas%20Margahayu',
        mapsEmbedUrl:
          'https://www.google.com/maps?q=SMK+MARHAS+Margahayu+Bandung&t=m&z=16&ie=UTF8&iwloc=&output=embed',
      },
    },
    {
      key: 'spmb_config',
      description: 'Pengaturan portal dan informasi SPMB aktif',
      value: {
        academicYear: '2027/2028',
        waveLabel: 'Gelombang 1 - Jalur Prestasi & Reguler Dibuka',
        portalUrl: 'https://spmb.smkmarhas.sch.id/',
        isOpen: true,
        highlightNote:
          'Potongan Dana Pengembangan Pendidikan khusus pendaftar Gelombang 1.',
      },
    },
    {
      key: 'hero_stats',
      description: 'Statistik sorotan sekolah untuk beranda dan halaman publik',
      value: {
        activeStudents: '1.250+',
        industryPartners: '50+',
        absorptionRate: '94%',
        certifiedTeachers: '65+',
      },
    },
    {
      key: 'media_upload_policy',
      description:
        'Kebijakan pengaman unggahan video/gambar/PDF dan toggle embed media sosial eksternal',
      value: {
        allowVideoUpload: true,
        maxVideoSizeMb: 25,
        maxImageSizeMb: 5,
        maxDocSizeMb: 10,
        allowExternalEmbeds: true,
      },
    },
  ];

  for (const item of settingsData) {
    await prisma.schoolSetting.upsert({
      where: { key: item.key },
      update: { value: item.value, description: item.description },
      create: item,
    });
  }

  // 3. Programs (Jurusan) & Student Projects
  const pplg = await prisma.program.upsert({
    where: { slug: 'pplg' },
    update: { headOfProgram: 'H. M. Taufik Azhari, S.T., Gr.' },
    create: {
      slug: 'pplg',
      code: 'PPLG',
      name: 'Pengembangan Perangkat Lunak dan Gim',
      shortName: 'PPLG / RPL',
      tagline:
        'Cetak talenta digital di bidang web full-stack, aplikasi mobile, cloud, dan pengembangan gim siap industri.',
      description:
        'Program Keahlian Pengembangan Perangkat Lunak dan Gim (PPLG) SMK Marhas Margahayu dirancang bersama praktisi software house dan mitra teknologi nasional. Siswa menguasai rekayasa perangkat lunak modern mulai dari riset UI/UX, arsitektur REST API & database relasional, pemrograman aplikasi web & mobile, pengujian kualitas perangkat lunak (QA), hingga pembuatan gim interaktif 2D/3D.',
      accentColor: '#007cc3',
      heroBgUrl: '/images/fasilitas-coding.webp',
      heroStudentLeftUrl: '/images/pplg-student-left.webp',
      heroStudentRightUrl: '/images/pplg-student-right.webp',
      headOfProgram: 'H. M. Taufik Azhari, S.T., Gr.',
      quotaInfo: '4 Rombel · 144 Kursi SPMB 2027',
      competencies: [
        {
          title: 'Full-Stack Web Engineering',
          desc: 'Membangun aplikasi web modern menggunakan TypeScript, React/Next.js, NestJS/Node.js, dan database MySQL/PostgreSQL.',
        },
        {
          title: 'Mobile App & UI/UX Design',
          desc: 'Merancang desain antarmuka berpusat pada pengguna di Figma serta implementasi aplikasi Android lintas perangkat.',
        },
        {
          title: 'Game Development 2D & 3D',
          desc: 'Mengembangkan mekanika gim edukasi dan interaktif menggunakan engine modern, aset visual, serta logika fisika.',
        },
        {
          title: 'DevOps, Git & Software QA',
          desc: 'Kolaborasi kode dengan Git, pengujian fungsional otomatis, keamanan aplikasi web, serta deployment server Linux/VPS.',
        },
      ],
      careerProspects: [
        'Frontend / Full-Stack Web Developer',
        'Mobile Application Developer',
        'UI/UX Product Designer',
        'Software QA & Automation Engineer',
        'Junior Game Programmer',
        'IT Support & Cloud System Administrator',
      ],
      toolsAndTech: [
        'TypeScript',
        'Next.js',
        'NestJS',
        'MySQL',
        'Tailwind CSS',
        'Figma',
        'Git & GitHub',
        'Unity / Godot',
        'Linux Server',
      ],
      isActive: true,
      sortOrder: 1,
    },
  });

  const tmo = await prisma.program.upsert({
    where: { slug: 'teknik-mesin' },
    update: { headOfProgram: 'Aldi Muhamad Noor, S.T., Gr.' },
    create: {
      slug: 'teknik-mesin',
      code: 'TMO',
      name: 'Teknik Mesin Plus Otomotif',
      shortName: 'Teknik Mesin & Otomotif',
      tagline:
        'Kuasai pemesinan bubut/CNC presisi, CAD/CAM manufaktur, dan teknologi diagnostik otomotif berstandar industri.',
      description:
        'Program Keahlian Teknik Mesin Plus Otomotif memadukan keunggulan manufaktur pemesinan presisi dengan perawatan kendaraan bermotor modern. Melalui workshop berstandar K3 industri dan sinkronisasi kurikulum bersama perusahaan manufaktur Jepang & nasional, siswa ditempa agar mahir mengoperasikan mesin bubut, frais, CNC, gambar teknik CAD, sekaligus diagnostik sistem injeksi elektronik.',
      accentColor: '#ea580c',
      heroBgUrl: '/images/tmo-hero-bg.webp',
      heroStudentLeftUrl: '/images/tmo-student-left.webp',
      heroStudentRightUrl: '/images/tmo-student-right.webp',
      headOfProgram: 'Aldi Muhamad Noor, S.T., Gr.',
      quotaInfo: '5 Rombel · 180 Kursi SPMB 2027',
      competencies: [
        {
          title: 'Pemesinan Bubut & Frais Presisi',
          desc: 'Pengoperasian mesin perkakas konvensional untuk pembuatan poros, roda gigi, ulir, dan komponen logam bertoleransi ketat.',
        },
        {
          title: 'Pemrograman CNC & Gambar CAD/CAM',
          desc: 'Desain komponen mekanik 2D/3D menggunakan perangkat lunak CAD serta simulasi dan eksekusi G-Code mesin CNC.',
        },
        {
          title: 'Teknologi Diagnostik Injeksi Otomotif',
          desc: 'Perawatan berkala kendaraan, kelistrikan bodi, serta analisis sistem bahan bakar injeksi (EFI/PGM-FI) dengan scanner.',
        },
        {
          title: 'Metrologi Industri, Las & Budaya 5R/K3',
          desc: 'Kalibrasi mikrometer & jangka sorong presisi, teknik pengelasan MIG/SMAW, dan disiplin keselamatan kerja pabrik.',
        },
      ],
      careerProspects: [
        'Operator & Programmer Mesin CNC',
        'Teknisi Manufaktur & Bubut Presisi',
        'Quality Control (QC) & Metrologi Inspector',
        'Drafter Mechanical CAD/CAM',
        'Mekanik & Teknisi Diagnostik Otomotif Resmi',
        'Maintenance Technician Lini Produksi',
      ],
      toolsAndTech: [
        'CNC Milling & Lathe',
        'AutoCAD / SolidWorks',
        'Mesin Bubut & Frais',
        'Mikrometer & Dial Indicator',
        'EFI Diagnostic Scanner',
        'Pengelasan MIG',
        'Standar K3 & 5R',
      ],
      isActive: true,
      sortOrder: 2,
    },
  });

  // Reset & recreate student projects cleanly for idempotency
  await prisma.programProject.deleteMany({});
  await prisma.programProject.createMany({
    data: [
      {
        programId: pplg.id,
        title: 'SIMBENGKEL Cloud - Sistem ERP Servis & Suku Cadang',
        studentAuthor: 'Tim LKS PPLG Kelas XII (Rafi & Dimas)',
        batchYear: 'Angkatan 2026',
        description:
          'Aplikasi web terintegrasi untuk antrean servis bengkel, manajemen stok sparepart real-time, dan cetak invoice digital yang meraih Emas LKS Jabar.',
        imageUrl: '/images/fasilitas-coding.webp',
        demoUrl: 'https://smkmarhas.sch.id',
        tags: ['Next.js', 'NestJS', 'MySQL', 'Juara 1 LKS'],
        isFeatured: true,
        sortOrder: 1,
      },
      {
        programId: pplg.id,
        title: 'Marhas Smart Presence - Absensi QR & Geolocation',
        studentAuthor: 'Kelompok PBL XI PPLG 1',
        batchYear: 'Angkatan 2027',
        description:
          'Sistem presensi siswa dan jurnal mengajar guru berbasis pemindaian QR dinamis dengan rekapitulasi otomatis untuk wali kelas dan orang tua.',
        imageUrl: '/images/fasilitas-coding.webp',
        tags: ['TypeScript', 'PWA Mobile', 'REST API'],
        isFeatured: true,
        sortOrder: 2,
      },
      {
        programId: pplg.id,
        title: 'Nusantara Quest - Gim Edukasi Sejarah & Budaya 2D',
        studentAuthor: 'Marhas Game Dev Club',
        batchYear: 'Angkatan 2026',
        description:
          'Gim petualangan platformer edukatif karya siswa PPLG yang mengenalkan ragam budaya Jawa Barat melalui teka-teki interaktif.',
        imageUrl: '/images/bg-pplg.webp',
        tags: ['Game Dev', '2D Art', 'C# / Godot'],
        isFeatured: true,
        sortOrder: 3,
      },
      {
        programId: tmo.id,
        title: 'Komponen Poros Transmisi & Bushing Toleransi 0.02mm',
        studentAuthor: 'Tim Uji Kompetensi XII TMO',
        batchYear: 'Angkatan 2026',
        description:
          'Produk manufaktur hasil pembubutan dan pengefraisan presisi tinggi sesuai standar gambar kerja sertifikasi LSP/BNSP.',
        imageUrl: '/images/fasilitas-bubut.webp',
        tags: ['Bubut Presisi', 'Metrologi', 'Sertifikasi BNSP'],
        isFeatured: true,
        sortOrder: 1,
      },
      {
        programId: tmo.id,
        title: 'Trainer Simulasi Sistem Injeksi Elektronik PGM-FI',
        studentAuthor: 'Tim Inovasi Bengkel Otomotif',
        batchYear: 'Angkatan 2026',
        description:
          'Rancang bangun panel peraga kelistrikan dan sensor injeksi motor untuk mempermudah analisis kode kerusakan ECU secara visual.',
        imageUrl: '/images/tmo-hero-bg.webp',
        tags: ['Injeksi EFI', 'Kelistrikan', 'Alat Peraga'],
        isFeatured: true,
        sortOrder: 2,
      },
      {
        programId: tmo.id,
        title: 'Alat Press Hidrolik Bantalan (Bearing) Hemat Energi',
        studentAuthor: 'Kelompok Karya Inovasi TMO 2',
        batchYear: 'Angkatan 2027',
        description:
          'Alat bantu bengkel hasil fabrikasi pengelasan MIG dan perhitungan mekanika teknik yang dipamerkan pada Marhas Innovation Expo.',
        imageUrl: '/images/bg-mesin.webp',
        tags: ['Fabrikasi Las', 'Mekanika', 'Expo Karya'],
        isFeatured: true,
        sortOrder: 3,
      },
    ],
  });

  // 4. Official Announcements (Pengumuman)
  const announcements = [
    {
      slug: 'pembukaan-spmb-gelombang-1-2027-2028',
      title: 'Pendaftaran SPMB Tahun Ajaran 2027/2028 Gelombang 1 Resmi Dibuka',
      summary:
        'Pendaftaran daring dan luring jalur Prestasi Akademik/Non-Akademik serta Reguler untuk jurusan PPLG dan Teknik Mesin Plus Otomotif kini dibuka.',
      content:
        'Panitia Sistem Penerimaan Murid Baru (SPMB) SMK Marhas Margahayu mengumumkan pembukaan pendaftaran peserta didik baru Tahun Ajaran 2027/2028 Gelombang 1.\n\nPilihan Program Keahlian:\n1. Pengembangan Perangkat Lunak dan Gim (PPLG)\n2. Teknik Mesin Plus Otomotif\n\nKeunggulan Gelombang 1:\n- Potongan khusus Dana Pengembangan Pendidikan bagi pendaftar awal.\n- Jalur khusus bebas tes akademik bagi peraih peringkat kelas atau juara lomba SMP/MTs.\n- Layanan konsultasi minat jurusan langsung di Kampus SMK Marhas setiap Senin–Sabtu pukul 08.00–15.00 WIB.',
      category: AnnouncementCategory.SPMB,
      priority: AnnouncementPriority.URGENT,
      isPinned: true,
      imageUrl: '/images/hero-marhas-bg.webp',
      attachmentUrl: 'https://spmb.smkmarhas.sch.id/',
      attachmentLabel: 'Portal Pendaftaran SPMB',
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date('2026-11-25T08:00:00Z'),
      authorId: superAdmin.id,
    },
    {
      slug: 'jadwal-uji-kompetensi-keahlian-bnsp-semester-ganjil',
      title: 'Jadwal Pelaksanaan Uji Kompetensi Keahlian (UKK) & Sertifikasi BNSP Kelas XII',
      summary:
        'Seluruh siswa kelas XII PPLG dan Teknik Mesin wajib mengikuti verifikasi perangkat dan briefing K3 sebelum pelaksanaan asesmen LSP.',
      content:
        'Diberitahukan kepada seluruh peserta didik kelas XII bahwa Uji Kompetensi Keahlian (UKK) bersama asesor Lembaga Sertifikasi Profesi (LSP) berlisensi BNSP akan dilaksanakan mulai pekan kedua Desember 2026.\n\nPeserta wajib memastikan kelengkapan kartu peserta, pakaian praktik kerja (wearpack/almamater lab), serta hadir 30 menit sebelum sesi ujian dimulai di masing-masing laboratorium/workshop.',
      category: AnnouncementCategory.AKADEMIK,
      priority: AnnouncementPriority.IMPORTANT,
      isPinned: true,
      imageUrl: '/images/kurikulum-ukk.webp',
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date('2026-11-22T09:00:00Z'),
      authorId: superAdmin.id,
    },
    {
      slug: 'rekrutmen-terpadu-bkk-desember-2026',
      title: 'Panggilan Seleksi Campus Hiring BKK Bersama Mitra Manufaktur & Teknologi',
      summary:
        'Alumni dan siswa tingkat akhir dapat mendaftarkan berkas lamaran melalui halaman Bursa Kerja sebelum batas kuota ditutup.',
      content:
        'Unit Bursa Kerja Khusus (BKK) SMK Marhas Margahayu membuka pendaftaran seleksi kerja langsung (Campus Hiring) untuk posisi Operator CNC, Teknisi Injeksi, Junior Web Developer, dan QA Tester.\n\nSilakan lengkapi formulir pelamaran pada menu Bursa Kerja dan siapkan berkas CV serta sertifikat pendukung.',
      category: AnnouncementCategory.BKK,
      priority: AnnouncementPriority.IMPORTANT,
      isPinned: false,
      imageUrl: '/images/kurikulum-bkk.webp',
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date('2026-11-18T07:30:00Z'),
      authorId: superAdmin.id,
    },
    {
      slug: 'apresiasi-kontingen-lks-provinsi-jawa-barat-2026',
      title: 'Selamat & Apresiasi atas Raihan Medali Emas Kontingen LKS SMK Marhas',
      summary:
        'Keluarga besar SMK Marhas mengucapkan selamat kepada tim siswa dan pembimbing yang berhasil mengharumkan nama sekolah di tingkat Jawa Barat.',
      content:
        'Kepala Sekolah beserta jajaran manajemen SMK Marhas Margahayu menyampaikan rasa syukur dan apresiasi setinggi-tingginya kepada kontingen Lomba Kompetensi Siswa (LKS) yang berhasil membawa pulang Medali Emas bidang Web Technologies dan penghargaan pemesinan presisi.',
      category: AnnouncementCategory.PRESTASI,
      priority: AnnouncementPriority.NORMAL,
      isPinned: false,
      imageUrl: '/images/fasilitas-coding.webp',
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date('2026-11-24T10:00:00Z'),
      authorId: superAdmin.id,
    },
    {
      slug: 'agenda-pembagian-rapor-dan-libur-akhir-semester',
      title: 'Informasi Pembagian Hasil Belajar Semester Ganjil & Pekan Konsultasi Orang Tua',
      summary:
        'Undangan pengambilan laporan hasil belajar oleh orang tua/wali murid sesuai jadwal sesi masing-masing tingkat kelas.',
      content:
        'Sehubungan dengan berakhirnya rangkaian Penilaian Akhir Semester (PAS) Ganjil, pembagian laporan hasil belajar siswa akan dilaksanakan secara bertahap bersama wali kelas masing-masing. Kehadiran orang tua/wali sangat diharapkan untuk menyelaraskan perkembangan belajar dan persiapan PKL siswa.',
      category: AnnouncementCategory.UMUM,
      priority: AnnouncementPriority.NORMAL,
      isPinned: false,
      imageUrl: '/images/fasilitas-kampus.webp',
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date('2026-11-12T08:00:00Z'),
      authorId: superAdmin.id,
    },
  ];

  for (const ann of announcements) {
    await prisma.announcement.upsert({
      where: { slug: ann.slug },
      update: ann,
      create: ann,
    });
  }

  // 5. Student & School Achievements (Prestasi)
  const achievements = [
    {
      slug: 'medali-emas-lks-web-technologies-jabar-2026',
      title: 'Inovasi Cloud Workshop ERP pada LKS Web Technologies',
      rankTitle: 'Juara 1 · Medali Emas',
      level: AchievementLevel.PROVINSI,
      year: 2026,
      competitionName: 'Lomba Kompetensi Siswa (LKS) SMK Provinsi Jawa Barat',
      organizer: 'Dinas Pendidikan Provinsi Jawa Barat',
      studentNames: 'M. Rafi Pratama & Dimas Arya (XII PPLG)',
      programId: pplg.id,
      category: 'Teknologi & PPLG',
      description:
        'Meraih skor tertinggi pada perancangan arsitektur REST API aman, antarmuka responsif modern, dan kecepatan deployment aplikasi manajemen bengkel.',
      imageUrl: '/images/fasilitas-coding.webp',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2026-11-23T00:00:00Z'),
    },
    {
      slug: 'juara-2-kejurnas-cnc-milling-vokasi-2026',
      title: 'Kompetisi Pemesinan Presisi & CAD/CAM Manufaktur Vokasi',
      rankTitle: 'Juara 2 · Medali Perak',
      level: AchievementLevel.NASIONAL,
      year: 2026,
      competitionName: 'National Vocational Machining & CAD/CAM Championship',
      organizer: 'Konsorsium Industri Manufaktur & Politeknik Nasional',
      studentNames: 'Fajar Nugraha (XII Teknik Mesin)',
      programId: tmo.id,
      category: 'Manufaktur & CNC',
      description:
        'Menyelesaikan pemodelan komponen 3D dan eksekusi pemesinan presisi dengan deviasi ukuran di bawah batas toleransi ketat dewan juri industri.',
      imageUrl: '/images/fasilitas-bubut.webp',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2026-09-18T00:00:00Z'),
    },
    {
      slug: 'finalis-asia-pacific-youth-app-challenge-2026',
      title: 'Aplikasi Edukasi Literasi Kejuruan Interaktif',
      rankTitle: 'Best Innovation Finalist',
      level: AchievementLevel.INTERNASIONAL,
      year: 2026,
      competitionName: 'Asia-Pacific Youth Digital Creator Challenge',
      organizer: 'ASEAN EdTech & Youth Developer Network',
      studentNames: 'Alya Zahra, Naufal Rizqullah & Tim PPLG',
      programId: pplg.id,
      category: 'Aplikasi & UI/UX',
      description:
        'Terpilih mewakili pelajar vokasi Indonesia berkat desain antarmuka inklusif dan simulasi belajar interaktif berbasis web.',
      imageUrl: '/images/fasilitas-coding.webp',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2026-08-12T00:00:00Z'),
    },
    {
      slug: 'juara-1-lkbb-paskibra-bandung-raya-2026',
      title: 'Lomba Ketangkasan Baris-Berbaris & Variasi Formasi',
      rankTitle: 'Juara Umum 1',
      level: AchievementLevel.KABUPATEN,
      year: 2026,
      competitionName: 'Gebyar LKBB Pelajar SMA/SMK Se-Bandung Raya',
      organizer: 'Purna Paskibraka Indonesia Kab. Bandung',
      studentNames: 'Pasukan Paskibra Satria Marhas',
      category: 'Karakter & Ekstrakurikuler',
      description:
        'Memborong piala PBB Murni Terbaik, Danton Terbaik, dan Juara Umum berkat kekompakan serta kedisiplinan latihan rutin.',
      imageUrl: '/images/hero-marhas-bg.webp',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2026-07-27T00:00:00Z'),
    },
    {
      slug: 'juara-1-kontes-mekanik-muda-injeksi-2025',
      title: 'Troubleshooting Sistem Injeksi & Kelistrikan Sepeda Motor',
      rankTitle: 'Juara 1 Kabupaten',
      level: AchievementLevel.KABUPATEN,
      year: 2025,
      competitionName: 'Skill Contest Siswa Otomotif Kabupaten Bandung',
      organizer: 'Jaringan Bengkel Resmi & MKKS SMK Kab. Bandung',
      studentNames: 'Reza Maulana (XII TMO)',
      programId: tmo.id,
      category: 'Otomotif',
      description:
        'Berhasil mendiagnosis gangguan sensor injeksi dan menuntaskan servis berkala tercepat sesuai prosedur K3 bengkel resmi.',
      imageUrl: '/images/tmo-hero-bg.webp',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2025-11-10T00:00:00Z'),
    },
    {
      slug: 'juara-3-turnamen-futsal-pelajar-jabar-2025',
      title: 'Kejuaraan Futsal Antar SMK Se-Jawa Barat',
      rankTitle: 'Juara 3 Provinsi',
      level: AchievementLevel.PROVINSI,
      year: 2025,
      competitionName: 'West Java Vocational Student Futsal Cup',
      organizer: 'Asosiasi Olahraga Pelajar Jawa Barat',
      studentNames: 'Tim Futsal Prestasi SMK Marhas',
      category: 'Olahraga',
      description:
        'Menunjukkan sportivitas tinggi dan kerja sama tim solid menghadapi 48 tim sekolah kejuruan dari berbagai kota/kabupaten.',
      imageUrl: '/images/fasilitas-kampus.webp',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      achievedAt: new Date('2025-10-05T00:00:00Z'),
    },
  ];

  for (const ach of achievements) {
    await prisma.achievement.upsert({
      where: { slug: ach.slug },
      update: ach,
      create: ach,
    });
  }

  // 6. News Articles (All 9 existing articles)
  const newsList = [
    {
      slug: 'juara-lks-jabar-2026',
      title: 'Siswa PPLG SMK Marhas Margahayu Raih Medali Emas LKS Tingkat Provinsi Jawa Barat',
      excerpt:
        'Inovasi aplikasi web manajemen bengkel berbasis cloud membawa tim SMK Marhas Margahayu mengungguli puluhan sekolah kejuruan lainnya.',
      content: [
        'Tim Pengembangan Perangkat Lunak dan Gim (PPLG) SMK Marhas Margahayu kembali menorehkan prestasi membanggakan di ajang Lomba Kompetensi Siswa (LKS) SMK tingkat Provinsi Jawa Barat tahun 2026.',
        'Dalam kompetisi yang berlangsung selama tiga hari di Bandung, perwakilan siswa kelas XII PPLG sukses merancang dan mengimplementasikan sistem web terintegrasi dengan standar industri modern dalam batas waktu ketat.',
        'Dewan juri dari praktisi industri teknologi memberikan nilai tertinggi pada aspek arsitektur API, keamanan data, antarmuka pengguna yang responsif, serta ketepatan pengujian otomatis.',
        'Kepala SMK Marhas Margahayu menyampaikan apresiasi penuh kepada para pembimbing, guru produktif, dan mitra industri yang terus mendampingi pembinaan talenta digital sekolah.',
      ].join('\n\n'),
      category: 'Prestasi',
      publishedAt: new Date('2026-11-24T08:00:00Z'),
      readTime: '5 mnt baca',
      viewsCount: 1420,
      imageUrl: '/images/fasilitas-coding.webp',
      authorName: 'Humas SMK Marhas',
      authorRole: 'Redaksi Utama',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'sinkronisasi-kurikulum-industri-otomotif',
      title: 'Sinkronisasi Kurikulum Teknik Mesin Plus Otomotif Bersama Mitra Industri Nasional',
      excerpt:
        'Pembaruan modul praktik CNC dan diagnostik kendaraan modern memastikan lulusan siap langsung kerja sejak hari pertama.',
      content: [
        'SMK Marhas Margahayu resmi menuntaskan agenda sinkronisasi kurikulum tahun ajaran 2026/2027 bersama mitra industri manufaktur dan otomotif nasional.',
        'Fokus pembaruan mencakup penguasaan mesin bubut presisi, pemrograman CNC dasar hingga lanjutan, serta perawatan sistem injeksi elektronik dan keselamatan kerja bengkel berstandar K3 industri.',
        'Melalui program kelas industri ini, siswa tidak hanya berlatih menggunakan unit praktik sekolah, tetapi juga menjalani asesmen kompetensi langsung oleh instruktur tersertifikasi dari perusahaan mitra.',
      ].join('\n\n'),
      category: 'Otomotif & Mesin',
      publishedAt: new Date('2026-11-19T08:00:00Z'),
      readTime: '4 mnt baca',
      viewsCount: 980,
      imageUrl: '/images/tmo-hero-bg.webp',
      authorName: 'Tim Jurusan TMO',
      authorRole: 'Teknik Mesin & Otomotif',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'spmb-gelombang-1-smk-marhas-2027',
      title: 'Pembukaan SPMB 2027 SMK Marhas Margahayu: Jalur Prestasi dan Minat Bakat Resmi Dibuka',
      excerpt:
        'Calon peserta didik kini dapat mendaftar secara daring dengan pilihan program keahlian PPLG dan Teknik Mesin Plus Otomotif.',
      content: [
        'Panitia Sistem Penerimaan Murid Baru (SPMB) SMK Marhas Margahayu secara resmi membuka pendaftaran Gelombang 1 untuk tahun ajaran 2027/2028.',
        'Calon siswa dari SMP/MTs sederajat dapat memilih dua jurusan unggulan Pusat Keunggulan, yakni Pengembangan Perangkat Lunak dan Gim (PPLG) serta Teknik Mesin Plus Otomotif.',
        'Tersedia jalur prestasi akademik, prestasi non-akademik, serta tes minat bakat guna memetakan potensi siswa sejak awal masuk.',
      ].join('\n\n'),
      category: 'Kegiatan',
      publishedAt: new Date('2026-11-14T08:00:00Z'),
      readTime: '3 mnt baca',
      viewsCount: 1680,
      imageUrl: '/images/hero-marhas-bg.webp',
      authorName: 'Panitia SPMB 2027',
      authorRole: 'Informasi Sekolah',
      isFeatured: true,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'rekrutmen-kampus-bkk-marhas-november',
      title: 'BKK SMK Marhas Gelar Campus Hiring Bersama 12 Perusahaan Manufaktur dan IT',
      excerpt:
        'Lebih dari 180 siswa kelas XII dan alumni mengikuti proses seleksi kerja langsung di aula utama kampus SMK Marhas.',
      content: [
        'Bursa Kerja Khusus (BKK) SMK Marhas Margahayu kembali memfasilitasi rekrutmen langsung bersama 12 mitra perusahaan dari sektor manufaktur otomotif dan teknologi informasi.',
        'Rangkaian kegiatan meliputi pemaparan profil perusahaan, psikotes, wawancara teknis oleh HRD dan user engineering, hingga pemberkasan kandidat lolos seleksi.',
        'Program rutin ini menjadi wujud nyata komitmen SMK Marhas dalam menjaga tingkat keterserapan lulusan di dunia usaha dan dunia industri.',
      ].join('\n\n'),
      category: 'Karier & BKK',
      publishedAt: new Date('2026-11-10T08:00:00Z'),
      readTime: '4 mnt baca',
      viewsCount: 1120,
      imageUrl: '/images/fasilitas-kampus.webp',
      authorName: 'Unit BKK Marhas',
      authorRole: 'Karier & Penyaluran',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'workshop-ai-web-modern-pplg',
      title: 'Workshop Full-Stack Development & Cloud Deployment untuk Siswa Kelas XI PPLG',
      excerpt:
        'Praktisi software engineer membagikan praktik terbaik membangun aplikasi modern dengan TypeScript, Next.js, dan database terstruktur.',
      content: [
        'Laboratorium Coding RPL SMK Marhas menggelar workshop intensif selama dua hari bersama praktisi industri perangkat lunak.',
        'Peserta mempraktikkan perancangan antarmuka modern, integrasi REST API, serta pengelolaan repositori Git layaknya tim pengembang profesional.',
        'Hasil proyek mini masing-masing kelompok langsung dipresentasikan dan masuk ke dalam portofolio digital siswa.',
      ].join('\n\n'),
      category: 'Teknologi & PPLG',
      publishedAt: new Date('2026-11-04T08:00:00Z'),
      readTime: '6 mnt baca',
      viewsCount: 870,
      imageUrl: '/images/fasilitas-coding.webp',
      authorName: 'Rizki Ramadhan, S.Kom.',
      authorRole: 'Kaprog PPLG',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'uji-kompetensi-bengkel-bubut-presisi',
      title: 'Sertifikasi BNSP Teknik Mesin: 100% Peserta Uji Kompetensi Dinyatakan Kompeten',
      excerpt:
        'Pengujian praktik pemesinan bubut dan frais berjalan lancar dengan pengawasan asesor eksternal dari LSP berlisensi.',
      content: [
        'Seluruh peserta uji sertifikasi kompetensi keahlian Teknik Pemesinan di Workshop Bubut SMK Marhas Margahayu berhasil memenuhi standar kelulusan dengan predikat kompeten.',
        'Setiap siswa diuji ketelitiannya membaca gambar teknik, mengkalibrasi alat ukur mikrometer, hingga menghasilkan komponen presisi sesuai toleransi industri.',
        'Sertifikat kompetensi BNSP ini menjadi bekal berharga bagi para siswa saat memasuki masa Praktik Kerja Lapangan maupun dunia kerja.',
      ].join('\n\n'),
      category: 'Otomotif & Mesin',
      publishedAt: new Date('2026-10-28T08:00:00Z'),
      readTime: '4 mnt baca',
      viewsCount: 760,
      imageUrl: '/images/fasilitas-bubut.webp',
      authorName: 'Dedi Kurniawan, S.T.',
      authorRole: 'Kepala Bengkel Mesin',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'expo-karya-inovasi-siswa-2026',
      title: 'Marhas Innovation Expo 2026 Pamerkan Puluhan Proyek IoT dan Modifikasi Otomotif',
      excerpt:
        'Pengunjung dari sekolah mitra dan wali murid antusias menyaksikan demo alat otomasi bengkel hingga gim edukasi karya siswa.',
      content: [
        'Lapangan utama SMK Marhas Margahayu dipadati pengunjung dalam gelaran tahunan Marhas Innovation Expo 2026.',
        'Stand PPLG menampilkan aplikasi absensi pintar, sistem informasi perpustakaan, serta prototipe gim edukasi lokal. Sementara stand Teknik Mesin memamerkan rancang bangun alat bantu bengkel hemat energi.',
        'Kegiatan ini melatih kemampuan presentasi, kolaborasi lintas jurusan, sekaligus jiwa kewirausahaan siswa.',
      ].join('\n\n'),
      category: 'Kegiatan',
      publishedAt: new Date('2026-10-21T08:00:00Z'),
      readTime: '5 mnt baca',
      viewsCount: 1290,
      imageUrl: '/images/bg-mesin.webp',
      authorName: 'OSIS & Humas Marhas',
      authorRole: 'Liputan Acara',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'pelatihan-ui-ux-desain-produk-digital',
      title: 'Kolaborasi Kelas Industri PPLG Rancang Sistem Pelayanan Sekolah Berbasis Mobile',
      excerpt:
        'Siswa dilatih melakukan riset pengguna, penyusunan wireframe, hingga pengujian prototipe interaktif sebelum tahap pemrograman.',
      content: [
        'Dalam proyek berbasis masalah nyata (Project-Based Learning), siswa kelas XI PPLG merancang purwarupa sistem layanan administrasi dan informasi sekolah yang mudah diakses lewat ponsel.',
        'Pendekatan design thinking diterapkan sejak awal agar solusi digital yang dibuat benar-benar menjawab kebutuhan siswa, guru, dan orang tua.',
      ].join('\n\n'),
      category: 'Teknologi & PPLG',
      publishedAt: new Date('2026-10-15T08:00:00Z'),
      readTime: '3 mnt baca',
      viewsCount: 645,
      imageUrl: '/images/bg-pplg.webp',
      authorName: 'Nadia Putri, M.Kom.',
      authorRole: 'Pembimbing PBL PPLG',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
    {
      slug: 'pembekalan-pkl-siap-industri-2026',
      title: 'Pembekalan Etos Kerja & Budaya Industri untuk 320 Calon Peserta PKL Tahun 2026',
      excerpt:
        'Penanaman disiplin, komunikasi tim, dan standar keselamatan kerja menjadi prioritas sebelum pelepasan ke perusahaan mitra.',
      content: [
        'Menjelang pemberangkatan Praktik Kerja Lapangan (PKL), ratusan siswa SMK Marhas mengikuti pembekalan budaya kerja 5R (Ringkas, Rapi, Resik, Rawat, Rajin) bersama praktisi HR industri.',
        'Materi mencakup etika profesional di lingkungan kerja, pelaporan progres harian, serta pemecahan masalah teknis di lapangan.',
      ].join('\n\n'),
      category: 'Karier & BKK',
      publishedAt: new Date('2026-10-08T08:00:00Z'),
      readTime: '4 mnt baca',
      viewsCount: 810,
      imageUrl: '/images/hero-marhas-bg.webp',
      authorName: 'Tim Hubin & BKK',
      authorRole: 'Hubungan Industri',
      isFeatured: false,
      status: PublishStatus.PUBLISHED,
      authorId: superAdmin.id,
    },
  ];

  for (const article of newsList) {
    await prisma.newsArticle.upsert({
      where: { slug: article.slug },
      update: article,
      create: article,
    });
  }

  // 7. Industry Partners (10 Partners)
  const partners = [
    { name: 'Honda', slug: 'honda', logoUrl: '/images/partners/honda.svg', sector: 'Manufaktur Otomotif', city: 'Bandung & Karawang', isWordmark: false, marqueeRow: 1, sortOrder: 1 },
    { name: 'Toyota', slug: 'toyota', logoUrl: '/images/partners/toyota.svg', sector: 'Manufaktur Otomotif', city: 'Karawang', isWordmark: false, marqueeRow: 1, sortOrder: 2 },
    { name: 'Suzuki', slug: 'suzuki', logoUrl: '/images/partners/suzuki.svg', sector: 'Manufaktur Otomotif', city: 'Bekasi', isWordmark: false, marqueeRow: 1, sortOrder: 3 },
    { name: 'Yamaha', slug: 'yamaha', logoUrl: '/images/partners/yamaha.svg', sector: 'Industri Roda Dua', city: 'Karawang & Bandung', isWordmark: false, marqueeRow: 1, sortOrder: 4 },
    { name: 'Bosch', slug: 'bosch', logoUrl: '/images/partners/bosch.svg', sector: 'Komponen Otomotif & Industri', city: 'Cikarang', isWordmark: false, marqueeRow: 1, sortOrder: 5 },
    { name: 'Mitsubishi', slug: 'mitsubishi', logoUrl: '/images/partners/mitsubishi.svg', sector: 'Manufaktur Kendaraan', city: 'Bekasi', isWordmark: false, marqueeRow: 2, sortOrder: 6 },
    { name: 'Intel', slug: 'intel', logoUrl: '/images/partners/intel.svg', sector: 'Semikonduktor & Komputasi', city: 'Jakarta', isWordmark: true, marqueeRow: 2, sortOrder: 7 },
    { name: 'Cisco', slug: 'cisco', logoUrl: '/images/partners/cisco.svg', sector: 'Jaringan & Infrastruktur IT', city: 'Bandung & Jakarta', isWordmark: true, marqueeRow: 2, sortOrder: 8 },
    { name: 'Lenovo', slug: 'lenovo', logoUrl: '/images/partners/lenovo.svg', sector: 'Perangkat Enterprise & QA', city: 'Bandung', isWordmark: true, marqueeRow: 2, sortOrder: 9 },
    { name: 'ASUS', slug: 'asus', logoUrl: '/images/partners/asus.svg', sector: 'Teknologi & Layanan Sistem', city: 'Bandung & Jakarta', isWordmark: true, marqueeRow: 2, sortOrder: 10 },
  ];

  const partnerMap: Record<string, string> = {};
  for (const p of partners) {
    const saved = await prisma.industryPartner.upsert({
      where: { slug: p.slug },
      update: p,
      create: p,
    });
    partnerMap[p.slug] = saved.id;
  }

  // 8. BKK Job Vacancies (8 Vacancies) + Initial Applicants
  const bkkJobs = [
    {
      slug: 'toyota-operator-cnc',
      title: 'Operator Produksi & Pemesinan CNC',
      companyName: 'PT Toyota Motor Manufacturing Indonesia',
      companyLogo: '/images/partners/toyota.svg',
      partnerId: partnerMap['toyota'],
      major: JobMajor.TEKNIK_MESIN,
      jobType: JobType.FULL_TIME,
      location: 'Karawang, Jawa Barat',
      cityTag: 'Karawang',
      deadlineLabel: '15 Des 2026',
      deadline: new Date('2026-12-15T23:59:59Z'),
      quota: '25 Kandidat',
      salaryRange: 'UMR Karawang + Tunjangan',
      skills: ['CNC', 'Gambar Teknik', 'Mikrometer', 'K3 Industri'],
      summary:
        'Mengoperasikan mesin produksi presisi dan melakukan inspeksi kualitas komponen mesin otomotif sesuai standar manufaktur.',
      requirements: [
        'Lulusan atau siswa tingkat akhir SMK jurusan Teknik Mesin / Otomotif',
        'Mampu membaca gambar teknik dan menggunakan alat ukur mikrometer & jangka sorong',
        'Sehat jasmani, tidak buta warna, dan siap bekerja sistem shift',
        'Memiliki sertifikat uji kompetensi keahlian menjadi nilai tambah',
      ],
      documents: [
        'CV & Surat Lamaran Terbaru',
        'Fotokopi Ijazah / SKL atau Raport Semester 1–5',
        'Fotokopi KTP / Kartu Pelajar & KK',
        'Sertifikat Uji Kompetensi (jika ada)',
      ],
      isUrgent: true,
      status: JobStatus.OPEN,
    },
    {
      slug: 'asus-junior-frontend',
      title: 'Junior Web & Support Engineer',
      companyName: 'ASUS Indonesia (Regional Technical Team)',
      companyLogo: '/images/partners/asus.svg',
      partnerId: partnerMap['asus'],
      major: JobMajor.PPLG,
      jobType: JobType.FULL_TIME,
      location: 'Bandung / Jakarta',
      cityTag: 'Bandung',
      deadlineLabel: '20 Des 2026',
      deadline: new Date('2026-12-20T23:59:59Z'),
      quota: '8 Kandidat',
      salaryRange: 'Kompetitif + BPJS',
      skills: ['TypeScript', 'Next.js', 'REST API', 'Git'],
      summary:
        'Mendukung pengembangan aplikasi internal layanan purna jual serta pemeliharaan sistem berbasis web modern.',
      requirements: [
        'Lulusan SMK jurusan PPLG / RPL dengan portofolio proyek web',
        'Memahami dasar HTML, CSS, JavaScript/TypeScript, serta REST API',
        'Terbiasa menggunakan Git dan mampu bekerja kolaboratif dalam tim',
        'Komunikatif dan teliti dalam dokumentasi sistem',
      ],
      documents: [
        'CV & Tautan Portofolio / GitHub',
        'Fotokopi Ijazah / SKL',
        'Sertifikat PKL / LKS (jika ada)',
      ],
      isUrgent: true,
      status: JobStatus.OPEN,
    },
    {
      slug: 'honda-teknisi-servis',
      title: 'Teknisi Servis & Diagnostik Injeksi',
      companyName: 'Astra Honda Motor Authorized Network',
      companyLogo: '/images/partners/honda.svg',
      partnerId: partnerMap['honda'],
      major: JobMajor.TEKNIK_MESIN,
      jobType: JobType.FULL_TIME,
      location: 'Bandung Raya',
      cityTag: 'Bandung',
      deadlineLabel: '18 Des 2026',
      deadline: new Date('2026-12-18T23:59:59Z'),
      quota: '15 Kandidat',
      salaryRange: 'Gaji Pokok + Insentif Servis',
      skills: ['PGM-FI', 'Kelistrikan Motor', 'Servis Berkala'],
      summary:
        'Menangani perawatan berkala, pemeriksaan sistem kelistrikan, serta diagnostik mesin injeksi sepeda motor Honda.',
      requirements: [
        'Lulusan SMK Teknik Mesin Plus Otomotif',
        'Menguasai dasar perawatan berkala dan sistem kelistrikan kendaraan',
        'Disiplin, jujur, dan mengutamakan standar keselamatan kerja bengkel',
      ],
      documents: [
        'CV & Surat Lamaran',
        'Fotokopi Ijazah / Transkrip Nilai',
        'SKCK Aktif & Surat Keterangan Sehat',
      ],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
    {
      slug: 'cisco-network-it-support',
      title: 'IT Support & Infrastructure Junior',
      companyName: 'Cisco Partner Network Indonesia',
      companyLogo: '/images/partners/cisco.svg',
      partnerId: partnerMap['cisco'],
      major: JobMajor.PPLG,
      jobType: JobType.FULL_TIME,
      location: 'Bandung, Jawa Barat',
      cityTag: 'Bandung',
      deadlineLabel: '28 Des 2026',
      deadline: new Date('2026-12-28T23:59:59Z'),
      quota: '6 Kandidat',
      salaryRange: 'UMR Bandung + Sertifikasi',
      skills: ['Networking LAN', 'Troubleshooting', 'Linux / Windows'],
      summary:
        'Menangani pemeliharaan perangkat keras kantor, manajemen jaringan lokal, serta troubleshooting sistem pengguna.',
      requirements: [
        'Lulusan atau kelas XII SMK PPLG dengan minat infrastruktur IT',
        'Memahami konfigurasi jaringan dasar LAN/Wi-Fi dan sistem operasi',
        'Siap mengikuti pelatihan sertifikasi teknis bersama mentor',
      ],
      documents: [
        'CV Terbaru',
        'Fotokopi Raport / Ijazah',
        'Sertifikat Pelatihan / PKL',
      ],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
    {
      slug: 'bosch-maintenance-intern',
      title: 'Peserta PKL / Magang Teknisi Manufaktur',
      companyName: 'Bosch Automotive & Industrial',
      companyLogo: '/images/partners/bosch.svg',
      partnerId: partnerMap['bosch'],
      major: JobMajor.TEKNIK_MESIN,
      jobType: JobType.MAGANG_PKL,
      location: 'Cikarang, Bekasi',
      cityTag: 'Bekasi',
      deadlineLabel: '10 Jan 2027',
      deadline: new Date('2027-01-10T23:59:59Z'),
      quota: '12 Siswa',
      salaryRange: 'Uang Saku + Sertifikat Resmi',
      skills: ['Maintenance', 'Quality Control', '5R & K3'],
      summary:
        'Program magang terstruktur untuk siswa aktif kelas XI/XII dalam perawatan mesin industri dan kendali mutu.',
      requirements: [
        'Siswa aktif SMK Marhas Margahayu jurusan Teknik Mesin Plus Otomotif',
        'Memiliki rekomendasi sekolah dan catatan kehadiran sangat baik',
        'Mematuhi prosedur K3 pabrik dengan ketat',
      ],
      documents: [
        'Surat Pengantar PKL Sekolah',
        'CV Singkat & Fotokopi Raport',
        'Surat Izin Orang Tua / Wali',
      ],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
    {
      slug: 'lenovo-qa-tester-intern',
      title: 'Magang Software QA & Application Tester',
      companyName: 'Lenovo Enterprise Partner Lab',
      companyLogo: '/images/partners/lenovo.svg',
      partnerId: partnerMap['lenovo'],
      major: JobMajor.PPLG,
      jobType: JobType.MAGANG_PKL,
      location: 'Bandung (Hybrid)',
      cityTag: 'Bandung',
      deadlineLabel: '05 Jan 2027',
      deadline: new Date('2027-01-05T23:59:59Z'),
      quota: '10 Siswa',
      salaryRange: 'Uang Saku + Mentoring',
      skills: ['Manual QA', 'Test Case', 'Bug Tracking', 'UI Check'],
      summary:
        'Melakukan pengujian fungsional aplikasi web dan mobile, pencatatan bug report, serta validasi antarmuka pengguna.',
      requirements: [
        'Siswa aktif kelas XI/XII jurusan PPLG SMK Marhas',
        'Teliti dalam menguji alur aplikasi dan menyusun laporan temuan bug',
        'Terbiasa mengoperasikan browser devtools dan spreadsheet',
      ],
      documents: ['CV & Contoh Proyek Sekolah', 'Surat Rekomendasi Kaprog PPLG'],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
    {
      slug: 'mitsubishi-assembly-tech',
      title: 'Teknisi Perakitan & Quality Control',
      companyName: 'PT Mitsubishi Motors Krama Yudha Indonesia',
      companyLogo: '/images/partners/mitsubishi.svg',
      partnerId: partnerMap['mitsubishi'],
      major: JobMajor.TEKNIK_MESIN,
      jobType: JobType.FULL_TIME,
      location: 'Bekasi, Jawa Barat',
      cityTag: 'Bekasi',
      deadlineLabel: '22 Des 2026',
      deadline: new Date('2026-12-22T23:59:59Z'),
      quota: '20 Kandidat',
      salaryRange: 'UMR Bekasi + Makan & Transport',
      skills: ['Assembly Line', 'QC Inspeksi', 'Fisik Prima'],
      summary:
        'Bertanggung jawab pada lini perakitan komponen bodi serta pemeriksaan standar presisi akhir kendaraan.',
      requirements: [
        'Alumni SMK Teknik Mesin / Otomotif usia maksimal 21 tahun',
        'Tinggi badan minimal 165 cm dan kondisi fisik prima',
        'Lulus seleksi psikotes & wawancara teknis BKK SMK Marhas',
      ],
      documents: [
        'Berkas Lamaran Lengkap via BKK',
        'Fotokopi Ijazah / SKL',
        'Kartu Pencari Kerja (AK1)',
      ],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
    {
      slug: 'suzuki-body-machining',
      title: 'Operator Bubut & Pengelasan Presisi',
      companyName: 'PT Suzuki Indomobil Motor',
      companyLogo: '/images/partners/suzuki.svg',
      partnerId: partnerMap['suzuki'],
      major: JobMajor.TEKNIK_MESIN,
      jobType: JobType.FULL_TIME,
      location: 'Tambun, Bekasi',
      cityTag: 'Bekasi',
      deadlineLabel: '30 Des 2026',
      deadline: new Date('2026-12-30T23:59:59Z'),
      quota: '16 Kandidat',
      salaryRange: 'UMR Bekasi + Fasilitas Kerja',
      skills: ['Mesin Bubut', 'Pengelasan MIG', 'Presisi'],
      summary:
        'Mengoperasikan unit mesin perkakas konvensional maupun otomatis serta kontrol kualitas sambungan logam.',
      requirements: [
        'Lulusan SMK Teknik Mesin Plus Otomotif',
        'Berpengalaman praktik bubut atau las di bengkel sekolah',
        'Siap ditempatkan di area manufaktur Bekasi',
      ],
      documents: ['CV & Surat Lamaran', 'Fotokopi Ijazah & SKCK'],
      isUrgent: false,
      status: JobStatus.OPEN,
    },
  ];

  const jobMap: Record<string, string> = {};
  for (const job of bkkJobs) {
    const saved = await prisma.bkkJob.upsert({
      where: { slug: job.slug },
      update: job,
      create: job,
    });
    jobMap[job.slug] = saved.id;
  }

  const existingAppsCount = await prisma.bkkApplication.count();
  if (existingAppsCount === 0) {
    await prisma.bkkApplication.createMany({
      data: [
        {
          jobId: jobMap['asus-junior-frontend'],
          applicantName: 'Aldi Pratama Putra',
          whatsapp: '081223456789',
          email: 'aldi.pplg@alumni.smkmarhas.sch.id',
          batchClass: 'Alumni 2026',
          major: 'PPLG',
          portfolioUrl: 'https://github.com/aldipratama-dev',
          coverNote:
            'Berpengalaman membangun aplikasi web Next.js dan REST API selama PKL 6 bulan di Bandung.',
          status: ApplicationStatus.NEW,
        },
        {
          jobId: jobMap['toyota-operator-cnc'],
          applicantName: 'Bagas Setiawan',
          whatsapp: '085721998877',
          email: 'bagas.tmo@alumni.smkmarhas.sch.id',
          batchClass: 'XII TMO 1 (2026)',
          major: 'Teknik Mesin Plus Otomotif',
          coverNote:
            'Telah lulus uji sertifikasi kompetensi BNSP bidang Teknik Pemesinan Bubut & CNC.',
          status: ApplicationStatus.REVIEWING,
          adminNotes: 'Berkas lengkap, dijadwalkan tes fisik & psikotes gelombang 1.',
        },
        {
          jobId: jobMap['lenovo-qa-tester-intern'],
          applicantName: 'Salsabila Azzahra',
          whatsapp: '089655443322',
          email: 'salsa.xi@siswa.smkmarhas.sch.id',
          batchClass: 'XI PPLG 2',
          major: 'PPLG',
          portfolioUrl: 'https://smkmarhas.sch.id',
          coverNote: 'Mengajukan permohonan PKL semester genap bidang Software QA.',
          status: ApplicationStatus.INTERVIEW,
          adminNotes: 'Rekomendasi Kaprog PPLG sudah diverifikasi.',
        },
      ],
    });
  }

  // 9. Teachers & Staff (Guru & Staff SMK Marhas Margahayu Tahun Ajaran 2026/2027)
  await prisma.teacherStaff.updateMany({ data: { reportsToId: null } });
  await prisma.teacherStaff.deleteMany({});
  const kepsek = await prisma.teacherStaff.create({
    data: {
      id: 'marhas-staff-01',
      slug: 'hj-siti-maryam',
      fullName: 'Hj. Siti Maryam, S.H., M.M.',
      nipNuptk: '197204182004012001',
      roleTitle: 'Kepala Sekolah',
      unit: 'Pimpinan Sekolah',
      bio: 'Memimpin transformasi SMK Marhas Margahayu sebagai SMK Pusat Keunggulan berbasis akhlak mulia dan sinergi industri.',
      education: 'S.H., Ilmu Hukum · M.M., Manajemen Pendidikan',
      expertise: 'Kepemimpinan Vokasi & Tata Kelola SMK Pusat Keunggulan',
      experience:
        'Kepala Sekolah SMK Marhas Margahayu (Saat Ini)\nPengembangan Kemitraan Industri SMK Pusat Keunggulan Jawa Barat\nPembina Tata Kelola Mutu & Akreditasi Unggul (A)',
      photoUrl: '/images/kepsek-cutout.webp',
      isFeatured: true,
      isLeadership: true,
      orgTier: 1,
      isActive: true,
      sortOrder: 1,
    },
  });

  // Tier 2: Wakasek & Pimpinan Administrasi
  await prisma.teacherStaff.createMany({
    data: [
      {
        id: 'marhas-staff-02',
        slug: 'kusmiadi',
        fullName: 'Kusmiadi, S.T., Gr., M.Pd.',
        roleTitle: 'Wakasek Kurikulum & Guru Produktif PPLG',
        unit: 'Pimpinan Sekolah',
        bio: 'Kurikulum yang baik tidak hanya mengejar nilai, tetapi menumbuhkan nalar kritis, etos kerja, dan kesiapan berkarya di dunia nyata.',
        expertise: 'Manajemen Kurikulum Vokasi & Rekayasa Perangkat Lunak (PPLG)',
        photoUrl: '/images/staff/kusmiadi.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 2,
      },
      {
        id: 'marhas-staff-03',
        slug: 'abdilah-andi-salam',
        fullName: 'Abdilah Andi Salam, S.T.',
        roleTitle: 'Wakasek Kesiswaan & Guru Produktif MPO',
        unit: 'Pimpinan Sekolah',
        bio: 'Disiplin adalah jembatan antara cita-cita dan pencapaian; jadilah siswa yang tangguh dalam sikap serta unggul dalam keterampilan.',
        expertise: 'Pembinaan Kesiswaan & Teknik Pemesinan Plus Otomotif (MPO)',
        photoUrl: '/images/staff/abdilah-andi-salam.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 3,
      },
      {
        id: 'marhas-staff-04',
        slug: 'elsa-erdina-suherman',
        fullName: 'Elsa Erdina Suherman, S.Si., M.Pd.',
        roleTitle: 'Wakasek Hubin & Guru Matematika',
        unit: 'Pimpinan Sekolah',
        bio: 'Matematika melatih ketepatan berpikir, sementara kemitraan industri membuka jalan bagi lulusan untuk melangkah percaya diri.',
        expertise: 'Hubungan Industri (DUDI), Penyaluran PKL & Matematika',
        photoUrl: '/images/staff/elsa-erdina-suherman.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 4,
      },
      {
        id: 'marhas-staff-05',
        slug: 'octo-ganaika',
        fullName: 'Octo Ganaika',
        roleTitle: 'Wakasek Sarpras',
        unit: 'Pimpinan Sekolah',
        bio: 'Fasilitas belajar yang terawat, aman, dan memadai adalah fondasi bagi lahirnya proses praktik yang berkualitas.',
        expertise: 'Pengelolaan Sarana Prasarana & Infrastruktur Sekolah',
        photoUrl: '/images/staff/octo-ganaika.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 5,
      },
      {
        id: 'marhas-staff-06',
        slug: 'hasan-nudin',
        fullName: 'Hasan Nudin, S.Pd.',
        roleTitle: 'Wakasek Kampus 2 & Guru Olahraga',
        unit: 'Pimpinan Sekolah',
        bio: 'Tubuh yang sehat melahirkan semangat belajar yang kuat; junjung tinggi sportivitas di lapangan maupun di ruang kelas.',
        expertise: 'Manajemen Kampus 2 & Pendidikan Jasmani Olahraga Kesehatan',
        photoUrl: '/images/staff/hasan-nudin.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 6,
      },
      {
        id: 'marhas-staff-07',
        slug: 'rizal-sadak',
        fullName: 'Rizal Sadak',
        roleTitle: 'Kepala TU',
        unit: 'Tata Usaha & Layanan IT',
        bio: 'Tata kelola administrasi yang rapi, cepat, dan ramah merupakan bentuk pelayanan terbaik kami untuk siswa, guru, dan orang tua.',
        expertise: 'Administrasi Sekolah & Manajemen Layanan Tata Usaha',
        photoUrl: '/images/staff/rizal-sadak.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 7,
      },
      {
        id: 'marhas-staff-08',
        slug: 'hj-euis-muslimah',
        fullName: 'Hj. Euis Muslimah',
        roleTitle: 'Bendahara',
        unit: 'Tata Usaha & Layanan IT',
        bio: 'Amanah, ketelitian, dan transparansi dalam setiap pengelolaan adalah kunci keberkahan bagi kemajuan pendidikan.',
        expertise: 'Pengelolaan Keuangan & Administrasi Sekolah',
        photoUrl: '/images/staff/hj-euis-muslimah.webp',
        isLeadership: true,
        orgTier: 2,
        reportsToId: kepsek.id,
        isActive: true,
        sortOrder: 8,
      },
    ],
  });

  // Tier 3: Kaprog, Kepala Unit & Koordinator
  await prisma.teacherStaff.createMany({
    data: [
      {
        id: 'marhas-staff-09',
        slug: 'h-m-taufik-azhari',
        fullName: 'H. M. Taufik Azhari, S.T., Gr.',
        roleTitle: 'Kaprog PPLG & Guru Produktif PPLG',
        unit: 'Program Keahlian PPLG',
        bio: 'Setiap baris kode yang kamu tulis hari ini adalah latihan membangun masa depan; jangan takut gagal saat mencoba hal baru.',
        expertise: 'Pengembangan Perangkat Lunak dan Gim (PPLG)',
        photoUrl: '/images/staff/h-m-taufik-azhari.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-02',
        isActive: true,
        sortOrder: 9,
      },
      {
        id: 'marhas-staff-10',
        slug: 'aldi-muhamad-noor',
        fullName: 'Aldi Muhamad Noor, S.T., Gr.',
        roleTitle: 'Kaprog MPO & Guru Produktif MPO',
        unit: 'Program Keahlian TMO',
        bio: 'Ketekunan di bengkel praktik membentuk ketelitian dan mental siap kerja yang selalu dicari oleh dunia industri.',
        expertise: 'Teknik Mesin Plus Otomotif (MPO) & Manajemen Bengkel',
        photoUrl: '/images/staff/aldi-muhamad-noor.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-02',
        isActive: true,
        sortOrder: 10,
      },
      {
        id: 'marhas-staff-11',
        slug: 'ridwan-maulana',
        fullName: 'Ridwan Maulana, S.T., Gr.',
        roleTitle: 'Kepala UP MSM & Guru Produktif MPO',
        unit: 'Program Keahlian TMO',
        bio: 'Belajar teknik berarti belajar bekerja dengan standar mutu nyata: teliti mengukur, aman bekerja, dan bertanggung jawab atas hasil.',
        expertise: 'Unit Produksi (UP MSM) & Pemesinan Otomotif',
        photoUrl: '/images/staff/ridwan-maulana.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-02',
        isActive: true,
        sortOrder: 11,
      },
      {
        id: 'marhas-staff-12',
        slug: 'farhan-fakhrudin',
        fullName: 'Farhan Fakhrudin, S.Kom.',
        roleTitle: 'Koordinator TEFA MDS & IT',
        unit: 'Program Keahlian PPLG',
        bio: 'Teaching Factory melatih siswa belajar layaknya profesional: berkolaborasi, memecahkan masalah nyata, dan menghasilkan karya bernilai.',
        expertise: 'Teaching Factory (TEFA) & Infrastruktur Teknologi Informasi',
        photoUrl: '/images/staff/farhan-fakhrudin.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-02',
        isActive: true,
        sortOrder: 12,
      },
      {
        id: 'marhas-staff-13',
        slug: 'rifqi-ihtifazhuddin-alwafi',
        fullName: 'Rifqi Ihtifazhuddin Alwafi, M.Pd., Gr.',
        roleTitle: 'BKK & Guru B. Indonesia',
        unit: 'Bimbingan Konseling & BKK',
        bio: 'Bahasa yang santun mencerminkan kejernihan pikiran; persiapkan kompetensi dan komunikasi terbaikmu menuju dunia kerja.',
        expertise: 'Bursa Kerja Khusus (BKK) & Bahasa Indonesia',
        photoUrl: '/images/staff/rifqi-ihtifazhuddin-alwafi.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-04',
        isActive: true,
        sortOrder: 13,
      },
      {
        id: 'marhas-staff-14',
        slug: 'parid-abdul-hadi',
        fullName: 'Parid Abdul Hadi, S.Ud., M.Pd., Gr.',
        roleTitle: 'Koordinator & Guru BP/BK',
        unit: 'Bimbingan Konseling & BKK',
        bio: 'Tidak ada langkah kecil yang sia-sia jika dijalani dengan doa, pendampingan yang tepat, dan keyakinan untuk bertumbuh.',
        expertise: 'Bimbingan Konseling & Pengembangan Karakter Siswa',
        photoUrl: '/images/staff/parid-abdul-hadi.webp',
        isLeadership: true,
        orgTier: 3,
        reportsToId: 'marhas-staff-03',
        isActive: true,
        sortOrder: 14,
      },
    ],
  });

  // Tier 4: Guru Produktif, Guru Mata Pelajaran, BP/BK, Staf Administrasi, IT, Perpustakaan & Operasional
  await prisma.teacherStaff.createMany({
    data: [
      { id: 'marhas-staff-15', slug: 'fitrianingsih', fullName: 'Fitrianingsih, S.Kom., Gr.', roleTitle: 'Guru Produktif PPLG', unit: 'Program Keahlian PPLG', bio: 'Teruslah berlatih dan bertanya, karena setiap programmer hebat pernah memulai dari rasa ingin tahu yang sederhana.', expertise: 'Pemrograman & Rekayasa Perangkat Lunak (PPLG)', photoUrl: '/images/staff/fitrianingsih.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-09', isActive: true, sortOrder: 15 },
      { id: 'marhas-staff-16', slug: 'muhammad-ramdani', fullName: 'Muhammad Ramdani', roleTitle: 'Guru Produktif PPLG', unit: 'Program Keahlian PPLG', bio: 'Konsistensi belajar setiap hari jauh lebih menentukan daripada bakat sesaat; jadilah pembelajar yang adaptif di era digital.', expertise: 'Pengembangan Aplikasi & Praktik Produktif PPLG', photoUrl: '/images/staff/muhammad-ramdani.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-09', isActive: true, sortOrder: 16 },
      { id: 'marhas-staff-17', slug: 'arni-jamaliyah', fullName: 'Arni Jamaliyah, S.Kom., Gr.', roleTitle: 'Guru Produktif PPLG', unit: 'Program Keahlian PPLG', bio: 'Kreativitas yang dipadukan dengan logika pemrograman akan melahirkan karya digital yang membanggakan.', expertise: 'Rekayasa Perangkat Lunak & Desain Digital (PPLG)', photoUrl: '/images/staff/arni-jamaliyah.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-09', isActive: true, sortOrder: 17 },
      { id: 'marhas-staff-18', slug: 'ilham-lesmana', fullName: 'Ilham Lesmana, S.Kom., Gr.', roleTitle: 'Guru Produktif PPLG', unit: 'Program Keahlian PPLG', bio: 'Kesalahan saat menguji program bukan kegagalan, melainkan petunjuk paling jujur untuk menjadi developer yang lebih matang.', expertise: 'Pengembangan Perangkat Lunak & Gim (PPLG)', photoUrl: '/images/staff/ilham-lesmana.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-09', isActive: true, sortOrder: 18 },
      { id: 'marhas-staff-19', slug: 'dinda-ratna-sari', fullName: 'Dinda Ratna Sari, S.Kom.', roleTitle: 'Guru Produktif PPLG', unit: 'Program Keahlian PPLG', bio: 'Teknologi dibuat untuk mempermudah manusia; berkaryalah dengan semangat kolaborasi, ketekunan, dan integritas.', expertise: 'Pemrograman & Proyek Digital PPLG', photoUrl: '/images/staff/dinda-ratna-sari.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-09', isActive: true, sortOrder: 19 },
      { id: 'marhas-staff-20', slug: 'supri', fullName: 'Supri, Drs.', roleTitle: 'Guru Produktif MPO', unit: 'Program Keahlian TMO', bio: 'Pengalaman dan kesabaran adalah guru terbaik di bengkel teknik; kuasai dasar pemesinan dengan penuh tanggung jawab.', expertise: 'Teknik Pemesinan & Otomotif (MPO)', photoUrl: '/images/staff/supri.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 20 },
      { id: 'marhas-staff-21', slug: 'ai-fatimawati', fullName: 'Ai Fatimawati, S.T., Gr.', roleTitle: 'Guru Produktif MPO & Staff Sarpras', unit: 'Program Keahlian TMO', bio: 'Ketelitian dalam gambar teknik dan kerapian alat kerja adalah cermin profesionalisme seorang insan teknik.', expertise: 'Teknik Mesin Plus Otomotif & Pengelolaan Sarpras', photoUrl: '/images/staff/ai-fatimawati.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 21 },
      { id: 'marhas-staff-22', slug: 'budi-afwan-nurkholis', fullName: 'Budi Afwan Nurkholis, S.Pd., Gr.', roleTitle: 'Guru Produktif MPO', unit: 'Program Keahlian TMO', bio: 'Utamakan keselamatan kerja (K3), pahami prosedur dengan benar, dan hasilkan pekerjaan presisi di setiap praktik.', expertise: 'Praktik Pemesinan & Teknologi Otomotif (MPO)', photoUrl: '/images/staff/budi-afwan-nurkholis.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 22 },
      { id: 'marhas-staff-23', slug: 'abdul-rohman', fullName: 'Abdul Rohman, A.Md.', roleTitle: 'Guru Produktif MPO & Operator Dapodik', unit: 'Program Keahlian TMO', bio: 'Data yang akurat dan keterampilan praktik yang teruji sama-sama membutuhkan ketekunan serta ketelitian setiap hari.', expertise: 'Teknik Mesin Otomotif & Manajemen Data Dapodik', photoUrl: '/images/staff/abdul-rohman.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 23 },
      { id: 'marhas-staff-24', slug: 'salsabila-pragita', fullName: 'Salsabila Pragita, S.Pd.', roleTitle: 'Guru Produktif MPO', unit: 'Program Keahlian TMO', bio: 'Jangan pernah ragu belajar di dunia teknik; kompetensi lahir dari keberanian mencoba dan ketekunan mengulang.', expertise: 'Pembelajaran Produktif Teknik Mesin Plus Otomotif', photoUrl: '/images/staff/salsabila-pragita.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 24 },
      { id: 'marhas-staff-25', slug: 'andini-talia-a', fullName: 'Andini Talia A.', roleTitle: 'Toolwoman', unit: 'Program Keahlian TMO', bio: 'Kesiapan alat yang tertata rapi membantu setiap siswa belajar praktik lebih aman, efektif, dan tepat waktu.', expertise: 'Manajemen Peralatan & Inventaris Bengkel Workshop', photoUrl: '/images/staff/andini-talia-a.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-10', isActive: true, sortOrder: 25 },
      { id: 'marhas-staff-26', slug: 'eka-sofiati', fullName: 'Eka Sofiati, S.H., Gr.', roleTitle: 'Guru PPKn', unit: 'Guru Mata Pelajaran', bio: 'Jadilah generasi terampil yang juga menjunjung tinggi hukum, etika bermasyarakat, dan cinta tanah air.', expertise: 'Pendidikan Pancasila dan Kewarganegaraan (PPKn)', photoUrl: '/images/staff/eka-sofiati.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 26 },
      { id: 'marhas-staff-27', slug: 'roni-fitri', fullName: 'Roni Fitri, S.Pd., Gr.', roleTitle: 'Guru IPAS', unit: 'Guru Mata Pelajaran', bio: 'Ilmu pengetahuan mengajarkan kita membaca alam dan lingkungan sekitar dengan rasa syukur serta nalar ilmiah.', expertise: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', photoUrl: '/images/staff/roni-fitri.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 27 },
      { id: 'marhas-staff-28', slug: 'endi-herdian', fullName: 'Endi Herdian, S.Pd., Gr.', roleTitle: 'Guru Kewirausahaan', unit: 'Guru Mata Pelajaran', bio: 'Wirausaha bukan hanya soal berjualan, melainkan keberanian melihat peluang, menciptakan nilai, dan pantang menyerah.', expertise: 'Projek Kreatif dan Kewirausahaan', photoUrl: '/images/staff/endi-herdian.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 28 },
      { id: 'marhas-staff-29', slug: 'dhony-dhanardono', fullName: 'Dhony Dhanardono, S.Pd., Gr.', roleTitle: 'Guru B. Inggris', unit: 'Guru Mata Pelajaran', bio: 'Menguasai bahasa global membuka akses pengetahuan dan peluang karier internasional yang jauh lebih luas.', expertise: 'Bahasa Inggris Vokasi & Komunikasi Global', photoUrl: '/images/staff/dhony-dhanardono.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 29 },
      { id: 'marhas-staff-30', slug: 'rizka-nurjanah', fullName: 'Rizka Nurjanah, S.Pd., Gr.', roleTitle: 'Guru Matematika', unit: 'Guru Mata Pelajaran', bio: 'Matematika bukan untuk ditakuti, melainkan dilatih selangkah demi selangkah hingga logika menjadi kebiasaan.', expertise: 'Matematika Terapan SMK', photoUrl: '/images/staff/rizka-nurjanah.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 30 },
      { id: 'marhas-staff-31', slug: 'vepbri-setyowati-sutrasno', fullName: 'Vepbri Setyowati Sutrasno, S.Pd.', roleTitle: 'Guru Matematika', unit: 'Guru Mata Pelajaran', bio: 'Setiap persoalan pasti memiliki jalan penyelesaian jika dihadapi dengan tenang, runtut, dan tekun berlatih.', expertise: 'Matematika & Pemecahan Masalah Logis', photoUrl: '/images/staff/vepbri-setyowati-sutrasno.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 31 },
      { id: 'marhas-staff-32', slug: 'thesa-desiarisandi', fullName: 'Thesa Desiarisandi, S.Pd.I., Gr.', roleTitle: 'Guru PAI', unit: 'Guru Mata Pelajaran', bio: 'Ilmu pengetahuan akan semakin bermakna ketika dibimbing oleh iman yang kokoh dan akhlak mulia dalam keseharian.', expertise: 'Pendidikan Agama Islam & Budi Pekerti', photoUrl: '/images/staff/thesa-desiarisandi.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 32 },
      { id: 'marhas-staff-33', slug: 'ika-kartika', fullName: 'Ika Kartika, S.Si.', roleTitle: 'Guru B. Indonesia & Staff Perpus', unit: 'Guru Mata Pelajaran', bio: 'Membaca memperluas cakrawala berpikir, dan menulis mengabadikan gagasan baik yang bermanfaat bagi sesama.', expertise: 'Bahasa Indonesia, Literasi & Layanan Perpustakaan', photoUrl: '/images/staff/ika-kartika.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 33 },
      { id: 'marhas-staff-34', slug: 'ako-jaelani', fullName: 'Ako Jaelani, S.Sn., Gr.', roleTitle: 'Guru Seni, Sejarah & B. Sunda', unit: 'Guru Mata Pelajaran', bio: 'Mengenal seni, sejarah, dan budaya daerah membuat kita melangkah ke masa depan tanpa kehilangan jati diri.', expertise: 'Seni Budaya, Sejarah & Bahasa Sunda', photoUrl: '/images/staff/ako-jaelani.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 34 },
      { id: 'marhas-staff-35', slug: 'riki-lukmanul-hakim', fullName: 'Riki Lukmanul Hakim, S.Pd.', roleTitle: 'Guru PAI', unit: 'Guru Mata Pelajaran', bio: 'Keberhasilan sejati adalah saat kecerdasan keahlian berjalan seiring dengan kerendahan hati dan ketakwaan.', expertise: 'Pendidikan Agama Islam & Pembinaan Karakter', photoUrl: '/images/staff/riki-lukmanul-hakim.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 35 },
      { id: 'marhas-staff-36', slug: 'tsany-rizal-thanthawi', fullName: 'Tsany Rizal Thanthawi', roleTitle: 'Guru B. Jepang', unit: 'Guru Mata Pelajaran', bio: 'Belajar bahasa Jepang sekaligus melatih etos kerja disiplin, saling menghormati, dan kesiapan berkarier di industri global.', expertise: 'Bahasa Jepang & Budaya Kerja Industri', photoUrl: '/images/staff/tsany-rizal-thanthawi.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 36 },
      { id: 'marhas-staff-37', slug: 'm-iqbal-rahmat', fullName: 'M. Iqbal Rahmat, S.Pd.', roleTitle: 'Guru PAI', unit: 'Guru Mata Pelajaran', bio: 'Mulailah setiap aktivitas belajar dengan niat baik dan doa, karena keberkahan ilmu hadir dari keikhlasan.', expertise: 'Pendidikan Agama Islam & Keagamaan Sekolah', photoUrl: '/images/staff/m-iqbal-rahmat.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-02', isActive: true, sortOrder: 37 },
      { id: 'marhas-staff-38', slug: 'nabila-meiliana-salsabila', fullName: 'Nabila Meiliana Salsabila, S.Pd., Gr.', roleTitle: 'Guru BP/BK', unit: 'Bimbingan Konseling & BKK', bio: 'Jangan takut bercerita dan berproses; setiap tantangan masa remaja bisa dilalui saat kamu mau mengenal dirimu dengan baik.', expertise: 'Bimbingan Konseling Pribadi, Sosial & Karier', photoUrl: '/images/staff/nabila-meiliana-salsabila.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-14', isActive: true, sortOrder: 38 },
      { id: 'marhas-staff-39', slug: 'siti-aisyah-noor-hakim', fullName: 'Siti Aisyah Noor Hakim, S.Psi.', roleTitle: 'BP/BK', unit: 'Bimbingan Konseling & BKK', bio: 'Kesehatan mental dan kepercayaan diri adalah bekal berharga agar setiap siswa mampu berkembang secara optimal.', expertise: 'Psikologi Pendidikan & Konseling Siswa (BP/BK)', photoUrl: '/images/staff/siti-aisyah-noor-hakim.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-14', isActive: true, sortOrder: 39 },
      { id: 'marhas-staff-40', slug: 'fahmi-aulia-hamzawi', fullName: 'Fahmi Aulia Hamzawi, S.Pd.', roleTitle: 'Guru BP/BK', unit: 'Bimbingan Konseling & BKK', bio: 'Setiap siswa punya kesempatan yang sama untuk tumbuh menjadi versi terbaik dirinya apabila diarahkan dengan tepat.', expertise: 'Bimbingan Konseling & Pembinaan Siswa', photoUrl: '/images/staff/fahmi-aulia-hamzawi.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-14', isActive: true, sortOrder: 40 },
      { id: 'marhas-staff-41', slug: 'thesthivan-ready', fullName: 'Thesthivan Ready, S.Kom.', roleTitle: 'Pembina OSIS', unit: 'Bimbingan Konseling & BKK', bio: 'Berorganisasi di OSIS melatih kepemimpinan, empati, dan keberanian mengambil tanggung jawab sebelum terjun ke masyarakat.', expertise: 'Pembinaan OSIS, Kepemimpinan Siswa & Teknologi', photoUrl: '/images/staff/thesthivan-ready.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-03', isActive: true, sortOrder: 41 },
      { id: 'marhas-staff-42', slug: 'eka-nurhayati', fullName: 'Eka Nurhayati', roleTitle: 'Staff Administrasi', unit: 'Tata Usaha & Layanan IT', bio: 'Pelayanan administrasi yang tulus dan tertib hadir untuk mendukung kenyamanan seluruh warga sekolah.', expertise: 'Layanan Administrasi & Kesekretariatan Sekolah', photoUrl: '/images/staff/eka-nurhayati.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-07', isActive: true, sortOrder: 42 },
      { id: 'marhas-staff-43', slug: 'siti-zahra-nurhasanah', fullName: 'Siti Zahra Nurhasanah, S.M.', roleTitle: 'Staff Administrasi', unit: 'Tata Usaha & Layanan IT', bio: 'Ketertiban dokumen dan komunikasi layanan yang hangat menjadi kunci kelancaran kegiatan akademik sekolah.', expertise: 'Administrasi Pendidikan & Manajemen Layanan', photoUrl: '/images/staff/siti-zahra-nurhasanah.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-07', isActive: true, sortOrder: 43 },
      { id: 'marhas-staff-44', slug: 'sendy-alvianto', fullName: 'Sendy Alvianto', roleTitle: 'Staff IT', unit: 'Tata Usaha & Layanan IT', bio: 'Jaringan, perangkat, dan sistem digital yang stabil menjaga proses belajar dan operasional sekolah berjalan lancar setiap waktu.', expertise: 'Dukungan Infrastruktur IT & Jaringan Sekolah', photoUrl: '/images/staff/sendy-alvianto.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-07', isActive: true, sortOrder: 44 },
      { id: 'marhas-staff-45', slug: 'rahmi-yazmin', fullName: 'Rahmi Yazmin, S.E.', roleTitle: 'Staff IT & Sosmed', unit: 'Tata Usaha & Layanan IT', bio: 'Setiap prestasi dan kegiatan baik siswa layak didokumentasikan dengan kreatif untuk menginspirasi lebih banyak orang.', expertise: 'Media Digital, Konten Publikasi & Dukungan IT', photoUrl: '/images/staff/rahmi-yazmin.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-07', isActive: true, sortOrder: 45 },
      { id: 'marhas-staff-46', slug: 'genta-sidik-permana', fullName: 'Genta Sidik Permana', roleTitle: 'Staff Perpus', unit: 'Tata Usaha & Layanan IT', bio: 'Perpustakaan yang nyaman dan tertata adalah rumah kedua bagi rasa ingin tahu dan budaya literasi siswa.', expertise: 'Pengelolaan Koleksi & Layanan Perpustakaan', photoUrl: '/images/staff/genta-sidik-permana.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-07', isActive: true, sortOrder: 46 },
      { id: 'marhas-staff-47', slug: 'ridwan-nasrulloh', fullName: 'Ridwan Nasrulloh', roleTitle: 'Security', unit: 'Keamanan & Operasional', bio: 'Keamanan dan ketertiban lingkungan kampus adalah tanggung jawab bersama yang selalu kami jaga dengan penuh kewaspadaan.', expertise: 'Keamanan Lingkungan & Ketertiban Kampus', photoUrl: '/images/staff/ridwan-nasrulloh.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 47 },
      { id: 'marhas-staff-48', slug: 'tian-sutiana', fullName: 'Tian Sutiana', roleTitle: 'Security', unit: 'Keamanan & Operasional', bio: 'Melayani dengan sikap sigap, ramah, dan tegas agar seluruh siswa dan guru merasa aman berada di sekolah.', expertise: 'Keamanan & Pelayanan Lingkungan Kampus', photoUrl: '/images/staff/tian-sutiana.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 48 },
      { id: 'marhas-staff-49', slug: 'edi-suwandi', fullName: 'Edi Suwandi', roleTitle: 'Security & Caraka Kampus 2', unit: 'Keamanan & Operasional', bio: 'Bekerja dengan ikhlas dalam menjaga keamanan serta kebersihan area Kampus 2 adalah bagian dari pengabdian terbaik.', expertise: 'Keamanan & Operasional Kebersihan Kampus 2', photoUrl: '/images/staff/edi-suwandi.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-06', isActive: true, sortOrder: 49 },
      { id: 'marhas-staff-50', slug: 'mumu-muharom', fullName: 'Mumu Muharom', roleTitle: 'Driver', unit: 'Keamanan & Operasional', bio: 'Keselamatan dan ketepatan waktu di setiap perjalanan dinas sekolah adalah prioritas utama kami.', expertise: 'Transportasi & Operasional Kendaraan Sekolah', photoUrl: '/images/staff/mumu-muharom.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 50 },
      { id: 'marhas-staff-51', slug: 'sandi-sofyan', fullName: 'Sandi Sofyan', roleTitle: 'Caraka Kampus 1', unit: 'Keamanan & Operasional', bio: 'Ruang kelas dan halaman yang bersih menumbuhkan kenyamanan belajar dan rasa memiliki terhadap sekolah.', expertise: 'Kebersihan & Dukungan Operasional Kampus 1', photoUrl: '/images/staff/sandi-sofyan.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 51 },
      { id: 'marhas-staff-52', slug: 'irwan', fullName: 'Irwan', roleTitle: 'Caraka Kampus 1 & 3', unit: 'Keamanan & Operasional', bio: 'Merawat kebersihan fasilitas sekolah adalah langkah sederhana yang berdampak besar bagi kelancaran aktivitas belajar.', expertise: 'Kebersihan & Operasional Kampus 1 & 3', photoUrl: '/images/staff/irwan.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 52 },
      { id: 'marhas-staff-53', slug: 'endos', fullName: 'Endos', roleTitle: 'Caraka Kampus 1', unit: 'Keamanan & Operasional', bio: 'Kerapian dan kebersihan lingkungan sekolah mencerminkan budaya disiplin seluruh warganya.', expertise: 'Kebersihan & Perawatan Lingkungan Kampus 1', photoUrl: '/images/staff/endos.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 53 },
      { id: 'marhas-staff-54', slug: 'yayat', fullName: 'Yayat', roleTitle: 'Marbot', unit: 'Keamanan & Operasional', bio: 'Menjaga kesucian dan kenyamanan tempat ibadah sekolah agar seluruh warga selalu tenang beribadah dan berdoa.', expertise: 'Pemeliharaan & Kebersihan Sarana Ibadah Sekolah', photoUrl: '/images/staff/yayat.webp', isLeadership: false, orgTier: 4, reportsToId: 'marhas-staff-05', isActive: true, sortOrder: 54 },
    ],
  });

  // 10. Facilities
  const facilities = [
    {
      slug: 'lab-rpl-coding',
      category: 'Lab PPLG & IT',
      title: 'Laboratorium Coding & Rekayasa Perangkat Lunak',
      subtitle: 'Standar Kerja Developer Industri Modern',
      description:
        'Ruang praktik utama jurusan Pengembangan Perangkat Lunak dan Gim (PPLG) yang dilengkapi perangkat komputer berperforma tinggi, koneksi internet fiber dedicated, serta proyektor interaktif untuk sesi live coding, pengujian API, hingga pengembangan gim 2D/3D.',
      specs: [
        '36 Unit PC Workstation Dual-Display Ready',
        'Jaringan Fiber Optik & Server Lokal Praktik',
        'Pendingin Ruangan Penuh & Tata Akustik Nyaman',
      ],
      capacity: '36 Siswa / Sesi',
      imageUrl: '/images/fasilitas-coding.webp',
      showOnHome: true,
      sortOrder: 1,
    },
    {
      slug: 'lab-pplg-kolaborasi',
      category: 'Lab PPLG & IT',
      title: 'Studio Desain UI/UX & Kolaborasi Proyek',
      subtitle: 'Ruang Project-Based Learning & Kelas Industri',
      description:
        'Dirancang untuk diskusi tim proyek perangkat lunak, perancangan antarmuka digital (UI/UX), presentasi purwarupa aplikasi di depan mentor industri, dan pembinaan peserta Lomba Kompetensi Siswa (LKS).',
      specs: [
        'Area Kerja Tim Kolaboratif & Whiteboard Dinding',
        'Perangkat Uji Coba Aplikasi Mobile & Web',
        'Akses Repository & Simulasi Deployment Cloud',
      ],
      capacity: '30 Siswa / Sesi',
      imageUrl: '/images/fasilitas-coding.webp',
      showOnHome: true,
      sortOrder: 2,
    },
    {
      slug: 'bengkel-bubut-cnc',
      category: 'Bengkel Mesin & Otomotif',
      title: 'Workshop Mesin Bubut, Frais & Pemesinan Presisi',
      subtitle: 'Praktik Manufaktur Berstandar Keselamatan K3',
      description:
        'Fasilitas inti program Teknik Mesin Plus Otomotif berisi jajaran mesin bubut konvensional, mesin frais, gerinda datar, dan alat ukur presisi seperti mikrometer serta dial indicator guna melatih ketelitian komponen manufaktur.',
      specs: [
        'Unit Mesin Bubut & Frais Industri Terkalibrasi',
        'Meja Kerja Metrologi & Alat Ukur Presisi Lengkap',
        'Penerapan Marka Lantai & APD K3 Bengkel Penuh',
      ],
      capacity: '24 Siswa / Sesi',
      imageUrl: '/images/fasilitas-bubut.webp',
      showOnHome: true,
      sortOrder: 3,
    },
    {
      slug: 'bengkel-otomotif-injeksi',
      category: 'Bengkel Mesin & Otomotif',
      title: 'Bengkel Praktik Otomotif & Diagnostik Injeksi',
      subtitle: 'Perawatan Berkala & Sistem Kelistrikan Kendaraan',
      description:
        'Menyediakan stall servis kendaraan, unit mesin trainer injeksi elektronik (EFI/PGM-FI), scanner diagnostik komputer, serta perlengkapan overhoul mekanik agar siswa terbiasa bekerja layaknya mekanik bengkel resmi.',
      specs: [
        'Stall Servis Berkala & Tool Cabinet Standar Bengkel',
        'Alat Diagnostik Sistem Injeksi & Kelistrikan',
        'Area Uji Performa & Keselamatan Kerja Terstandar',
      ],
      capacity: '24 Siswa / Sesi',
      imageUrl: '/images/tmo-hero-bg.webp',
      showOnHome: true,
      sortOrder: 4,
    },
    {
      slug: 'gedung-utama-kampus',
      category: 'Sarana Kampus',
      title: 'Gedung Utama & Ruang Belajar Nyaman',
      subtitle: 'Lingkungan Akademik Asri & Tertib',
      description:
        'Kompleks bangunan utama SMK Marhas Margahayu menghadirkan ruang kelas terang dengan ventilasi alami dan proyektor LCD, ruang layanan administrasi terpadu, serta pusat informasi SPMB dan Bursa Kerja Khusus.',
      specs: [
        'Ruang Kelas Berproyektor & Audio Pembelajaran',
        'Ruang Layanan SPMB, Hubin, & Konseling Siswa',
        'Sistem Keamanan & Kebersihan Sekolah Berkelanjutan',
      ],
      capacity: 'Seluruh Warga Sekolah',
      imageUrl: '/images/hero-marhas-bg.webp',
      showOnHome: true,
      sortOrder: 5,
    },
    {
      slug: 'lapangan-kampus-aula',
      category: 'Sarana Kampus',
      title: 'Halaman Kampus, Aula Kegiatan & Area Upacara',
      subtitle: 'Pusat Ekstrakurikuler, Expo Karya & Campus Hiring',
      description:
        'Area terbuka dan fasilitas serbaguna yang digunakan untuk apel pagi, latihan Paskibra dan olahraga, pameran inovasi tahunan siswa, serta penyelenggaraan seleksi kerja langsung bersama perusahaan mitra.',
      specs: [
        'Lapangan Upacara & Lapangan Olahraga Terpadu',
        'Ruang Aula Presentasi & Campus Hiring BKK',
        'Area Parkir Siswa Tertata & Kantin Sehat',
      ],
      capacity: '500+ Orang',
      imageUrl: '/images/fasilitas-kampus.webp',
      showOnHome: true,
      sortOrder: 6,
    },
  ];

  for (const fac of facilities) {
    await prisma.facility.upsert({
      where: { slug: fac.slug },
      update: fac,
      create: fac,
    });
  }

  // 11. Extracurriculars
  const ekskuls = [
    {
      slug: 'osis-smk-marhas',
      title: 'OSIS SMK Marhas',
      category: 'Organisasi & Kepemimpinan',
      schedule: 'Setiap Rabu & Jumat · 15.00 - 17.00 WIB',
      coachName: 'Wakil Kepala Sekolah Bidang Kesiswaan',
      description:
        'Organisasi Siswa Intra Sekolah yang melatih kepemimpinan, manajemen program kerja, komunikasi publik, serta menjadi motor penggerak seluruh agenda kesiswaan SMK Marhas Margahayu.',
      achievementsNote:
        'Penyelenggara Utama PORAK, LDKS, MPLS, dan Hari Guru Nasional',
      imageUrl: '/images/ekskul/osis.webp',
      sortOrder: 1,
    },
    {
      slug: 'pramuka',
      title: 'Pramuka',
      category: 'Kepanduan & Karakter',
      schedule: 'Setiap Jumat · 14.30 - 17.00 WIB',
      coachName: 'Pembina Pramuka Penegak SMK Marhas',
      description:
        'Gerakan kepanduan Penegak yang membentuk kemandirian, kedisiplinan, kecakapan bertahan hidup di alam terbuka, pionering, dan jiwa sosial peserta didik.',
      achievementsNote:
        'Kontingen Aktif Kwarran Margahayu & Perkemahan Penegak Bantara',
      imageUrl: '/images/ekskul/pramuka.webp',
      sortOrder: 2,
    },
    {
      slug: 'paskibra',
      title: 'Paskibra',
      category: 'Baris-Berbaris',
      schedule: 'Setiap Senin & Kamis · 15.00 - 17.00 WIB',
      coachName: 'Pembina Paskibra SMK Marhas',
      description:
        'Pembinaan baris-berbaris, variasi formasi upacara bendera, penguatan fisik dan mental disiplin, serta persiapan kompetisi LKBB antar pelajar.',
      achievementsNote:
        'Pasukan Pengibar Bendera Resmi & Delegasi LKBB Bandung Raya',
      imageUrl: '/images/ekskul/paskibra.webp',
      sortOrder: 3,
    },
    {
      slug: 'english-club',
      title: 'English Club',
      category: 'Bahasa & Literasi',
      schedule: 'Setiap Selasa · 15.00 - 17.00 WIB',
      coachName: 'Tim Guru Bahasa Inggris SMK Marhas',
      description:
        'Komunitas praktik bahasa Inggris aktif melalui conversation club, speech, storytelling, debat pelajar, dan simulasi wawancara kerja berbahasa Inggris.',
      achievementsNote:
        'Pembinaan Speaking, Debate, Speech & Persiapan Wawancara Kerja Global',
      imageUrl: '/images/ekskul/english-club.webp',
      sortOrder: 4,
    },
    {
      slug: 'digital-community-marhas-dicomma',
      title: 'Digital Community Marhas (DICOMMA)',
      category: 'Teknologi & Media Digital',
      schedule: 'Setiap Selasa & Kamis · 15.00 - 17.00 WIB',
      coachName: 'Tim Pembina Kreatif & PPLG SMK Marhas',
      description:
        'Komunitas digital kreatif SMK Marhas yang mewadahi bakat fotografi, videografi, editing konten, desain grafis, penyiaran acara, dan eksplorasi media digital modern.',
      achievementsNote:
        'Tim Kreatif Dokumentasi, Desain, Fotografi, Videografi & Konten @marhasupdate',
      imageUrl: '/images/ekskul/dicomma.webp',
      sortOrder: 5,
    },
    {
      slug: 'basket',
      title: 'Basket',
      category: 'Olahraga',
      schedule: 'Setiap Senin & Rabu · 15.30 - 17.30 WIB',
      coachName: 'Pelatih Basket SMK Marhas',
      description:
        'Pembinaan teknik fundamental bola basket, pola serangan dan pertahanan tim, penguatan stamina, serta kompetisi kejuaraan pelajar tingkat Kabupaten Bandung hingga Jawa Barat.',
      achievementsNote:
        'Juara 3 Dynamix Basketball Invitational Vol. 3 Tingkat Kabupaten Bandung',
      imageUrl: '/images/ekskul/basket.webp',
      sortOrder: 6,
    },
    {
      slug: 'futsal',
      title: 'Futsal',
      category: 'Olahraga',
      schedule: 'Setiap Selasa & Sabtu · 15.30 - 17.30 WIB',
      coachName: 'Pelatih Futsal SMK Marhas',
      description:
        'Latihan fisik terukur, penguasaan bola cepat, rotasi strategi permainan tim, serta uji tanding rutin antar sekolah untuk melahirkan atlet futsal pelajar yang sportif.',
      achievementsNote:
        'Skuad Aktif Turnamen Futsal Pelajar Putra & Putri Bandung Raya',
      imageUrl: '/images/ekskul/futsal.webp',
      sortOrder: 7,
    },
    {
      slug: 'bola-voli',
      title: 'Bola Voli',
      category: 'Olahraga',
      schedule: 'Setiap Rabu & Jumat · 15.30 - 17.30 WIB',
      coachName: 'Pembina Olahraga Bola Voli',
      description:
        'Wadah latihan passing, smash, blocking, kekompakan komunikasi lapangan, serta pembinaan fisik bagi siswa dan siswi penggemar olahraga bola voli.',
      achievementsNote: 'Tim Bola Voli Putra & Putri SMK Marhas Margahayu',
      imageUrl: '/images/ekskul/voli.webp',
      sortOrder: 8,
    },
    {
      slug: 'badminton',
      title: 'Badminton',
      category: 'Olahraga',
      schedule: 'Setiap Kamis · 15.30 - 17.30 WIB',
      coachName: 'Pembina Olahraga Bulu Tangkis',
      description:
        'Latihan footwork, kelincahan refleks, akurasi servis dan smash, serta tanding sparing rutin untuk mengasah prestasi siswa di cabang bulu tangkis.',
      achievementsNote:
        'Pembinaan Tunggal & Ganda Pelajar Kecamatan Margahayu & Kab. Bandung',
      imageUrl: '/images/ekskul/badminton.webp',
      sortOrder: 9,
    },
    {
      slug: 'pencak-silat',
      title: 'Pencak Silat',
      category: 'Bela Diri',
      schedule: 'Setiap Selasa & Jumat · 15.30 - 17.30 WIB',
      coachName: 'Pelatih Pencak Silat SMK Marhas',
      description:
        'Pelestarian seni bela diri tradisional Indonesia sekaligus pembinaan atlet prestasi kategori tanding dan seni tunggal-ganda-regu hingga kejuaraan tingkat nasional.',
      achievementsNote:
        'Borong 7 Medali (2 Emas, 3 Perak, 2 Perunggu) YoSilat National Championship 2026',
      imageUrl: '/images/ekskul/silat.webp',
      sortOrder: 10,
    },
  ];

  for (const eks of ekskuls) {
    await prisma.extracurricular.upsert({
      where: { slug: eks.slug },
      update: eks,
      create: eks,
    });
  }

  // 12. Gallery Items
  await prisma.galleryItem.deleteMany({});
  await prisma.galleryItem.createMany({
    data: [
      {
        title: 'Lingkungan Kampus Utama SMK Marhas',
        category: 'Kampus',
        caption: 'Gedung utama SMK Pusat Keunggulan yang bersih, tertib, dan kondusif.',
        imageUrl: '/images/hero-marhas-bg.webp',
        eventDate: 'November 2026',
        isFeatured: true,
        sortOrder: 1,
      },
      {
        title: 'Praktik Pemrograman di Lab PPLG',
        category: 'PPLG',
        caption: 'Sesi praktikum pengembangan aplikasi web full-stack oleh siswa PPLG.',
        imageUrl: '/images/fasilitas-coding.webp',
        eventDate: 'November 2026',
        isFeatured: true,
        sortOrder: 2,
      },
      {
        title: 'Praktik Mesin Bubut Presisi',
        category: 'Teknik Mesin',
        caption: 'Pengoperasian mesin bubut dengan standar keselamatan kerja K3 industri.',
        imageUrl: '/images/fasilitas-bubut.webp',
        eventDate: 'Oktober 2026',
        isFeatured: true,
        sortOrder: 3,
      },
      {
        title: 'Workshop Perawatan Kendaraan Bermotor',
        category: 'Otomotif',
        caption: 'Pemeriksaan sistem injeksi dan servis berkala di bengkel otomotif.',
        imageUrl: '/images/tmo-hero-bg.webp',
        eventDate: 'Oktober 2026',
        isFeatured: true,
        sortOrder: 4,
      },
      {
        title: 'Kelas Diskusi Proyek Aplikasi Web',
        category: 'PPLG',
        caption: 'Kolaborasi tim siswa dalam Project-Based Learning bersama guru produktif.',
        imageUrl: '/images/fasilitas-coding.webp',
        eventDate: 'Oktober 2026',
        isFeatured: true,
        sortOrder: 5,
      },
      {
        title: 'Halaman & Sarana Kampus Terpadu',
        category: 'Kampus',
        caption: 'Pusat pelaksanaan apel pagi, ekstrakurikuler, dan pameran inovasi siswa.',
        imageUrl: '/images/fasilitas-kampus.webp',
        eventDate: 'September 2026',
        isFeatured: true,
        sortOrder: 6,
      },
    ],
  });

  // 13. Testimonials (All 9 existing testimonials)
  await prisma.testimonial.deleteMany({});
  await prisma.testimonial.createMany({
    data: [
      {
        headline: 'Siap terjun langsung di lini produksi industri',
        quote:
          'Lulusan SMK Marhas Margahayu cepat beradaptasi di bengkel produksi kami. Disiplin kerja serta ketelitian pengukuran presisinya sangat baik.',
        authorName: 'Hendri Kurniawan',
        authorRole: 'Supervisor Produksi · Mitra Otomotif',
        imageUrl: '/images/tmo-hero-bg.webp',
        imageBg: 'bg-slate-900',
        sortOrder: 1,
      },
      {
        headline: 'Langsung berkontribusi sejak masa PKL',
        quote:
          'Siswa PPLG SMK Marhas mampu berkolaborasi membangun aplikasi web modern dengan pemahaman logika dan alur kerja tim yang solid.',
        authorName: 'Nadia Putri Rahma',
        authorRole: 'Tech Lead · Mitra Software House',
        imageUrl: '/images/fasilitas-coding.webp',
        imageBg: 'bg-sky-900',
        sortOrder: 2,
      },
      {
        headline: 'Praktik nyata dengan fasilitas berstandar industri',
        quote:
          'Pembelajaran praktik langsung dan bimbingan guru membuat kami percaya diri menghadapi uji kompetensi hingga siap bekerja.',
        authorName: 'Siti & Rekan',
        authorRole: 'Siswi Teknik Mesin Plus Otomotif',
        imageUrl: '/images/model-left.webp',
        imageBg: 'bg-[#dce9fe]',
        sortOrder: 3,
      },
      {
        headline: 'Akhlak mulia berjalan seiring keahlian teknis',
        quote:
          'Sebagai orang tua, kami tenang melihat perkembangan kemandirian, kedisiplinan, serta kesiapan karier anak selama belajar di SMK Marhas.',
        authorName: 'Keluarga Besar Siswa',
        authorRole: 'SMK Pusat Keunggulan Bandung',
        imageUrl: '/images/contact-students.webp',
        imageBg: 'bg-[#d6e6ff]',
        sortOrder: 4,
      },
      {
        headline: 'Penyaluran karier aktif lewat BKK sekolah',
        quote:
          'Pendampingan Bursa Kerja Khusus membantu siswa mengenali dunia kerja sejak dini hingga terhubung dengan perusahaan mitra terpercaya.',
        authorName: 'Siswi Berprestasi',
        authorRole: 'Program Keahlian SMK Marhas',
        imageUrl: '/images/model-right.webp',
        imageBg: 'bg-[#e2ecfc]',
        sortOrder: 5,
      },
      {
        headline: 'Pembekalan presisi & K3 sejak hari pertama',
        quote:
          'Standar keselamatan kerja dan kedisiplinan di bengkel membiasakan kami bekerja teliti sesuai budaya industri manufaktur modern.',
        authorName: 'Tim Praktik Pemesinan',
        authorRole: 'Teknik Mesin Plus Otomotif',
        imageUrl: '/images/tmo-hero-students.webp',
        imageBg: 'bg-[#d9e7fd]',
        sortOrder: 6,
      },
      {
        headline: 'Siap membangun produk digital dan gim',
        quote:
          'Lab komputer lengkap serta proyek nyata membuat siswa PPLG terbiasa merancang antarmuka, kode bersih, hingga presentasi produk.',
        authorName: 'Tim Pengembang PPLG',
        authorRole: 'Pengembangan Perangkat Lunak & Gim',
        imageUrl: '/images/pplg-hero-students.webp',
        imageBg: 'bg-[#dbe9fe]',
        sortOrder: 7,
      },
      {
        headline: 'Lingkungan sekolah aman, bersih, dan suportif',
        quote:
          'Suasana belajar yang nyaman dan kolaboratif mendorong siswa berkembang secara akademik maupun soft skill kepemimpinan.',
        authorName: 'Hj. Siti Maryam, S.H., M.M.',
        authorRole: 'Kepala SMK Marhas Margahayu',
        imageUrl: '/images/kepsek-cutout.webp',
        imageBg: 'bg-[#dce9fe]',
        sortOrder: 8,
      },
      {
        headline: 'Bengkel bubut lengkap mendukung uji kompetensi',
        quote:
          'Ketersediaan unit mesin praktik yang memadai mempercepat penguasaan teknik bubut, frais, dan metrologi industri bagi setiap siswa.',
        authorName: 'Workshop Pemesinan',
        authorRole: 'Fasilitas Utama Teknik Mesin',
        imageUrl: '/images/fasilitas-bubut.webp',
        imageBg: 'bg-slate-800',
        sortOrder: 9,
      },
    ],
  });

  // 14. FAQs
  await prisma.faq.deleteMany({});
  await prisma.faq.createMany({
    data: [
      {
        question: 'Bagaimana cara mendaftar SPMB 2027 di SMK Marhas Margahayu?',
        answer:
          'Calon peserta didik dapat menekan tombol Daftar SPMB pada halaman utama untuk mengisi formulir pendaftaran awal, atau datang langsung ke sekretariat SPMB di kampus SMK Marhas Margahayu untuk verifikasi berkas dan tes minat bakat.',
        category: 'SPMB',
        sortOrder: 1,
      },
      {
        question: 'Apa saja program keahlian unggulan yang tersedia di SMK Marhas?',
        answer:
          'Sebagai SMK Pusat Keunggulan, kami berfokus pada dua jurusan siap industri: Pengembangan Perangkat Lunak dan Gim (PPLG) serta Teknik Mesin Plus Otomotif dengan kurikulum sinkronisasi dunia usaha.',
        category: 'Program Keahlian',
        sortOrder: 2,
      },
      {
        question: 'Apakah tersedia jalur prestasi dan keringanan biaya pendidikan?',
        answer:
          'Ya, SMK Marhas membuka jalur prestasi akademik maupun non-akademik bagi lulusan SMP/MTs berprestasi beserta program keringanan biaya pendaftaran pada gelombang pertama.',
        category: 'SPMB',
        sortOrder: 3,
      },
      {
        question: 'Bagaimana dukungan sekolah untuk penyaluran kerja dan magang (PKL)?',
        answer:
          'Melalui unit Bursa Kerja Khusus (BKK), siswa dibekali pelatihan budaya kerja 5R, sertifikasi kompetensi BNSP, penempatan PKL di perusahaan mitra nasional, hingga seleksi rekrutmen kerja langsung di kampus.',
        category: 'BKK & Karier',
        sortOrder: 4,
      },
      {
        question: 'Apakah lulusan SMK Marhas tetap bisa melanjutkan kuliah ke perguruan tinggi?',
        answer:
          'Tentu. Selain siap langsung bekerja di industri maupun berwirausaha, lulusan SMK Marhas juga dibekali pendampingan akademik untuk melanjutkan ke perguruan tinggi negeri dan politeknik vokasi melalui jalur SNBP, SNBT, maupun mandiri.',
        category: 'Akademik',
        sortOrder: 5,
      },
    ],
  });

  // 15. Initial Contact Inquiries
  const existingInquiries = await prisma.contactInquiry.count();
  if (existingInquiries === 0) {
    await prisma.contactInquiry.createMany({
      data: [
        {
          firstName: 'Hendra',
          lastName: 'Saputra',
          email: 'hendra.ortu@gmail.com',
          phone: '081320445566',
          subject: 'Pertanyaan Pendaftaran SPMB Jalur Prestasi',
          message:
            'Selamat pagi Admin SMK Marhas, anak saya kelas IX SMP di Katapang dan ingin mendaftar jurusan PPLG lewat jalur prestasi akademik. Kapan jadwal kunjungan ke sekolah?',
          status: InquiryStatus.UNREAD,
        },
        {
          firstName: 'Rina',
          lastName: 'Wulandari',
          email: 'hrd@mitramanufaktur-bdg.co.id',
          phone: '081122334455',
          subject: 'Penawaran Kerja Sama Rekrutmen BKK 2027',
          message:
            'Kami dari divisi HRD perusahaan manufaktur presisi di kawasan industri Bandung Selatan bermaksud menjajaki kerja sama PKL dan rekrutmen lulusan Teknik Mesin SMK Marhas.',
          status: InquiryStatus.UNREAD,
        },
        {
          firstName: 'Fikri',
          lastName: 'Ramadhan',
          email: 'fikri.smp2@gmail.com',
          subject: 'Spesifikasi Laptop untuk Jurusan PPLG',
          message:
            'Kak mau tanya, kalau masuk jurusan PPLG apakah di kelas X wajib langsung punya laptop sendiri atau sudah disediakan komputer di lab sekolah?',
          status: InquiryStatus.REPLIED,
          internalNotes:
            'Sudah dibalas via email: Lab PPLG menyediakan 36 PC workstation penuh untuk seluruh sesi praktik.',
        },
      ],
    });
  }

  // 16. Backfill BKK Tracking Codes + 7-Day Real Analytics Baseline
  const appsWithoutCode = await prisma.bkkApplication.findMany({
    where: { trackingCode: null },
    orderBy: { createdAt: 'asc' },
  });
  for (let i = 0; i < appsWithoutCode.length; i++) {
    const code = `MRH-BKK-${String(270101 + i)}`;
    await prisma.bkkApplication
      .update({
        where: { id: appsWithoutCode[i].id },
        data: { trackingCode: code },
      })
      .catch(() => undefined);
  }

  const baseViews = [184, 219, 256, 208, 294, 338, 372];
  const baseNews = [62, 74, 91, 68, 105, 118, 134];
  const baseBkk = [41, 48, 57, 52, 69, 83, 96];
  const baseSpmb = [28, 35, 44, 39, 53, 61, 74];

  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
    const dateStr = dt.toISOString().slice(0, 10);
    const idx = 6 - offset;
    const pairs: Array<[string, number]> = [
      ['page_views', baseViews[idx]],
      ['news_reads', baseNews[idx]],
      ['bkk_views', baseBkk[idx]],
      ['spmb_clicks', baseSpmb[idx]],
    ];
    for (const [metricKey, count] of pairs) {
      await prisma.analyticsEventDaily.upsert({
        where: { eventDate_metricKey: { eventDate: dateStr, metricKey } },
        update: {},
        create: { eventDate: dateStr, metricKey, count },
      });
    }
  }

  // 17. BKK Posters (4-10 Showcase Grid at Top of /bursa-kerja)
  const existingPosterCount = await prisma.bkkPoster.count();
  if (existingPosterCount === 0) {
    await prisma.bkkPoster.createMany({
      data: [
        {
          title: 'Staff Administrasi',
          companyName: 'Ingoude Company',
          category: BkkPosterCategory.LOWONGAN,
          imageUrl: '/images/bkk-posters/ingoude-staff-administrasi.webp',
          caption:
            'Terbuka untuk lulusan SMA/SMK, teliti, disiplin, dan komunikatif. Pengiriman CV dilakukan melalui kanal resmi pada poster.',
          linkUrl: '#lowongan',
          isActive: true,
          sortOrder: 1,
        },
        {
          title: 'Rekrutmen Multi Bidang',
          companyName: 'Borcelle',
          category: BkkPosterCategory.LOWONGAN,
          imageUrl: '/images/bkk-posters/borcelle-lowongan-dibuka.webp',
          caption:
            'Posisi tersedia untuk bidang Pemasaran, Produksi & Barang, Akuntansi, dan Teknologi Digital.',
          linkUrl: '#lowongan',
          isActive: true,
          sortOrder: 2,
        },
        {
          title: 'Magang Kreatif & Digital (Jan - Mar 2027)',
          companyName: 'Warner & Spencer',
          category: BkkPosterCategory.MAGANG,
          imageUrl: '/images/bkk-posters/warner-spencer-magang.webp',
          caption:
            'Posisi Graphic Designer, Web Designer, Marketing, dan Video Editor lengkap dengan mentoring serta sertifikat magang.',
          linkUrl: '#lowongan',
          isActive: true,
          sortOrder: 3,
        },
        {
          title: 'Staff Administrasi Kantor',
          companyName: 'Mitra Administrasi Industri',
          category: BkkPosterCategory.LOWONGAN,
          imageUrl: '/images/bkk-posters/orange-staff-administrasi.webp',
          caption:
            'Pengelolaan arsip dokumen kantor, laporan berkala, dan input sistem. Batas pengiriman lamaran 25 Oktober 2027.',
          linkUrl: '#lowongan',
          isActive: true,
          sortOrder: 4,
        },
      ],
    });
  }

  // 18. Reusable Media Embeds (8 Instagram Reels @marhasupdate across pages)
  const seedReels = [
    {
      title: 'Info Resmi SPMB SMK MARHAS Margahayu TA 2026/2027 - Diskon Hingga 25%',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DRQvbGEky3n/',
      caption:
        'SPMB SMK MARHAS Margahayu Tahun Ajaran 2026/2027 hadir dengan program keahlian Teknik Mesin Plus Otomotif dan PPLG. Potongan biaya Gelombang 1 (25%), Gelombang 2 (15%), dan Gelombang 3 (10%).',
      targetPages: ['home', 'pengumuman', 'berita', 'jurusan-pplg', 'jurusan-teknik-mesin'],
      sortOrder: 1,
    },
    {
      title: 'Pengenalan Produk Karya Jurusan Teknik Mesin Plus Otomotif & PPLG',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DVu0HBokWBo/',
      caption:
        'Kenali langsung hasil karya dan produk unggulan siswa jurusan Teknik Mesin Plus Otomotif serta PPLG SMK Marhas Margahayu.',
      targetPages: ['home', 'jurusan-pplg', 'jurusan-teknik-mesin', 'galeri'],
      sortOrder: 2,
    },
    {
      title: 'Karya Siswa SMK MARHAS di OPSI Tingkat Nasional UMJ 2026 - Sistem AI ARISA',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/Dd-2rbkzLSc/',
      caption:
        'Siswa SMK Marhas mempresentasikan ARISA, sistem pemantauan penyakit tanaman padi berbasis AI pada OPSI Tingkat Nasional di UMJ (24-30 September 2026) bidang FTR.',
      targetPages: ['prestasi', 'jurusan-pplg', 'berita'],
      sortOrder: 3,
    },
    {
      title: 'Kunjungan Industri PPLG ke BBPVP Bekasi & Teknik Mesin ke PT Chemco',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/De8ngzgTLsN/',
      caption:
        'Kegiatan Kunjungan Industri SMK Marhas: jurusan PPLG mengunjungi BBPVP Bekasi dan jurusan Teknik Mesin Plus Otomotif mengunjungi PT Chemco.',
      targetPages: ['bursa-kerja', 'berita', 'jurusan-pplg', 'jurusan-teknik-mesin', 'galeri'],
      sortOrder: 4,
    },
    {
      title: 'Academy & Ujian Sertifikasi Axioo Class Program #2 Angkatan 1 2026',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DXJOQ8wDlCp/',
      caption:
        'Rangkaian Academy dan ujian sertifikasi industri Axioo Class Program #2 Angkatan 1 (Q1-Q2 2026) untuk mencetak lulusan PPLG tersertifikasi industri.',
      targetPages: ['jurusan-pplg', 'berita', 'galeri'],
      sortOrder: 5,
    },
    {
      title: 'Uji Coba Pengelasan Seru Siswa SMPN 2 Margahayu di Bengkel SMK MARHAS',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DWxz0Rsj8FX/',
      caption:
        'Siswa SMPN 2 Margahayu merasakan langsung praktik pengelasan K3 di bengkel Teknik Mesin Plus Otomotif SMK Marhas Margahayu.',
      targetPages: ['jurusan-teknik-mesin', 'fasilitas', 'berita', 'galeri'],
      sortOrder: 6,
    },
    {
      title: 'Kemeriahan LASTRAMA VOL 2 - Lomba Literasi, Novelis & Fashion Show Recycle',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DfOJlJJTw_c/',
      caption:
        'Gelaran LASTRAMA VOL 2 SMK Marhas: Day 1 lomba puisi, pidato, dongeng, dan stand-up comedy; Day 2 diskusi bersama novelis Kak Rachmawati dan fashion show bahan daur ulang.',
      targetPages: ['ekstrakurikuler', 'berita', 'galeri'],
      sortOrder: 7,
    },
    {
      title: 'Peringatan Selamat Hari Guru Nasional 2026 SMK MARHAS Margahayu',
      platform: EmbedPlatform.INSTAGRAM,
      sourceUrl: 'https://www.instagram.com/reel/DgIDILtzPqa/',
      caption:
        'Momen kebersamaan dan apresiasi siswa kepada bapak dan ibu guru SMK Marhas Margahayu dalam memperingati Hari Guru Nasional 2026.',
      targetPages: ['guru-staf', 'berita', 'galeri'],
      sortOrder: 8,
    },
  ];

  for (const reel of seedReels) {
    await prisma.mediaEmbed.upsert({
      where: { sourceUrl: reel.sourceUrl },
      update: {
        title: reel.title,
        caption: reel.caption,
        targetPages: reel.targetPages,
        sortOrder: reel.sortOrder,
      },
      create: {
        ...reel,
        isActive: true,
      },
    });
  }

  // 19. Initial Audit Log
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.create({
      data: {
        userId: superAdmin.id,
        actorEmail: superAdmin.email,
        action: 'SYSTEM_SEED',
        entity: 'database',
        summary:
          'Inisialisasi skema database MySQL 8.0 dan data awal resmi SMK Marhas Margahayu berhasil dijalankan.',
      },
    });
  }

  console.log('✅ Seeding database SMK Marhas Margahayu selesai 100% tanpa error!');
}

main()
  .catch((err) => {
    console.error('❌ Gagal melakukan seeding:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
