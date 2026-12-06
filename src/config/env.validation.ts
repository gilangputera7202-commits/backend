export interface ValidatedEnv {
  NODE_ENV: string;
  PORT: number;
  API_PREFIX: string;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_DAYS: number;
  CORS_ORIGINS: string;
  UPLOAD_DIR: string;
  MAX_IMAGE_SIZE_MB: number;
  MAX_DOC_SIZE_MB: number;
  PUBLIC_BACKEND_URL: string;
}

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const getString = (key: string, fallback?: string): string => {
    const raw = config[key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
    if (fallback !== undefined) {
      return fallback;
    }
    throw new Error(
      `[ENV SECURITY ERROR] Environment variable wajib "${key}" belum diatur di file .env!`,
    );
  };

  const getNumber = (key: string, fallback: number): number => {
    const raw = config[key];
    if (raw === undefined || raw === '') return fallback;
    const parsed = Number(raw);
    if (Number.isNaN(parsed) || parsed <= 0) {
      throw new Error(
        `[ENV SECURITY ERROR] Environment variable "${key}" harus berupa angka positif!`,
      );
    }
    return parsed;
  };

  const databaseUrl = getString('DATABASE_URL');
  if (!databaseUrl.startsWith('mysql://')) {
    throw new Error(
      '[ENV SECURITY ERROR] DATABASE_URL harus menggunakan skema koneksi MySQL (mysql://...).',
    );
  }

  const accessSecret = getString('JWT_ACCESS_SECRET');
  const refreshSecret = getString('JWT_REFRESH_SECRET');

  if (accessSecret.length < 32 || refreshSecret.length < 32) {
    throw new Error(
      '[ENV SECURITY ERROR] JWT_ACCESS_SECRET dan JWT_REFRESH_SECRET wajib minimal 32 karakter acak!',
    );
  }

  if (accessSecret === refreshSecret) {
    throw new Error(
      '[ENV SECURITY ERROR] JWT_ACCESS_SECRET dan JWT_REFRESH_SECRET tidak boleh identik!',
    );
  }

  return {
    NODE_ENV: getString('NODE_ENV', 'development'),
    PORT: getNumber('PORT', 4000),
    API_PREFIX: getString('API_PREFIX', 'api/v1'),
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: accessSecret,
    JWT_REFRESH_SECRET: refreshSecret,
    JWT_ACCESS_EXPIRES_IN: getString('JWT_ACCESS_EXPIRES_IN', '20m'),
    JWT_REFRESH_EXPIRES_DAYS: getNumber('JWT_REFRESH_EXPIRES_DAYS', 7),
    CORS_ORIGINS: getString(
      'CORS_ORIGINS',
      'http://localhost:3000,http://127.0.0.1:3000',
    ),
    UPLOAD_DIR: getString('UPLOAD_DIR', './storage/uploads'),
    MAX_IMAGE_SIZE_MB: getNumber('MAX_IMAGE_SIZE_MB', 5),
    MAX_DOC_SIZE_MB: getNumber('MAX_DOC_SIZE_MB', 10),
    PUBLIC_BACKEND_URL: getString(
      'PUBLIC_BACKEND_URL',
      'http://localhost:4000',
    ),
  };
}
