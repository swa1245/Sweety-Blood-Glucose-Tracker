const express = require('express');
const pool = require('../db');
const protect = require('../middleware/auth');

const router = express.Router();

router.use(protect);

function toDateOnly(d) {
  if (typeof d === 'string') return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatLabel(start, end) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function nice(str) {
    const parts = str.split('-');
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    return d + ' ' + months[m - 1] + ' ' + y;
  }

  if (start === end) return nice(start);
  return nice(start) + ' – ' + nice(end);
}

function calcStats(rows) {
  if (!rows.length) {
    return {
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  let highest = rows[0].value;
  let lowest = rows[0].value;
  let sum = 0;

  for (let i = 0; i < rows.length; i++) {
    const v = rows[i].value;
    if (v > highest) highest = v;
    if (v < lowest) lowest = v;
    sum += v;
  }

  return {
    count: rows.length,
    highest,
    lowest,
    average: Math.round((sum / rows.length) * 10) / 10,
  };
}

async function getInRange(userId, start, end) {
  const result = await pool.query(
    `select id, reading_date, time_slot, value
     from readings
     where user_id = $1 and reading_date >= $2 and reading_date <= $3
     order by reading_date asc,
       case time_slot
         when 'Morning (fasting)' then 1
         when 'After breakfast' then 2
         when 'After lunch' then 3
         when 'After dinner' then 4
         else 5
       end`,
    [userId, start, end]
  );
  return result.rows;
}

// GET /api/reports?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  const date = req.query.date;

  if (!date) {
    return res.status(400).json({ error: 'Please provide a date' });
  }

  // basic date check
  const parts = date.split('-');
  if (parts.length !== 3) {
    return res.status(400).json({ error: 'Date should be YYYY-MM-DD' });
  }

  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);

  try {
    // daily = selected date only
    const dailyRows = await getInRange(req.user.id, date, date);

    // month to date = 1st of month -> selected date
    const mtdStart = y + '-' + pad(m) + '-01';
    const mtdRows = await getInRange(req.user.id, mtdStart, date);

    // monthly = whole previous month
    let prevY = y;
    let prevM = m - 1;
    if (prevM === 0) {
      prevM = 12;
      prevY = y - 1;
    }
    const prevStart = prevY + '-' + pad(prevM) + '-01';
    // last day of prev month = day 0 of current month
    const lastDay = new Date(y, m - 1, 0).getDate();
    const prevEnd = prevY + '-' + pad(prevM) + '-' + pad(lastDay);
    const monthlyRows = await getInRange(req.user.id, prevStart, prevEnd);

    res.json({
      selectedDate: date,
      daily: {
        label: formatLabel(date, date),
        ...calcStats(dailyRows),
        readings: dailyRows,
      },
      monthToDate: {
        label: formatLabel(mtdStart, date),
        ...calcStats(mtdRows),
      },
      monthly: {
        label: formatLabel(prevStart, prevEnd),
        start: prevStart,
        end: prevEnd,
        ...calcStats(monthlyRows),
      },
    });
  } catch (err) {
    console.log('reports error', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
