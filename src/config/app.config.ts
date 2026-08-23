import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  PORT: number;
  NODE_ENV: string;
  SERVICE_NAME: string;

  // Database Configuration
  DEFAULT_DB_NAME: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  DB_SSL: boolean;

  // Redis Configuration
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;

  // JWT & Auth Configuration
  JWT_SECRET: string;
  ACCESS_DURATION_MIN: string;
  REFRESH_DURATION_DAYS: number;
  REFRESH_TOKEN_TTL_MS: number;
  BCRYPT_SALT_ROUNDS: number;
}

class AppConfigService {
  private configData!: AppConfig;

  private buildConfig(): AppConfig {
    const refreshDays = parseInt(process.env.REFRESH_DURATION_DAYS || '7', 10);

    return {
      PORT: parseInt(process.env.PORT || '4000', 10),
      NODE_ENV: process.env.NODE_ENV || 'development',
      SERVICE_NAME: process.env.SERVICE_NAME || 'TaskFlow-Backend',

      DEFAULT_DB_NAME: process.env.DB_NAME || 'taskflow',
      DB_HOST: process.env.DB_HOST || 'localhost',
      DB_PORT: parseInt(process.env.DB_PORT || '5432', 10),
      DB_USERNAME: process.env.DB_USERNAME || 'postgres',
      DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
      DB_NAME: process.env.DB_NAME || 'taskflow',
      DB_SSL: process.env.DB_SSL === 'true',

      REDIS_HOST: process.env.REDIS_HOST || 'localhost',
      REDIS_PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
      REDIS_PASSWORD: process.env.REDIS_PASSWORD || undefined,

      JWT_SECRET:
        process.env.JWT_SECRET || 'taskflow_jwt_super_secret_key_2026_change_in_production',
      ACCESS_DURATION_MIN: process.env.ACCESS_DURATION_MIN || '15m',
      REFRESH_DURATION_DAYS: refreshDays,
      REFRESH_TOKEN_TTL_MS: refreshDays * 24 * 60 * 60 * 1000,
      BCRYPT_SALT_ROUNDS: parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10),
    };
  }

  public getConfig = (): AppConfig => {
    if (!this.configData) {
      this.configData = this.buildConfig();
    }
    return this.configData;
  };
}

const configService = new AppConfigService();
export const getConfig = configService.getConfig;
export default getConfig;
