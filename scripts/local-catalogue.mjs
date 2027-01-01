/**
 * The whole live catalogue in a database of its own, for measuring search and
 * the games list at their real size. The app's local data isn't touched.
 *
 *   node scripts/local-catalogue.mjs            download once, then load
 *   node scripts/local-catalogue.mjs --fresh    download again
 *
 * Reads live's games table and nothing about people. Descriptions and
 * pictures come as lengths and are filled in with that much padding, so the
 * table takes the room it does live. Needs the local stack running and the
 * Supabase CLI linked. Then:
 *   docker exec -it <db container> psql -U postgres catalogue
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const folder =
  process.env.CATALOGUE_DIR ??
  join(root, "node_modules/.cache/playrates-catalogue");
const DATABASE = "catalogue";
// Small enough that each read of live is quick.
const PAGE = 8000;

const COLUMNS = `id slug title cover_url release_date has_sexual_content
  is_trending synced_at created_at updated_at log_count avg_rating rating_count
  developers publishers website esrb_rating box_art_url igdb_id critic_score
  igdb_rating_count similar_igdb_ids series_id series_name trending_rank
  banner_url alt_names genre_slugs platform_slugs system_slugs
  time_to_beat_hastily time_to_beat_normally time_to_beat_completely
  time_to_beat_count time_to_beat_sort time_to_beat_main_sort
  pegi_rating release_precision`
  .trim()
  .split(/\s+/);

const run = (command, args, input) => {
  const { status, stdout, stderr } = spawnSync(command, args, {
    cwd: root,
    input,
    encoding: "utf8",
    maxBuffer: 1 << 30,
  });
  if (status !== 0) throw new Error(stderr || stdout || `${command} failed`);
  return stdout;
};

const live = (sql) => {
  const file = join(folder, "query.sql");
  writeFileSync(file, sql);
  const args = `--no-install supabase db query --remote --read-only --output-format json -f ${file}`;
  return JSON.parse(run("npx", args.split(" "))).rows;
};

if (process.argv.includes("--fresh")) rmSync(folder, { recursive: true });
mkdirSync(folder, { recursive: true });
if (!existsSync(join(folder, "done"))) {
  let after = 0;
  for (let page = 0; ; page++) {
    const file = join(folder, `games-${String(page).padStart(3, "0")}.json`);
    const rows = existsSync(file)
      ? JSON.parse(readFileSync(file, "utf8"))
      : live(
          `select json_build_array(length(description), pg_column_size(backdrops), ${COLUMNS.join(", ")}) as r
           from public.games where id > ${after} order by id limit ${PAGE}`,
        ).map(({ r }) => r);
    if (rows.length === 0) break;
    writeFileSync(file, JSON.stringify(rows));
    after = rows.at(-1)[2];
    console.log(`  ${file}: ${rows.length} games`);
  }
  writeFileSync(join(folder, "done"), "");
}

const container =
  process.env.DB_CONTAINER ??
  run("docker", ["ps", "--format", "{{.Names}}"])
    .split("\n")
    .find((name) => name.startsWith("supabase_db_"));
if (!container) throw new Error("The local Supabase stack isn't running.");
const psql = (database, sql, strict = true) =>
  run(
    "docker",
    ["exec", "-i", container, "psql", "-qU", "postgres", "-d", database]
      .concat(["-v", `ON_ERROR_STOP=${strict ? 1 : 0}`]),
    sql,
  );

console.log(`Loading into "${DATABASE}" in ${container}`);
psql("postgres", `drop database if exists ${DATABASE} with (force);`);
psql("postgres", `create database ${DATABASE};`);
psql(
  DATABASE,
  `create schema extensions;
   grant usage on schema extensions to service_role;
   create extension citext schema extensions;
   create extension pg_trgm schema extensions;
   create extension unaccent schema extensions;
   alter database ${DATABASE} set search_path = "$user", public, extensions;
   -- Live's settings, so plans come out the same.
   alter database ${DATABASE} set jit = off;
   alter database ${DATABASE} set work_mem = '2MB';
   alter database ${DATABASE} set random_page_cost = 1.1;
   alter database ${DATABASE} set effective_cache_size = '384MB';
   alter database ${DATABASE} set effective_io_concurrency = 200;
   alter database ${DATABASE} set max_parallel_workers_per_gather = 1;`,
);
const schema = ["exec", container, "pg_dump", "-U", "postgres", "-s", "-n"];
// Not strict: what refers to accounts can't be made here, nor is it wanted.
psql(DATABASE, run("docker", [...schema, "public", "postgres"]), false);
const lookups = ["genres", "platforms", "platform_systems"].flatMap((t) => [
  "-t",
  `public.${t}`,
]);
psql(
  DATABASE,
  run("docker", [
    ...["exec", container, "pg_dump", "-U", "postgres", "-a"],
    ...lookups,
    "postgres",
  ]),
);

psql(
  DATABASE,
  `create unlogged table load (r jsonb);
   -- As loosely packed as years of updates have left it live.
   alter table games set (fillfactor = 73);
   alter table games disable trigger games_events;`,
);
for (let page = 0; ; page++) {
  const file = join(folder, `games-${String(page).padStart(3, "0")}.json`);
  if (!existsSync(file)) break;
  const lines = JSON.parse(readFileSync(file, "utf8")).map((row) =>
    JSON.stringify({
      description_length: row[0],
      backdrops_size: row[1],
      ...Object.fromEntries(COLUMNS.map((name, i) => [name, row[i + 2]])),
    }),
  );
  psql(
    DATABASE,
    `copy load from stdin (format csv, quote e'\\x01', delimiter e'\\x02');
${lines.join("\n")}
\\.
`,
  );
  psql(
    DATABASE,
    `insert into games (description, backdrops, ${COLUMNS.join(", ")})
     overriding system value
     select rpad('', (l.r ->> 'description_length')::int, md5(l.r ->> 'id')),
            case when l.r ->> 'backdrops_size' is not null then
                jsonb_build_array(rpad('', greatest(
                    (l.r ->> 'backdrops_size')::int - 12, 0), md5(l.r ->> 'slug')))
            end,
            ${COLUMNS.map((name) => `g.${name}`).join(", ")}
     from load l, jsonb_populate_record(null::games, l.r) g
     order by g.id;
     truncate load;`,
  );
}
psql(
  DATABASE,
  `drop table load;
   alter table games enable trigger games_events;
   set session_replication_role = replica;
   insert into genres (slug, name)
     select distinct s, s from games, unnest(genre_slugs) s on conflict do nothing;
   insert into game_genres select id, s from games, unnest(genre_slugs) s order by id;
   insert into game_platforms select id, s from games, unnest(platform_slugs) s order by id;
   insert into game_systems select id, s from games, unnest(system_slugs) s order by id;
   reset session_replication_role;
   reindex table games;`,
);
psql(
  DATABASE,
  "select refresh_catalogue_totals(k) from unnest(array['all', 'genre', 'platform', 'system']) k;",
);
psql(DATABASE, "vacuum analyze;");
console.log(psql(DATABASE, "select count(*) as games from games;"));
