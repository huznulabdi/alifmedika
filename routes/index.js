const express = require('express');
const router  = express.Router();
const db      = require('../config/database');

// Landing Page
router.get('/', async (req, res) => {
  try {
    const [doctors]      = await db.query('SELECT * FROM doctors WHERE is_active=1 LIMIT 4');
    const [services]     = await db.query('SELECT * FROM services WHERE is_active=1 ORDER BY sort_order LIMIT 8');
    const [testimonials] = await db.query('SELECT * FROM testimonials WHERE is_approved=1 ORDER BY created_at DESC LIMIT 6');
    const [articles]     = await db.query(`SELECT a.*, u.name as author_name FROM articles a JOIN users u ON a.author_id=u.id WHERE a.status='published' ORDER BY a.published_at DESC LIMIT 3`);
    res.render('index', { title: 'Klinik Sehat Prima - Layanan Kesehatan Terpercaya', doctors, services, testimonials, articles });
  } catch (err) {
    console.error(err);
    res.render('index', { title: 'Klinik Sehat Prima', doctors:[], services:[], testimonials:[], articles:[] });
  }
});

// Layanan
router.get('/layanan', async (req, res) => {
  const [services] = await db.query('SELECT * FROM services WHERE is_active=1 ORDER BY sort_order');
  res.render('layanan', { title: 'Layanan Medis - Klinik Sehat Prima', services });
});

// Dokter
router.get('/dokter', async (req, res) => {
  const [doctors]   = await db.query('SELECT * FROM doctors WHERE is_active=1');
  const [schedules] = await db.query('SELECT ds.*, d.name as doctor_name FROM doctor_schedules ds JOIN doctors d ON ds.doctor_id=d.id WHERE ds.is_active=1 ORDER BY ds.doctor_id, FIELD(ds.day_of_week,"Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu")');
  res.render('dokter', { title: 'Dokter & Jadwal - Klinik Sehat Prima', doctors, schedules });
});

// Artikel list
router.get('/artikel', async (req, res) => {
  const page  = parseInt(req.query.page) || 1;
  const limit = 9;
  const offset= (page - 1) * limit;
  const cat   = req.query.kategori || '';
  let where   = "WHERE a.status='published'";
  let params  = [];
  if (cat) { where += ' AND a.category=?'; params.push(cat); }
  const [[{ total }]] = await db.query(`SELECT COUNT(*) as total FROM articles a ${where}`, params);
  const [articles]    = await db.query(`SELECT a.*, u.name as author_name FROM articles a JOIN users u ON a.author_id=u.id ${where} ORDER BY a.published_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [cats]        = await db.query("SELECT DISTINCT category FROM articles WHERE status='published'");
  res.render('artikel', { title: 'Artikel Kesehatan - Klinik Sehat Prima', articles, cats, page, total: Math.ceil(total/limit), cat });
});

// Artikel detail
router.get('/artikel/:slug', async (req, res) => {
  const [[article]] = await db.query("SELECT a.*, u.name as author_name FROM articles a JOIN users u ON a.author_id=u.id WHERE a.slug=? AND a.status='published'", [req.params.slug]);
  if (!article) return res.redirect('/artikel');
  await db.query('UPDATE articles SET views=views+1 WHERE id=?', [article.id]);
  const [related] = await db.query("SELECT * FROM articles WHERE category=? AND id!=? AND status='published' LIMIT 3", [article.category, article.id]);
  res.render('artikel-detail', { title: `${article.title} - Klinik Sehat Prima`, article, related });
});

// Kontak
router.get('/kontak', (req, res) => {
  res.render('kontak', { title: 'Kontak & Lokasi - Klinik Sehat Prima' });
});

// Pendaftaran online (GET - form)
router.get('/daftar', async (req, res) => {
  if (!req.session.user) {
    req.flash('info', 'Silakan login untuk mendaftar.');
    return res.redirect('/auth/login');
  }
  const [doctors]   = await db.query('SELECT * FROM doctors WHERE is_active=1');
  const [schedules] = await db.query('SELECT ds.*, d.name as doctor_name, d.specialty FROM doctor_schedules ds JOIN doctors d ON ds.doctor_id=d.id WHERE ds.is_active=1 ORDER BY ds.doctor_id');
  res.render('daftar', { title: 'Pendaftaran Online - Klinik Sehat Prima', doctors, schedules });
});

// Pendaftaran (POST)
router.post('/daftar', async (req, res) => {
  if (!req.session.user) return res.redirect('/auth/login');
  const { doctor_id, schedule_id, reg_date, complaint, payment_method, bpjs_number } = req.body;
  try {
    // Check duplicate
    const [[existing]] = await db.query('SELECT id FROM registrations WHERE user_id=? AND doctor_id=? AND reg_date=? AND status NOT IN ("cancelled")', [req.session.user.id, doctor_id, reg_date]);
    if (existing) {
      req.flash('error', 'Anda sudah mendaftar dengan dokter ini pada tanggal tersebut.');
      return res.redirect('/daftar');
    }
    const [result] = await db.query('INSERT INTO registrations (user_id,doctor_id,schedule_id,reg_date,complaint,payment_method,bpjs_number,status) VALUES (?,?,?,?,?,?,?,"confirmed")',
      [req.session.user.id, doctor_id, schedule_id, reg_date, complaint, payment_method, bpjs_number||null]);

    // Generate queue number
    const [[countRow]] = await db.query('SELECT COUNT(*) as cnt FROM queues WHERE queue_date=?', [reg_date]);
    const queueNum = String(countRow.cnt + 1).padStart(3, '0');
    await db.query('INSERT INTO queues (registration_id,queue_number,queue_date) VALUES (?,?,?)', [result.insertId, queueNum, reg_date]);

    // Notification
    await db.query('INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)',
      [req.session.user.id, 'Pendaftaran Berhasil', `Nomor antrian Anda: ${queueNum} pada ${reg_date}. Harap datang tepat waktu.`, 'success']);

    req.flash('success', `Pendaftaran berhasil! Nomor antrian Anda: ${queueNum}`);
    res.redirect('/user/dashboard');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Terjadi kesalahan. Coba lagi.');
    res.redirect('/daftar');
  }
});

module.exports = router;
