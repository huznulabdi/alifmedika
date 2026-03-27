const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db      = require('../config/database');
const { isGuest, isAuthenticated } = require('../middleware/auth');

// GET Login
router.get('/login', isGuest, (req, res) => {
  res.render('auth/login', { title: 'Login - Klinik Sehat Prima', errors: [] });
});

// POST Login
router.post('/login', isGuest, [
  body('email').isEmail().withMessage('Email tidak valid'),
  body('password').notEmpty().withMessage('Password wajib diisi')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.render('auth/login', { title: 'Login', errors: errors.array() });
  }
  const { email, password } = req.body;
  try {
    const [[user]] = await db.query('SELECT * FROM users WHERE email=? AND is_active=1', [email]);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.render('auth/login', { title: 'Login', errors: [{ msg: 'Email atau password salah.' }] });
    }
    req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar };
    req.flash('success', `Selamat datang, ${user.name}!`);
    return user.role === 'admin' ? res.redirect('/admin/dashboard') : res.redirect('/user/dashboard');
  } catch (err) {
    console.error(err);
    res.render('auth/login', { title: 'Login', errors: [{ msg: 'Server error.' }] });
  }
});

// GET Register
router.get('/register', isGuest, (req, res) => {
  res.render('auth/register', { title: 'Daftar Akun - Klinik Sehat Prima', errors: [] });
});

// POST Register
router.post('/register', isGuest, [
  body('name').trim().notEmpty().withMessage('Nama wajib diisi').isLength({ min: 3 }).withMessage('Nama minimal 3 karakter'),
  body('email').isEmail().withMessage('Format email tidak valid').normalizeEmail(),
  body('phone').notEmpty().withMessage('Nomor telepon wajib diisi'),
  body('password').isLength({ min: 6 }).withMessage('Password minimal 6 karakter'),
  body('password_confirm').custom((val, { req }) => val === req.body.password).withMessage('Password tidak cocok')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.render('auth/register', { title: 'Daftar Akun', errors: errors.array() });
  const { name, email, phone, password } = req.body;
  try {
    const [[existing]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
    if (existing) return res.render('auth/register', { title: 'Daftar Akun', errors: [{ msg: 'Email sudah terdaftar.' }] });
    const hash = await bcrypt.hash(password, 12);
    await db.query('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,"user")', [name, email, phone, hash]);
    req.flash('success', 'Registrasi berhasil! Silakan login.');
    res.redirect('/auth/login');
  } catch (err) {
    console.error(err);
    res.render('auth/register', { title: 'Daftar Akun', errors: [{ msg: 'Server error.' }] });
  }
});

// Logout
router.get('/logout', isAuthenticated, (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
