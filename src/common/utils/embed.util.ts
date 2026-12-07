import { BadRequestException } from '@nestjs/common';
import { EmbedPlatform } from '@prisma/client';

export const ALLOWED_EMBED_PAGES = [
  'home',
  'berita',
  'pengumuman',
  'prestasi',
  'jurusan-pplg',
  'jurusan-teknik-mesin',
  'bursa-kerja',
  'ekstrakurikuler',
  'fasilitas',
  'galeri',
  'guru-staf',
] as const;

export type EmbedTargetPage = (typeof ALLOWED_EMBED_PAGES)[number];

/**
 * Extracts and normalizes a clean canonical URL from either a direct URL or a
 * pasted HTML embed snippet (such as Instagram's <blockquote data-instgrm-permalink="...">).
 * Blocks non-HTTP(S) schemes (e.g., javascript:) and preserves uploaded /uploads/... video paths.
 */
export function normalizeEmbedSource(rawInput: string): {
  sourceUrl: string;
  platform: EmbedPlatform;
} {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    throw new BadRequestException('Tautan atau kode embed tidak boleh kosong.');
  }

  // Extract permalink from pasted Instagram/TikTok/YouTube HTML embed snippets
  let candidate = trimmed;
  const igPermalink = trimmed.match(
    /data-instgrm-permalink=["']([^"']+)["']/i,
  );
  if (igPermalink?.[1]) {
    candidate = igPermalink[1];
  } else {
    const iframeSrc = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframeSrc?.[1]) {
      candidate = iframeSrc[1];
    } else {
      const hrefMatch = trimmed.match(/href=["'](https?:\/\/[^"']+)["']/i);
      if (hrefMatch?.[1] && trimmed.includes('<')) {
        candidate = hrefMatch[1];
      }
    }
  }

  candidate = candidate.replace(/&amp;/g, '&').trim();

  // Allow relative local uploaded video paths (/uploads/...)
  if (candidate.startsWith('/uploads/')) {
    return {
      sourceUrl: candidate.slice(0, 500),
      platform: EmbedPlatform.VIDEO_UPLOAD,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new BadRequestException(
      'Format tautan embed tidak valid. Gunakan URL Instagram, YouTube, TikTok, atau kode blockquote Instagram.',
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException(
      'Hanya tautan HTTP/HTTPS atau video unggahan lokal yang diizinkan.',
    );
  }

  const host = parsed.hostname.toLowerCase();

  // Instagram Reel / Post / TV
  if (host.includes('instagram.com')) {
    const match = parsed.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
    if (!match) {
      throw new BadRequestException(
        'Tautan Instagram harus mengarah ke postingan atau Reel (/reel/... atau /p/...).',
      );
    }
    const kind = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
    return {
      sourceUrl: `https://www.instagram.com/${kind}/${match[2]}/`,
      platform: EmbedPlatform.INSTAGRAM,
    };
  }

  // YouTube
  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = '';
    if (host.includes('youtu.be')) {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      throw new BadRequestException(
        'ID video YouTube tidak valid. Pastikan tautan mengarah ke video YouTube.',
      );
    }
    return {
      sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
      platform: EmbedPlatform.YOUTUBE,
    };
  }

  // TikTok
  if (host.includes('tiktok.com')) {
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return {
      sourceUrl: `https://www.tiktok.com${cleanPath}`,
      platform: EmbedPlatform.TIKTOK,
    };
  }

  // Direct MP4 / WebM URL (e.g., backend /uploads/... full URL)
  if (/\/uploads\/.+\.(mp4|webm)$/i.test(parsed.pathname)) {
    return {
      sourceUrl: parsed.pathname.slice(0, 500),
      platform: EmbedPlatform.VIDEO_UPLOAD,
    };
  }

  throw new BadRequestException(
    'Platform embed belum didukung. Gunakan tautan Instagram, YouTube, TikTok, atau video MP4/WebM unggahan sekolah.',
  );
}

export function sanitizeTargetPages(pages?: string[]): EmbedTargetPage[] {
  if (!Array.isArray(pages) || pages.length === 0) {
    return ['berita', 'galeri'];
  }
  const allowedSet = new Set<string>(ALLOWED_EMBED_PAGES);
  const cleaned = Array.from(
    new Set(
      pages
        .map((p) => String(p).trim().toLowerCase())
        .filter((p) => allowedSet.has(p)),
    ),
  ) as EmbedTargetPage[];
  return cleaned.length > 0 ? cleaned : ['berita'];
}
