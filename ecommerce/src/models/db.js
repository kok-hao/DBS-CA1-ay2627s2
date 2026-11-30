const { Pool } = require('pg');

const pg = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

pg.on('error', (err) => {
  console.error('Unexpected idle client error:', err.message);
});

// Converts snake_case column names to camelCase (e.g. unit_price -> unitPrice)
// so the frontend can use normal JavaScript property names.
const toCamelCase = (str) => str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

const transformKeys = (obj) => {
  if (Array.isArray(obj)) return obj.map(transformKeys);
  // Dates are objects too, but have no keys to rename; without this they became {}
  if (obj instanceof Date) return obj;
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [toCamelCase(k), transformKeys(v)]),
    );
  }
  return obj;
};

// Same signature as pg's pool.query(SQLSTATEMENT, VALUES, callback),
// but logs every query and camelCases the column names in result.rows.
module.exports.query = (SQLSTATEMENT, VALUES, callback) => {
  console.log('Executing query:', SQLSTATEMENT);

  pg.query(SQLSTATEMENT, VALUES, (error, result) => {
    if (error) return callback(error);
    result.rows = transformKeys(result.rows);
    callback(null, result);
  });
};
