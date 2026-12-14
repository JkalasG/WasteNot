/**
 * Demo accounts and, on an empty database, something on sale.
 * Re-running keeps what exists (and whatever was edited in it).
 */
import { isDemoMode } from "../src/lib/demo";
import { loadDemoLots, saveDemoAccounts } from "../src/lib/demo-data";
import { getDb } from "../src/lib/db";
import { getRedis } from "../src/lib/redis";

async function main() {
  if (!isDemoMode()) {
    console.log("[seed] DEMO_MODE is off: nothing to do.");
    return;
  }

  console.log(`[seed] ${await saveDemoAccounts({ restore: false })} demo businesses ready.`);
  if ((await getDb().flashLot.count()) === 0) {
    await loadDemoLots();
    console.log("[seed] demo lots on sale.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getDb().$disconnect();
    if (isDemoMode()) await getRedis().quit();
  });
