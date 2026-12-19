// Turns errors RAISEd by our stored procedures into HTTP responses.
// All validation happens in SQL; this file only picks the right status code
// for the SQLSTATE code the procedure used (see sql/02_review_procedures.sql).

const STATUS_BY_SQLSTATE = {
  22023: 400, // invalid_parameter_value     - bad input (rating, blank text)
  '22P02': 400, // invalid_text_representation - e.g. rating "abc" can't become INTEGER
  22007: 400, // invalid_datetime_format     - e.g. startDate "abc" can't become DATE
  42501: 403, // insufficient_privilege      - not the owner / not allowed
  P0002: 404, // no_data_found               - member / product / review missing
  23505: 409, // unique_violation            - already exists
};

module.exports.handleDbError = (error, res) => {
  const status = STATUS_BY_SQLSTATE[error.code];
  if (status) {
    return res.status(status).json({ success: false, message: error.message });
  }
  // Anything else is unexpected: log it, but don't leak details to the browser
  console.log(error);
  return res.status(500).json({ success: false, message: 'Server error.' });
};
