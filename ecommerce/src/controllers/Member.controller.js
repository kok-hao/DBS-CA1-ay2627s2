const model = require('../models/Member.model');

// ── Login: find member, then bcryptMiddleware.comparePassword checks the hash ─

module.exports.login = (req, res, next) => {
  if (!req.body.username || !req.body.password) {
    return res.status(400).json({ success: false, message: 'Username and password are required.' });
  }

  const data = { username: req.body.username };

  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    // Same message as a wrong password, so nobody can find out which usernames exist
    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }
    res.locals.hash = result.rows[0].password;
    res.locals.memberId = result.rows[0].id;
    res.locals.username = result.rows[0].username;
    res.locals.role = result.rows[0].role;
    next();
  };

  model.selectByUsername(data, callback);
};

// ── Register ───────────────────────────────────────────────────────────────

module.exports.checkUsernameExists = (req, res, next) => {
  const { username, email, dob, password, gender } = req.body;
  if (!username || !email || !dob || !password || !gender) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  const data = { username };

  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    if (result.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Username already exists.' });
    }
    next();
  };

  model.selectByUsername(data, callback);
};

module.exports.register = (req, res, next) => {
  const data = {
    username: req.body.username,
    email: req.body.email,
    dob: req.body.dob,
    password: res.locals.hash,
    gender: req.body.gender,
  };

  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    res.locals.statusCode = 201;
    res.locals.results = {
      success: true,
      message: 'Registration successful.',
      member: result.rows[0],
    };
    next();
  };

  model.insertSingle(data, callback);
};

module.exports.sendResponse = (req, res) => {
  return res.status(res.locals.statusCode).json(res.locals.results);
};
