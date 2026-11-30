// Member.model.js
// SQL only.

const pool = require('./db');

module.exports.selectByUsername = (data, callback) => {
  const SQLSTATEMENT = `
    SELECT
      m.id,
      m.username,
      m.email,
      m.password,
      m.role,
      m.gender,
      mr.name AS role_name
    FROM public.member m
    JOIN public.member_role mr ON m.role = mr.id
    WHERE m.username = $1
  `;

  const VALUES = [data.username];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.insertSingle = (data, callback) => {
  // New members always get role 2 (USER); admins are not created through register.
  const SQLSTATEMENT = `
    INSERT INTO public.member (
      username,
      email,
      dob,
      password,
      role,
      gender
    )
    VALUES ($1, $2, $3, $4, 2, $5)
    RETURNING
      id,
      username,
      email
  `;

  const VALUES = [data.username, data.email, data.dob, data.password, data.gender];

  pool.query(SQLSTATEMENT, VALUES, callback);
};
