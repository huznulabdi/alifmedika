const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const slugify  = require('slugify');
const db       = require('../config/database');
const { isAdmin } = require('../middleware/auth');

// Apply admin middleware to all routes
router.use(isAdmin);

// ─── Dashboard ───────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  const [[patientCount]] = await db.query("SELECT COUNT(*) as cnt FROM users WHERE role='user'");
  const [[todayQueue]]   = await db.query("SELECT COUNT(*) as cnt FROM queues WHERE queue_date=CURDATE()");
  const [[monthReg]]     = await db.query("SELECT COUNT(*) as cnt FROM registrations WHERE MONTH(reg_date)=MONTH(CURDATE()) AND YEAR(reg_date)=YEAR(CURDATE())");
  const [[doctorCount]]  = await db.query("SELECT COUNT(*) as cnt FROM doctors WHERE is_active=1");
  const [recentReg]      = await db.query(`SELECT r.*,u.name as patient_name,d.name as doctor_name,q.queue_number,q.status as queue_status FROM registrations r JOIN users u ON r.user_id=u.id JOIN doctors d ON r.doctor_id=d.id LEFT JOIN queues q ON q.registration_id=r.id ORDER BY r.created_at DESC LIMIT 10`);
  const [todayQueues]    = await db.query(`SELECT q.*,u.name as patient_name,d.name as doctor_name,ds.room FROM queues q JOIN registrations r ON q.registration_id=r.id JOIN users u ON r.user_id=u.id JOIN doctors d ON r.doctor_id=d.id JOIN doctor_schedules ds ON r.schedule_id=ds.id WHERE q.queue_date=CURDATE() ORDER BY q.queue_number`);
  // Daily stats last 7 days
  const [dailyStats]     = await db.query("SELECT DATE(reg_date) as d, COUNT(*) as cnt FROM registrations WHERE reg_date >= DATE_SUB(CURDATE(),INTERVAL 7 DAY) GROUP BY DATE(reg_date) ORDER BY d");
  res.render('admin/dashboard', { title: 'Admin Dashboard', patientCount: patientCount.cnt, todayQueue: todayQueue.cnt, monthReg: monthReg.cnt, doctorCount: doctorCount.cnt, recentReg, todayQueues, dailyStats });
});

// ─── Patients ─────────────────────────────────────────────────
router.get('/pasien', async (req, res) => {
  const search = req.query.q || '';
  let q = "SELECT * FROM users WHERE role='user'";
  let params = [];
  if (search) { q += ' AND (name LIKE ? OR email LIKE ? OR nik LIKE ?)'; params = [`%${search}%`,`%${search}%`,`%${search}%`]; }
  q += ' ORDER BY created_at DESC';
  const [patients] = await db.query(q, params);
  res.render('admin/pasien', { title: 'Manajemen Pasien', patients, search });
});

router.get('/pasien/:id', async (req, res) => {
  const [[patient]]   = await db.query("SELECT * FROM users WHERE id=? AND role='user'", [req.params.id]);
  if (!patient) return res.redirect('/admin/pasien');
  const [records]     = await db.query(`SELECT r.*,d.name as doctor_name,q.queue_number,q.status as queue_status FROM registrations r JOIN doctors d ON r.doctor_id=d.id LEFT JOIN queues q ON q.registration_id=r.id WHERE r.user_id=? ORDER BY r.reg_date DESC`, [req.params.id]);
  res.render('admin/pasien-detail', { title: `Detail Pasien: ${patient.name}`, patient, records });
});

// ─── Doctors ──────────────────────────────────────────────────
router.get('/dokter', async (req, res) => {
  const [doctors] = await db.query('SELECT * FROM doctors ORDER BY name');
  res.render('admin/dokter', { title: 'Manajemen Dokter', doctors });
});

router.get('/dokter/tambah', (req, res) => {
  res.render('admin/dokter-form', { title: 'Tambah Dokter', doctor: null, schedules: [] });
});

router.post('/dokter/tambah', async (req, res) => {
  const { name, specialty, str_number, bio, experience, education, email, phone } = req.body;
  await db.query('INSERT INTO doctors (name,specialty,str_number,bio,experience,education,email,phone) VALUES (?,?,?,?,?,?,?,?)',
    [name, specialty, str_number, bio, experience, education, email, phone]);
  req.flash('success', 'Dokter berhasil ditambahkan.');
  res.redirect('/admin/dokter');
});

router.get('/dokter/edit/:id', async (req, res) => {
  const [[doctor]]    = await db.query('SELECT * FROM doctors WHERE id=?', [req.params.id]);
  const [schedules]   = await db.query('SELECT * FROM doctor_schedules WHERE doctor_id=?', [req.params.id]);
  res.render('admin/dokter-form', { title: 'Edit Dokter', doctor, schedules });
});

router.post('/dokter/edit/:id', async (req, res) => {
  const { name, specialty, str_number, bio, experience, education, email, phone, is_active } = req.body;
  await db.query('UPDATE doctors SET name=?,specialty=?,str_number=?,bio=?,experience=?,education=?,email=?,phone=?,is_active=? WHERE id=?',
    [name, specialty, str_number, bio, experience, education, email, phone, is_active||0, req.params.id]);
  req.flash('success', 'Data dokter berhasil diperbarui.');
  res.redirect('/admin/dokter');
});

// ─── Schedules ───────────────────────────────────────────────
router.post('/jadwal/tambah', async (req, res) => {
  const { doctor_id, day_of_week, start_time, end_time, quota, room } = req.body;
  await db.query('INSERT INTO doctor_schedules (doctor_id,day_of_week,start_time,end_time,quota,room) VALUES (?,?,?,?,?,?)',
    [doctor_id, day_of_week, start_time, end_time, quota, room]);
  req.flash('success', 'Jadwal berhasil ditambahkan.');
  res.redirect(`/admin/dokter/edit/${doctor_id}`);
});

router.post('/jadwal/hapus/:id', async (req, res) => {
  const [[sched]] = await db.query('SELECT doctor_id FROM doctor_schedules WHERE id=?', [req.params.id]);
  await db.query('DELETE FROM doctor_schedules WHERE id=?', [req.params.id]);
  res.redirect(`/admin/dokter/edit/${sched?.doctor_id || ''}`);
});

// ─── Queue Management ────────────────────────────────────────
router.get('/antrian', async (req, res) => {
  const date = req.query.date || new Date().toISOString().split('T')[0];
  const [queues] = await db.query(`
    SELECT q.*,u.name as patient_name,u.phone,d.name as doctor_name,ds.room,r.complaint,r.payment_method
    FROM queues q
    JOIN registrations r ON q.registration_id=r.id
    JOIN users u ON r.user_id=u.id
    JOIN doctors d ON r.doctor_id=d.id
    JOIN doctor_schedules ds ON r.schedule_id=ds.id
    WHERE q.queue_date=? ORDER BY q.queue_number`, [date]);
  res.render('admin/antrian', { title: 'Manajemen Antrian', queues, date });
});

router.post('/antrian/status/:id', async (req, res) => {
  const { status } = req.body;
  const updates = { called_at: null, done_at: null };
  if (status === 'called' || status === 'in_progress') updates.called_at = new Date();
  if (status === 'done') updates.done_at = new Date();
  await db.query('UPDATE queues SET status=?, called_at=?, done_at=? WHERE id=?',
    [status, updates.called_at, updates.done_at, req.params.id]);
  // Also update registration
  const regStatus = status === 'done' ? 'done' : status === 'called' ? 'in_progress' : 'confirmed';
  await db.query('UPDATE registrations r JOIN queues q ON q.registration_id=r.id SET r.status=? WHERE q.id=?', [regStatus, req.params.id]);
  res.json({ success: true });
});

// ─── Registrations ───────────────────────────────────────────
router.get('/pendaftaran', async (req, res) => {
  const status = req.query.status || '';
  let q = `SELECT r.*,u.name as patient_name,d.name as doctor_name,q.queue_number FROM registrations r JOIN users u ON r.user_id=u.id JOIN doctors d ON r.doctor_id=d.id LEFT JOIN queues q ON q.registration_id=r.id`;
  let params = [];
  if (status) { q += ' WHERE r.status=?'; params.push(status); }
  q += ' ORDER BY r.created_at DESC LIMIT 100';
  const [registrations] = await db.query(q, params);
  res.render('admin/pendaftaran', { title: 'Manajemen Pendaftaran', registrations, status });
});

router.post('/pendaftaran/status/:id', async (req, res) => {
  const { status } = req.body;
  await db.query('UPDATE registrations SET status=? WHERE id=?', [status, req.params.id]);
  req.flash('success', 'Status pendaftaran diperbarui.');
  res.redirect('/admin/pendaftaran');
});

// ─── Articles ────────────────────────────────────────────────
router.get('/artikel', async (req, res) => {
  const [articles] = await db.query('SELECT a.*, u.name as author_name FROM articles a JOIN users u ON a.author_id=u.id ORDER BY a.created_at DESC');
  res.render('admin/artikel', { title: 'Manajemen Artikel', articles });
});

router.get('/artikel/tambah', (req, res) => {
  res.render('admin/artikel-form', { title: 'Tulis Artikel', article: null });
});

router.post('/artikel/tambah', async (req, res) => {
  const { title, content, excerpt, category, tags, status } = req.body;
  const slug = slugify(title, { lower: true, strict: true }) + '-' + Date.now();
  const published_at = status === 'published' ? new Date() : null;
  await db.query('INSERT INTO articles (title,slug,content,excerpt,category,tags,status,published_at,author_id) VALUES (?,?,?,?,?,?,?,?,?)',
    [title, slug, content, excerpt, category, tags, status, published_at, req.session.user.id]);
  req.flash('success', 'Artikel berhasil disimpan.');
  res.redirect('/admin/artikel');
});

router.get('/artikel/edit/:id', async (req, res) => {
  const [[article]] = await db.query('SELECT * FROM articles WHERE id=?', [req.params.id]);
  res.render('admin/artikel-form', { title: 'Edit Artikel', article });
});

router.post('/artikel/edit/:id', async (req, res) => {
  const { title, content, excerpt, category, tags, status } = req.body;
  const published_at = status === 'published' ? new Date() : null;
  await db.query('UPDATE articles SET title=?,content=?,excerpt=?,category=?,tags=?,status=?,published_at=? WHERE id=?',
    [title, content, excerpt, category, tags, status, published_at, req.params.id]);
  req.flash('success', 'Artikel berhasil diperbarui.');
  res.redirect('/admin/artikel');
});

router.post('/artikel/hapus/:id', async (req, res) => {
  await db.query('DELETE FROM articles WHERE id=?', [req.params.id]);
  req.flash('success', 'Artikel berhasil dihapus.');
  res.redirect('/admin/artikel');
});

// ─── Statistics ──────────────────────────────────────────────
router.get('/statistik', async (req, res) => {
  const [dailyStats]    = await db.query("SELECT DATE(reg_date) as d, COUNT(*) as cnt FROM registrations WHERE reg_date >= DATE_SUB(CURDATE(),INTERVAL 30 DAY) GROUP BY DATE(reg_date) ORDER BY d");
  const [doctorStats]   = await db.query("SELECT d.name, COUNT(r.id) as cnt FROM registrations r JOIN doctors d ON r.doctor_id=d.id GROUP BY r.doctor_id ORDER BY cnt DESC");
  const [serviceStats]  = await db.query("SELECT d.specialty, COUNT(r.id) as cnt FROM registrations r JOIN doctors d ON r.doctor_id=d.id GROUP BY d.specialty ORDER BY cnt DESC");
  const [paymentStats]  = await db.query("SELECT payment_method, COUNT(*) as cnt FROM registrations GROUP BY payment_method");
  res.render('admin/statistik', { title: 'Statistik', dailyStats, doctorStats, serviceStats, paymentStats });
});

// Testimonials
router.get('/testimoni', async (req, res) => {
  const [testimonials] = await db.query('SELECT * FROM testimonials ORDER BY created_at DESC');
  res.render('admin/testimoni', { title: 'Manajemen Testimoni', testimonials });
});

router.post('/testimoni/approve/:id', async (req, res) => {
  await db.query('UPDATE testimonials SET is_approved=1 WHERE id=?', [req.params.id]);
  res.redirect('/admin/testimoni');
});
router.post('/testimoni/hapus/:id', async (req, res) => {
  await db.query('DELETE FROM testimonials WHERE id=?', [req.params.id]);
  res.redirect('/admin/testimoni');
});

module.exports = router;
