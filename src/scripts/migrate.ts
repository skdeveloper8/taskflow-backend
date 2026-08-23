import { AppDataSource } from "../config/database";

async function migrate() {
  try {
    console.log("🚀 Connecting to database...");
    await AppDataSource.initialize();
    console.log("📦 Running pending migrations...");
    const migrations = await AppDataSource.runMigrations();
    if (migrations.length === 0) {
      console.log("✨ No pending migrations to run.");
    } else {
      console.log(
        `✅ Successfully executed ${migrations.length} migration(s):`,
      );
      migrations.forEach((m) => console.log(`   - ${m.name}`));
    }
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

migrate();
