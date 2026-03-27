// middleware/auth.js
// Session-based authentication middleware

exports.isAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) return next();
  req.flash('error', 'Silakan login terlebih dahulu.');
  res.redirect('/auth/login');
};

exports.isAdmin = (req, res, next) => {
  if (req.session && req.session.user && req.session.user.role === 'admin') return next();
  req.flash('error', 'Akses ditolak. Halaman ini hanya untuk Admin.');
  res.redirect('/');
};

exports.isGuest = (req, res, next) => {
  if (req.session && req.session.user) return res.redirect('/user/dashboard');
  next();
};

exports.setLocals = (req, res, next) => {
  res.locals.user        = req.session.user || null;
  res.locals.flashSuccess = req.flash('success');
  res.locals.flashError   = req.flash('error');
  res.locals.flashInfo    = req.flash('info');
  res.locals.currentPath  = req.path;
  next();
};
