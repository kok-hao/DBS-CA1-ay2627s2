// Import Modules
const bcrypt = require('bcrypt');

// Set Salt Rounds (Encryption Layers)
const saltRounds = 10;

// Compare Password
// Used during Login to verify Password
// Raw Password (from req.body) + Hashed Password (from DB, set by Member.controller.login)
module.exports.comparePassword = (req, res, next) => {
  const callback = (err, isMatch) => {
    if (err) {
      console.error('Error bcrypt:', err);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }
    next();
  };

  bcrypt.compare(req.body.password, res.locals.hash, callback);
};

// Hash (Encrypt) Password
// Used during Register so the DB never stores the raw password.
module.exports.hashPassword = (req, res, next) => {
  const callback = (err, hash) => {
    if (err) {
      console.error('Error bcrypt:', err);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    res.locals.hash = hash;
    next();
  };

  bcrypt.hash(req.body.password, saltRounds, callback);
};
