const express = require('express');
const pool = require('../db');
const protect = require('../middleware/auth');

const router = express.Router();

const slots = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

// basic checks for a reading
function checkReading(body) {
  const date = body.reading_date || body.date;
  const time_slot = body.time_slot;
  const value = body.value;

  if (value === undefined || value === null || value === '') {
    return 'Please enter a glucose value.';
  }

  const num = Number(value);
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  if (!date) {
    return 'Please select a date.';
  }

  if (date > todayStr()) {
    return 'Date cannot be in the future.';
  }

  if (!time_slot || slots.indexOf(time_slot) === -1) {
    return 'Please select a valid time slot.';
  }

  return null;
}

// all reading routes need login
router.use(protect);

// get all readings for logged in user
router.get('/', async (req, res) => {
  try {
    let sql = 'select * from readings where user_id = $1';
    const params = [req.user.id];

    if (req.query.date) {
      sql += ' and reading_date = $2';
      params.push(req.query.date);
    }

    sql += ' order by reading_date desc, id desc';

    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.log('get readings error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// get one reading
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'select * from readings where id = $1 and user_id = $2',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.log('get reading error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// add reading
router.post('/', async (req, res) => {
  const errMsg = checkReading(req.body);
  if (errMsg) {
    return res.status(400).json({ error: errMsg });
  }

  const reading_date = req.body.reading_date || req.body.date;
  const time_slot = req.body.time_slot;
  const value = Number(req.body.value);

  try {
    // max 4 per day
    const countRes = await pool.query(
      'select count(*) from readings where user_id = $1 and reading_date = $2',
      [req.user.id, reading_date]
    );

    if (Number(countRes.rows[0].count) >= 4) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    // only one per slot per day
    const dup = await pool.query(
      'select id from readings where user_id = $1 and reading_date = $2 and time_slot = $3',
      [req.user.id, reading_date, time_slot]
    );

    if (dup.rows.length > 0) {
      return res.status(400).json({
        error: 'You already have an ' + time_slot + ' reading for this date.',
      });
    }

    const result = await pool.query(
      'insert into readings (user_id, reading_date, time_slot, value) values ($1, $2, $3, $4) returning *',
      [req.user.id, reading_date, time_slot, value]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.log('add reading error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// update reading
router.put('/:id', async (req, res) => {
  try {
    const existing = await pool.query(
      'select * from readings where id = $1 and user_id = $2',
      [req.params.id, req.user.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found' });
    }

    const old = existing.rows[0];

    // keep old values if not sent
    const reading_date = req.body.reading_date || req.body.date || old.reading_date;
    // pg date sometimes comes as object so convert
    const dateStr =
      typeof reading_date === 'string'
        ? reading_date.slice(0, 10)
        : reading_date.toISOString().slice(0, 10);

    const time_slot = req.body.time_slot || old.time_slot;
    const value = req.body.value !== undefined ? req.body.value : old.value;

    const errMsg = checkReading({
      reading_date: dateStr,
      time_slot,
      value,
    });
    if (errMsg) {
      return res.status(400).json({ error: errMsg });
    }

    // if date or slot changed, check duplicate
    const oldDate =
      typeof old.reading_date === 'string'
        ? old.reading_date.slice(0, 10)
        : old.reading_date.toISOString().slice(0, 10);

    if (dateStr !== oldDate || time_slot !== old.time_slot) {
      const dup = await pool.query(
        'select id from readings where user_id = $1 and reading_date = $2 and time_slot = $3 and id != $4',
        [req.user.id, dateStr, time_slot, req.params.id]
      );
      if (dup.rows.length > 0) {
        return res.status(400).json({
          error: 'You already have an ' + time_slot + ' reading for this date.',
        });
      }

      if (dateStr !== oldDate) {
        const countRes = await pool.query(
          'select count(*) from readings where user_id = $1 and reading_date = $2 and id != $3',
          [req.user.id, dateStr, req.params.id]
        );
        if (Number(countRes.rows[0].count) >= 4) {
          return res.status(400).json({ error: 'You can add only 4 readings per day.' });
        }
      }
    }

    const result = await pool.query(
      'update readings set reading_date = $1, time_slot = $2, value = $3, updated_at = CURRENT_TIMESTAMP where id = $4 and user_id = $5 returning *',
      [dateStr, time_slot, Number(value), req.params.id, req.user.id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.log('update reading error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// delete reading
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'delete from readings where id = $1 and user_id = $2 returning id',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found' });
    }

    res.json({ message: 'Reading deleted' });
  } catch (err) {
    console.log('delete reading error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
