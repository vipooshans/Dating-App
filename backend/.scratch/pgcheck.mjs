import pg from 'pg';
const c = new pg.Client({ host: 'localhost', port: 5432, user: 'postgres', password: process.env.PGPW, database: 'postgres' });
await c.connect();
console.log((await c.query('select version()')).rows[0].version);
console.log('postgis available:', (await c.query("select name, default_version from pg_available_extensions where name in ('postgis','citext','pgcrypto')")).rows);
console.log('lovemap db exists:', (await c.query("select 1 from pg_database where datname='lovemap'")).rowCount === 1);
await c.end();
