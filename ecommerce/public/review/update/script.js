// Update a review chosen on the My Reviews page.
// update_review in SQL checks ownership, rating and text.

let review = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!requireLogin()) return;

  review = JSON.parse(localStorage.getItem('selectedReview'));
  if (!review) {
    showMessage('No review selected. Choose one from My Reviews.', 'warning');
    return;
  }

  // Pre-fill the form with the current values
  document.getElementById('productName').textContent = review.productName;
  document.getElementById(`star${review.rating}`).checked = true;
  document.getElementById('reviewText').value = review.reviewText;

  const form = document.getElementById('reviewForm');
  form.classList.remove('hidden');
  form.addEventListener('submit', submitUpdate);
});

async function submitUpdate(e) {
  e.preventDefault();
  const submitBtn = e.target.querySelector("button[type='submit']");
  const checked = document.querySelector("input[name='rating']:checked");

  const body = {
    reviewId: review.reviewId,
    rating: checked ? checked.value : null,
    reviewText: document.getElementById('reviewText').value,
  };

  submitBtn.disabled = true;
  try {
    const { ok, data } = await apiRequest('/api/review/update', 'PUT', body);
    if (ok) {
      localStorage.removeItem('selectedReview');
      showMessage('Review updated! Redirecting to your reviews...', 'success');
      setTimeout(() => (window.location.href = '/review/retrieve/all'), 1200);
      return;
    }
    showMessage(data.message, 'error');
  } catch (err) {
    showMessage('Cannot connect to server. Is the app running?', 'error');
  }
  submitBtn.disabled = false;
}
