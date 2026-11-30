// Confirm and delete a review chosen on the My Reviews page.
// delete_review in SQL checks ownership; ON DELETE CASCADE removes its comments.

let review = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!requireLogin()) return;

  review = JSON.parse(localStorage.getItem('selectedReview'));
  if (!review) {
    showMessage('No review selected. Choose one from My Reviews.', 'warning');
    return;
  }

  const commentWarning =
    review.commentCount > 0
      ? `<div class="message warning">⚠️ This review has ${review.commentCount} comment(s). They will be deleted too.</div>`
      : '';

  document.getElementById('reviewPreview').innerHTML = `
    ${commentWarning}
    <div class="card">
      <div class="review-header">
        <div class="review-product">${escapeHtml(review.productName)}</div>
        <div class="review-stars">${renderStars(review.rating)}</div>
      </div>
      <p class="review-text">${escapeHtml(review.reviewText)}</p>
      <div class="review-meta">
        <span>Posted ${formatDate(review.createdAt)}</span>
      </div>
      <p style="margin-bottom: 14px;"><strong>Are you sure you want to delete this review?</strong></p>
      <div class="btn-row">
        <button id="deleteBtn" class="btn btn-danger" onclick="confirmDelete()">Yes, Delete</button>
        <a href="/review/retrieve/all" class="btn btn-secondary">Cancel</a>
      </div>
    </div>`;
});

async function confirmDelete() {
  const deleteBtn = document.getElementById('deleteBtn');
  deleteBtn.disabled = true;
  try {
    const { ok, data } = await apiRequest('/api/review/delete', 'DELETE', {
      reviewId: review.reviewId,
    });
    if (ok) {
      localStorage.removeItem('selectedReview');
      document.getElementById('reviewPreview').innerHTML = '';
      showMessage(`${data.message} Redirecting to your reviews...`, 'success');
      setTimeout(() => (window.location.href = '/review/retrieve/all'), 1200);
      return;
    }
    showMessage(data.message, 'error');
  } catch (err) {
    showMessage('Cannot connect to server. Is the app running?', 'error');
  }
  deleteBtn.disabled = false;
}
