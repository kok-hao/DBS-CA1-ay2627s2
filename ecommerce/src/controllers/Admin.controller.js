const model = require('../models/Admin.model');
const dbErrors = require('../utils/dbErrors');

// No validation here: get_sale_order_summary checks every filter / group / sort
// value and RAISEs a message that handleDbError passes on to the page.
// The only thing done to the query string is turning "not sent" into null, because
// an empty <input type="date"> arrives as '' and a DATE parameter cannot take ''.
const orNull = (value) => (value === undefined || value === '' ? null : value);

module.exports.readSaleOrderSummary = (req, res, next) => {
  const data = {
    startDate: orNull(req.query.startDate),
    endDate: orNull(req.query.endDate),
    gender: orNull(req.query.gender),
    productType: orNull(req.query.productType),
    ageGroup: orNull(req.query.ageGroup),
    status: orNull(req.query.status),
    groupBy: orNull(req.query.groupBy),
    sortBy: orNull(req.query.sortBy),
    sortDir: orNull(req.query.sortDir),
  };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, data: result.rows };
    next();
  };

  model.selectSaleOrderSummary(data, callback);
};

module.exports.sendResponse = (req, res) => {
  return res.status(res.locals.statusCode).json(res.locals.results);
};
