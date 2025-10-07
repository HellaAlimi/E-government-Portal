// middleware/rbac.js
export function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) return next();
  req.flash('error', 'Please log in first');
  res.redirect('/');
}

export function ensureAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') return next();
  req.flash('error', 'Admins only');
  res.redirect('/');
}

export function ensureRole(allowedRoles) {
  return (req, res, next) => {
    if (req.session && req.session.user && allowedRoles.includes(req.session.user.role)) return next();
    req.flash('error', 'Access denied');
    res.redirect('/');
  };
}

// Add this back
export function requireRole(role) {
  return (req, res, next) => {
    if (!req.session?.user) return res.redirect('/');
    if (req.session.user.role !== role) return res.status(403).send('Forbidden: Access Denied');
    next();
  };
}
