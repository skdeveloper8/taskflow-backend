import { createApp } from './app';
import { AppDataSource } from '../config/database';
import getConfig from '../config/app.config';

const config = getConfig();

async function main() {
  try {
    console.log('🚀 Initializing PostgreSQL TypeORM DataSource...');
    await AppDataSource.initialize();
    console.log('✅ PostgreSQL database connected successfully.');

    const app = createApp();

    app.listen(config.PORT, () => {
      console.log(`⚡ TaskFlow API server (${config.SERVICE_NAME}) is running on http://localhost:${config.PORT}`);
      console.log(`🔒 Multi-Tenant Auth endpoints available at http://localhost:${config.PORT}/auth`);
      console.log(`📖 Interactive Swagger UI documentation at http://localhost:${config.PORT}/docs`);
    });
  } catch (error) {
    console.error('❌ Failed to start TaskFlow API server:', error);
    process.exit(1);
  }
}

main();
