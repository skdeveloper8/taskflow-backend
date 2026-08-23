import { AppDataSource } from "../config/database";
import { runSeed } from "../database/seeds/initial-seed";

async function seed() {
  try {
    console.log("🚀 Connecting to database for seeding...");
    await AppDataSource.initialize();
    await runSeed(AppDataSource);
    console.log("🎉 Seeding finished cleanly.");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

seed();
