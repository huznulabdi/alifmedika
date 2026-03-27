const express = require('express');
const router  = express.Router();
const db      = require('../config/database');
const { isAuthenticated, isAdmin } = require('../middleware/auth');

// Get schedules by doctor
router.get('/schedules/:doctorId', async (req, res) => {
  const [schedules] = await db.query('SELECT * FROM doctor_schedules WHERE doctor_id=? AND is_active=1', [req.params.doctorId]);
  res.json(schedules);
});

// Get queue status (realtime)
router.get('/queue-status', isAuthenticated, async (req, res) => {
  const [queues] = await db.query(`
    SELECT q.*,d.name as doctor_name,ds.room FROM queues q
    JOIN registrations r ON q.registration_id=r.id
    JOIN doctors d ON r.doctor_id=d.id
    JOIN doctor_schedules ds ON r.schedule_id=ds.id
    WHERE r.user_id=? AND q.queue_date=CURDATE()`, [req.session.user.id]);
  res.json(queues);
});

// Admin: realtime queue
router.get('/admin/queue-today', isAdmin, async (req, res) => {
  const [queues] = await db.query(`
    SELECT q.*,u.name as patient_name,d.name as doctor_name FROM queues q
    JOIN registrations r ON q.registration_id=r.id
    JOIN users u ON r.user_id=u.id
    JOIN doctors d ON r.doctor_id=d.id
    WHERE q.queue_date=CURDATE() ORDER BY q.queue_number`);
  res.json(queues);
});

// Unread notification count
router.get('/notifications/unread', isAuthenticated, async (req, res) => {
  const [[{ cnt }]] = await db.query('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0', [req.session.user.id]);
  res.json({ count: cnt });
});

module.exports = router;
