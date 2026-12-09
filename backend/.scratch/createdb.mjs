import pg from 'pg';
const c = new pg.Client({ host: 'localhost', port: 5432, user: 'postgres', password: process.env.PGPW, database: 'postgres' });
await c.connect();
await c.query('CREATE DATABASE lovemap');
console.log('created database lovemap');
await c.end();
