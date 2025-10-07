import express from 'express';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';
import flash from 'connect-flash';

const router = express.Router();

// Login/Register page
router.get('/', (req, res) => {
  res.render('auth', {
    user: req.session.user || null,
    form: req.query.form || 'login',  // read ?form=register or default to login
    error: req.flash('error'),
    success: req.flash('success')
  });
});

// Register
router.post('/register', async (req, res) => {
  const { full_name, email, password, role } = req.body;

  if (!full_name || !email || !password) {
    req.flash('error', 'All fields are required');
    return res.redirect('/?form=register');
  }

  try {
    const userCheck = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    if (userCheck.rows.length > 0) {
      req.flash('error', 'Email already exists');
      return res.redirect('/?form=register');
    }

    const hashed = await bcrypt.hash(password, 10);

    // Only Admin can assign roles; others default to 'citizen'
    const roleToInsert = req.session.user?.role === 'admin' && role
      ? role.toLowerCase()
      : 'citizen';

    await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4)',
      [full_name, email, hashed, roleToInsert]
    );

    req.flash('success', 'Registration successful. Please log in');
    res.redirect('/?form=login');

  } catch (err) {
    console.error(err);
    req.flash('error', 'Registration failed');
    res.redirect('/?form=register');
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    req.flash('error', 'Email and password are required');
    return res.redirect('/?form=login');
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    if (result.rows.length === 0) {
      req.flash('error', 'Invalid credentials');
      return res.redirect('/?form=login');
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      req.flash('error', 'Invalid credentials');
      return res.redirect('/?form=login');
    }

    req.session.user = {
      id: user.id,
      name: user.full_name,
      email: user.email,
      role: user.role
    };

    // Role-based redirect
    switch (user.role) {
       case 'admin': return res.redirect('/dashboard/admin');
      case 'citizen': return res.redirect('/dashboard/citizen');
      case 'officer': return res.redirect('/dashboard/officer');
      case 'dept_head': return res.redirect('/dashboard/depthead');
     
      default: return res.redirect('/');
    }

  } catch (err) {
    console.error(err);
    req.flash('error', 'Login failed');
    res.redirect('/?form=login');
  }
});

// Logout
router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/?form=login'));
});

// Forgot password
router.get('/forgot-password', (req, res) => {
  res.render('auth', {
    user: req.session.user || null,
    form: 'forgot',
    error: req.flash('error'),
    success: req.flash('success')
  });
});

router.post('/forgot-password', async (req, res) => {
  const { email, new_password } = req.body;

  if (!email || !new_password) {
    req.flash('error', 'Email and new password are required');
    return res.redirect('/forgot-password');
  }

  try {
    const userRes = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    if (userRes.rows.length === 0) {
      req.flash('error', 'User not found');
      return res.redirect('/forgot-password');
    }

    const hashed = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash=$1 WHERE email=$2', [hashed, email]);

    req.flash('success', 'Password reset successful. Please log in');
    res.redirect('/?form=login');

  } catch (err) {
    console.error(err);
    req.flash('error', 'Password reset failed');
    res.redirect('/forgot-password');
  }
});

export default router;
