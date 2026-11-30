const jwt = require('jsonwebtoken');

const secret = process.env.JWT_SECRET;
const expiresIn = process.env.JWT_EXPIRES_IN;

// ── Generate token (after login) ───────────────────────────────────────────

module.exports.generateToken = (req, res, next) => {
  const payload = {
    id: res.locals.memberId,
    username: res.locals.username,
    role: res.locals.role,
  };

  const callback = (err, token) => {
    if (err) {
      console.error('Error jwt:', err);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    res.locals.token = token;
    next();
  };

  jwt.sign(payload, secret, { expiresIn }, callback);
};

module.exports.sendToken = (req, res) => {
  return res.status(200).json({
    success: true,
    token: res.locals.token,
    member: {
      id: res.locals.memberId,
      username: res.locals.username,
      role: res.locals.role,
    },
  });
};

// ── Verify token (protected routes) ────────────────────────────────────────

module.exports.verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }

  const callback = (err, decoded) => {
    if (err) {
      return res.status(403).json({ success: false, message: 'Invalid or expired token.' });
    }
    // Controllers read the logged-in member from here, never from req.body
    res.locals.memberId = decoded.id;
    res.locals.username = decoded.username;
    res.locals.role = decoded.role;
    next();
  };

  jwt.verify(token, secret, callback);
};

// Role 1 = ADMIN in member_role. Must run after verifyToken.
module.exports.verifyAdmin = (req, res, next) => {
  if (res.locals.role !== 1) {
    return res.status(403).json({ success: false, message: 'Access denied. Admins only.' });
  }
  next();
};
