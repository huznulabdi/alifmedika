const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const db      = require('../config/database');
const { isAuthenticated } = require('../middleware/auth');

// User Dashboard
router.get('/dashboard', isAuthenticated, async (req, res) => {
  const uid = req.session.user.id;
  const [registrations] = await db.query(`
    SELECT r.*, d.name as doctor_name, d.specialty, q.queue_number, q.status as queue_status
    FROM registrations r
    JOIN doctors d ON r.doctor_id=d.id
    LEFT JOIN queues q ON q.registration_id=r.id
    WHERE r.user_id=? ORDER BY r.created_at DESC LIMIT 5`, [uid]);
  const [notifications] = await db.query('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 10', [uid]);
  const [[unread]]      = await db.query('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0', [uid]);
  res.render('user/dashboard', { title: 'Dashboard - Klinik Sehat Prima', registrations, notifications, unread: unread.cnt });
});

// Mark notifications read
router.post('/notifications/read', isAuthenticated, async (req, res) => {
  await db.query('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.session.user.id]);
  res.json({ success: true });
});

// Riwayat Kunjungan
router.get('/riwayat', isAuthenticated, async (req, res) => {
  const [records] = await db.query(`
    SELECT r.*, d.name as doctor_name, d.specialty, q.queue_number, q.status as queue_status,
           mr.diagnosis, mr.prescription
    FROM registrations r
    JOIN doctors d ON r.doctor_id=d.id
    LEFT JOIN queues q ON q.registration_id=r.id
    LEFT JOIN medical_records mr ON mr.registration_id=r.id
    WHERE r.user_id=? ORDER BY r.reg_date DESC`, [req.session.user.id]);
  res.render('user/riwayat', { title: 'Riwayat Kunjungan - Klinik Sehat Prima', records });
});

// Status Antrian
router.get('/antrian', isAuthenticated, async (req, res) => {
  const [queues] = await db.query(`
    SELECT q.*, r.reg_date, r.complaint, d.name as doctor_name, ds.room
    FROM queues q
    JOIN registrations r ON q.registration_id=r.id
    JOIN doctors d ON r.doctor_id=d.id
    JOIN doctor_schedules ds ON r.schedule_id=ds.id
    WHERE r.user_id=? AND q.queue_date >= CURDATE() ORDER BY q.queue_date`, [req.session.user.id]);
  res.render('user/antrian', { title: 'Status Antrian - Klinik Sehat Prima', queues });
});

// Edit Profil (GET)
router.get('/profil', isAuthenticated, async (req, res) => {
  const [[user]] = await db.query('SELECT * FROM users WHERE id=?', [req.session.user.id]);
  res.render('user/profil', { title: 'Edit Profil - Klinik Sehat Prima', user, errors: [] });
});

// Edit Profil (POST)
router.post('/profil', isAuthenticated, async (req, res) => {
  const { name, phone, nik, birthdate, gender, address, blood_type } = req.body;
  await db.query('UPDATE users SET name=?,phone=?,nik=?,birthdate=?,gender=?,address=?,blood_type=? WHERE id=?',
    [name, phone, nik, birthdate, gender, address, blood_type, req.session.user.id]);
  req.session.user.name = name;
  req.flash('success', 'Profil berhasil diperbarui.');
  res.redirect('/user/profil');
});

// Ganti Password
router.post('/ganti-password', isAuthenticated, async (req, res) => {
  const { old_password, new_password, confirm_password } = req.body;
  if (new_password !== confirm_password) {
    req.flash('error', 'Password baru tidak cocok.');
    return res.redirect('/user/profil');
  }
  const [[user]] = await db.query('SELECT password FROM users WHERE id=?', [req.session.user.id]);
  if (!(await bcrypt.compare(old_password, user.password))) {
    req.flash('error', 'Password lama salah.');
    return res.redirect('/user/profil');
  }
  const hash = await bcrypt.hash(new_password, 12);
  await db.query('UPDATE users SET password=? WHERE id=?', [hash, req.session.user.id]);
  req.flash('success', 'Password berhasil diubah.');
  res.redirect('/user/profil');
});

// Cancel registration
router.post('/batal/:id', isAuthenticated, async (req, res) => {
  await db.query('UPDATE registrations SET status="cancelled" WHERE id=? AND user_id=? AND status="confirmed"',
    [req.params.id, req.session.user.id]);
  req.flash('info', 'Pendaftaran berhasil dibatalkan.');
  res.redirect('/user/riwayat');
});

module.exports = router;
