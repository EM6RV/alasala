import "./env";
import { db } from "../lib/db";
import { SCHEMA } from "../lib/schema";

async function main() {
  await db().batch(SCHEMA, "write");
  console.log("تم إنشاء الجداول");
}
main().catch((e) => { console.error(e); process.exit(1); });
