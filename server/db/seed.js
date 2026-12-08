const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const pool = require('../src/db');

async function seed() {
  const email = 'demo@sweety.app';
  const password = 'Demo1234!';
  const name = 'Demo Patient';

  try {
    // remove old demo user if exists
    await pool.query('delete from users where email = $1', [email]);

    const hash = await bcrypt.hash(password, 10);
    const userRes = await pool.query(
      'insert into users (name, email, password_hash) values ($1, $2, $3) returning id',
      [name, email, hash]
    );
    const userId = userRes.rows[0].id;

    const slots = [
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
      'After dinner',
    ];

    // some sample readings for last few days
    const samples = [
      { daysAgo: 0, values: [95, 140, 160, 125] },
      { daysAgo: 1, values: [100, 155, null, 130] },
      { daysAgo: 2, values: [92, 138, 150, 120] },
      { daysAgo: 5, values: [110, 148, 165, null] },
      { daysAgo: 10, values: [88, 132, 145, 118] },
      { daysAgo: 20, values: [105, 160, 170, 140] },
      { daysAgo: 35, values: [98, 142, 158, 128] },
    ];

    let count = 0;
    for (const s of samples) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - s.daysAgo);
      const dateStr = d.toISOString().slice(0, 10);

      for (let i = 0; i < slots.length; i++) {
        if (s.values[i] == null) continue;
        await pool.query(
          'insert into readings (user_id, reading_date, time_slot, value) values ($1, $2, $3, $4)',
          [userId, dateStr, slots[i], s.values[i]]
        );
        count++;
      }
    }

    console.log('seed done');
    console.log('login with:', email, '/', password);
    console.log('readings added:', count);
  } catch (err) {
    console.log('seed failed:', err.message || err);
  } finally {
    await pool.end();
  }
}

seed();

