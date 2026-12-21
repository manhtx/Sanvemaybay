/* Nightly logical backup of every public table, through the Supabase Management API.
 * Needs SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF (GitHub secrets). Writes gzipped JSON per table.
 * Restore is a separate, deliberate step; this file never writes to the database. */
import { createWriteStream, mkdirSync, writeFileSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;
if (!token || !ref) throw new Error("SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF are required");
const out = process.env.BACKUP_DIR || "backup";
const CHUNK = 2000;

async function sql(query) {
  // The Management API returns transient 502/503/504 on large pages; retry with backoff.
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    if (response.ok) return response.json();
    const transient = [502, 503, 504, 429].includes(response.status);
    if (!transient || attempt >= 5) throw new Error(`query failed: HTTP ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
}

const tables = (await sql(
  "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name",
)).map((row) => row.table_name);

mkdirSync(out, { recursive: true });
const manifest = { exported_at: new Date().toISOString(), project: ref, tables: {} };

for (const table of tables) {
  const file = `${out}/${table}.json.gz`;
  let offset = 0;
  let total = 0;
  const gzip = createGzip();
  const sink = createWriteStream(file);
  const done = pipeline(gzip, sink);
  gzip.write("[");
  for (;;) {
    const rows = await sql(
      `select to_jsonb(t) as row from (select * from public."${table}" order by 1 limit ${CHUNK} offset ${offset}) t`,
    );
    if (rows.length === 0) break;
    gzip.write((total ? "," : "") + rows.map((item) => JSON.stringify(item.row)).join(","));
    total += rows.length;
    offset += CHUNK;
    if (rows.length < CHUNK) break;
  }
  gzip.end("]");
  await done;
  manifest.tables[table] = total;
  console.log(`${table}: ${total} rows`);
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(`exported ${tables.length} tables`);
