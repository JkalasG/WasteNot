/** `npm run demo:reset`: puts the demo back as it was, with fresh windows. */
import { resetDemo } from "../src/lib/demo-data";
import { getDb } from "../src/lib/db";
import { getRedis } from "../src/lib/redis";

resetDemo()
  .then(() => console.log("[demo] ready."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getDb().$disconnect();
    await getRedis().quit();
  });
