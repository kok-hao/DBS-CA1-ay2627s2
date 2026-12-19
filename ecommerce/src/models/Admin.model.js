// Admin.model.js
// SQL only. Calls get_sale_order_summary in sql/04_sale_order_summary.sql.
// All filtering, grouping and sorting happens inside that function.

const pool = require('./db');

module.exports.selectSaleOrderSummary = (data, callback) => {
  const SQLSTATEMENT = `
    SELECT *
    FROM public.get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `;

  const VALUES = [
    data.startDate,
    data.endDate,
    data.gender,
    data.productType,
    data.ageGroup,
    data.status,
    data.groupBy,
    data.sortBy,
    data.sortDir,
  ];

  pool.query(SQLSTATEMENT, VALUES, callback);
};
