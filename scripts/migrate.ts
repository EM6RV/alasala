import "./env";
import { db } from "../lib/db";
import { COLUMNS, SCHEMA } from "../lib/schema";

async function main() {
  await db().batch(SCHEMA, "write");
  for (const [table, column, type] of COLUMNS) {
    const cols = await db().execute(`PRAGMA table_info(${table})`);
    if (!cols.rows.some((r) => r.name === column)) await db().execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
  console.log("تم إنشاء الجداول");
}
main().catch((e) => { console.error(e); process.exit(1); });
