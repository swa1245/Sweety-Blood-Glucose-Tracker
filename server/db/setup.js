const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function setup() {
  const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sweety';

  // create db if it doesnt exist
  const admin = new Client({
    connectionString: dbUrl.replace('/sweety', '/postgres'),
  });

  try {
    await admin.connect();
    const res = await admin.query("select 1 from pg_database where datname = 'sweety'");
    if (res.rowCount === 0) {
      await admin.query('create database sweety');
      console.log('created sweety db');
    } else {
      console.log('sweety db already there');
    }
    await admin.end();
  } catch (err) {
    console.log('db create failed:', err.message);
    console.log('check if postgres is running and .env is correct');
    process.exit(1);
  }

  const client = new Client({ connectionString: dbUrl });
  try {
    await client.connect();
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(sql);
    console.log('tables ready');
    await client.end();
  } catch (err) {
    console.log('schema failed:', err.message);
    process.exit(1);
  }
}

setup();
