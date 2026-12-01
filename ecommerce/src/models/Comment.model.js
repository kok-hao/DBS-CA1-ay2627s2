// Comment.model.js
// SQL only. Each function calls the matching stored procedure / function in
// sql/03_comment_procedures.sql. Validation lives in the SQL, so none here.

const pool = require('./db');

module.exports.createComment = (data, callback) => {
  // NULL fills the OUT parameter p_comment_id, which comes back as a row
  const SQLSTATEMENT = `
    CALL public.create_comment($1, $2, $3, $4, NULL)
  `;

  const VALUES = [data.memberId, data.reviewId, data.parentCommentId, data.commentText];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.selectByReview = (data, callback) => {
  // Rows come back already in thread order (ORDER BY sort_path in the function)
  const SQLSTATEMENT = `
    SELECT *
    FROM public.get_comments($1)
  `;

  const VALUES = [data.reviewId];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.deleteComment = (data, callback) => {
  // NULL fills the OUT parameter p_action ('deleted' or 'hidden')
  const SQLSTATEMENT = `
    CALL public.delete_comment($1, $2, NULL)
  `;

  const VALUES = [data.memberId, data.commentId];

  pool.query(SQLSTATEMENT, VALUES, callback);
};
