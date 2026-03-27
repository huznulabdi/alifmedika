// ============================================================
// KLINIK SEHAT PRIMA - Main Server
// ============================================================
require('dotenv').config();
const express       = require('express');
const session       = require('express-session');
const flash         = require('connect-flash');
const helmet        = require('helmet');
const cookieParser  = require('cookie-parser');
const methodOverride= require('method-override');
const fileUpload    = require('express-fileupload');
const rateLimit     = require('express-rate-limit');
const path          = require('path');

const { setLocals } = require('./middleware/auth');

// Routes
const indexRoute    = require('./routes/index');
const authRoute     = require('./routes/auth');
const userRoute     = require('./routes/user');
const adminRoute    = require('./routes/admin');
const apiRoute      = require('./routes/api');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Security Middleware ──────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false // Adjust in production
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: 'Terlalu banyak request. Coba lagi dalam beberapa menit.'
});
app.use(limiter);

// Auth rate limiting (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Terlalu banyak percobaan login.'
});
app.use('/auth/login', authLimiter);

// ─── View Engine ─────────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ─── Static Files ─────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Body Parsers ─────────────────────────────────────────────
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(methodOverride('_method'));
app.use(fileUpload({
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  abortOnLimit: true
}));

// ─── Session ─────────────────────────────────────────────────
app.use(session({
  secret:            process.env.SESSION_SECRET || 'klinik_secret_2024',
  resave:            false,
  saveUninitialized: false,
  cookie: {
    secure:   process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge:   24 * 60 * 60 * 1000 // 1 day
  }
}));

// ─── Flash ───────────────────────────────────────────────────
app.use(flash());

// ─── Global Locals ───────────────────────────────────────────
app.use(setLocals);

// ─── Routes ──────────────────────────────────────────────────
app.use('/',       indexRoute);
app.use('/auth',   authRoute);
app.use('/user',   userRoute);
app.use('/admin',  adminRoute);
app.use('/api',    apiRoute);

// ─── 404 Handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render('404', { title: '404 - Halaman Tidak Ditemukan' });
});

// ─── Error Handler ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('500', { title: '500 - Server Error' });
});

// ─── Start ───────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏥 Klinik Sehat Prima`);
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📅 ${new Date().toLocaleString('id-ID')}\n`);
});

module.exports = app;
