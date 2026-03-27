'use strict';

const path = require('path');

require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const bcrypt  = require('bcryptjs');

const { Pool } = require('pg');

const PORT = process.env.PORT || 3000;
const SALT_ROUNDS = 12;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5500';

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        user_id SERIAL PRIMARY KEY,
        explorer_name VARCHAR(50) NOT NULL,
        mobile VARCHAR(15) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        avatar VARCHAR(10) DEFAULT '🦁',
        gender VARCHAR(10) DEFAULT 'other',
        date_of_birth DATE,
        today_seconds INT DEFAULT 0,
        total_seconds INT DEFAULT 0,
        last_time_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("✅ PostgreSQL table ready");
  } catch (e) {
    console.error("❌ Table creation error:", e);
  }
})();

// DB functions
const DB = {
  async findByMobile(mobile) {
    const { rows } = await pool.query(
      "SELECT * FROM users WHERE mobile = $1",
      [mobile]
    );
    return rows[0] || null;
  },

  async insert({ explorerName, mobile, passwordHash, avatar, gender, dateOfBirth }) {
    const { rows } = await pool.query(
      `INSERT INTO users (explorer_name, mobile, password_hash, avatar, gender, date_of_birth)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING user_id`,
      [explorerName, mobile, passwordHash, avatar, gender, dateOfBirth]
    );
    return rows[0];
  },

  async updateProfile({ userId, explorerName, passwordHash }) {
    if (passwordHash) {
      await pool.query(
        `UPDATE users SET explorer_name=$1, password_hash=$2, updated_at=NOW() WHERE user_id=$3`,
        [explorerName, passwordHash, userId]
      );
    } else {
      await pool.query(
        `UPDATE users SET explorer_name=$1, updated_at=NOW() WHERE user_id=$2`,
        [explorerName, userId]
      );
    }
  },

  async updatePasswordByMobile({ mobile, passwordHash }) {
    await pool.query(
      `UPDATE users SET password_hash=$1, updated_at=NOW() WHERE mobile=$2`,
      [passwordHash, mobile]
    );
  },

  async updateTime({ userId, todaySeconds, totalSeconds }) {
    const today = new Date().toISOString().slice(0, 10);
    await pool.query(
      `UPDATE users SET today_seconds=$1, total_seconds=$2, last_time_date=$3, updated_at=NOW() WHERE user_id=$4`,
      [todaySeconds, totalSeconds, today, userId]
    );
  }
};

// Express setup
const app = express();

app.use(cors({ origin: '*', methods: ['POST', 'GET', 'OPTIONS'], allowedHeaders: ['Content-Type'] }));
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

/*app.use(cors({
  origin: FRONTEND_ORIGIN,
  credentials: true,
  methods: ['POST','OPTIONS'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json());*/

const ok  = (res,data)      => res.json({success:true,...data});
const err = (res,msg,s=400) => res.status(s).json({success:false,message:msg});

// REGISTER
app.post('/api/register', async (req,res) => {
  try {
    const { explorerName, mobile, password, avatar='🦁', gender='other', dateOfBirth } = req.body;

    if (!explorerName || explorerName.trim().length < 3)
      return err(res,'⚠️ Name must be at least 3 characters.');

    if (!/^[6-9]\d{9}$/.test(mobile))
      return err(res,'⚠️ Invalid mobile number.');

    if (!password || password.length < 6)
      return err(res,'⚠️ Password must be at least 6 characters.');

    if (await DB.findByMobile(mobile))
      return err(res,'📱 Mobile already registered.');

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await DB.insert({
      explorerName: explorerName.trim(),
      mobile,
      passwordHash,
      avatar,
      gender,
      dateOfBirth
    });

    return ok(res,{ userId: result.user_id, message:'🎉 Account created!' });

  } catch(e) {
    console.error(e);
    return err(res,'❌ Server error',500);
  }
});

// LOGIN
app.post('/api/login', async (req,res) => {
  try {
    const { mobile, password } = req.body;

    const user = await DB.findByMobile(mobile);

    if (!user)
      return err(res,'User not found');

    if (!await bcrypt.compare(password, user.password_hash))
      return err(res,'Wrong password');

    return ok(res,{
      userId:user.user_id,
      explorerName:user.explorer_name,
      avatar:user.avatar,
      totalSeconds:user.total_seconds || 0
    });

  } catch(e) {
    console.error(e);
    return err(res,'❌ Server error',500);
  }
});

// FORGOT PASSWORD
app.post('/api/forgot-password', async (req,res) => {
  try {
    const { mobile, newPassword } = req.body;

    const user = await DB.findByMobile(mobile);
    if (!user) return err(res,'User not found');

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await DB.updatePasswordByMobile({ mobile, passwordHash });

    return ok(res,{message:'Password updated'});

  } catch(e) {
    console.error(e);
    return err(res,'❌ Server error',500);
  }
});

// UPDATE PROFILE
app.post('/api/update-profile', async (req,res) => {
  try {
    const { userId, explorerName, newPassword } = req.body;

    const passwordHash = newPassword
      ? await bcrypt.hash(newPassword, SALT_ROUNDS)
      : null;

    await DB.updateProfile({ userId, explorerName, passwordHash });

    return ok(res,{message:'Profile updated'});

  } catch(e) {
    console.error(e);
    return err(res,'❌ Server error',500);
  }
});

// UPDATE TIME
app.post('/api/update-time', async (req,res) => {
  try {
    const { userId, todaySeconds, totalSeconds } = req.body;

    await DB.updateTime({ userId, todaySeconds, totalSeconds });

    return ok(res,{message:'Time saved'});

  } catch(e) {
    console.error(e);
    return err(res,'❌ Server error',500);
  }
});

// START SERVER
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});