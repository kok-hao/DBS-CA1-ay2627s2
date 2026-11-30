// Lists all of the logged-in member's reviews (get_reviews in SQL),
// each with Update and Delete buttons.

let myReviews = [];

document.addEventListener('DOMContentLoaded', () => {
  if (!requireLogin()) return;
  loadReviews();
});

async function loadReviews() {
  try {
    const { ok, data } = await apiRequest('/api/review/retrieve/all');
    if (!ok) {
      showMessage(data.message, 'error');
      return;
    }
    myReviews = data.reviews;
    renderReviews();
  } catch (err) {
    showMessage('Failed to load reviews. Please try again.', 'error');
  }
}

function renderReviews() {
  const list = document.getElementById('reviewList');
  const count = myReviews.length;
  document.getElementById('reviewCount').textContent =
    `You have written ${count} review${count !== 1 ? 's' : ''}`;

  if (count === 0) {
    list.innerHTML = `
      <div class="card empty-state">
        <div class="empty-state-icon">📝</div>
        <h3>No reviews yet</h3>
        <p>Review a product from one of your completed orders.</p>
        <a href="/review/create" class="btn btn-primary">Write a Review</a>
      </div>`;
    return;
  }

  list.innerHTML = myReviews
    .map((r) => {
      const edited = new Date(r.updatedAt) > new Date(r.createdAt);
      return `
      <div class="card">
        <div class="review-header">
          <div class="review-product">${escapeHtml(r.productName)}</div>
          <div class="review-stars" title="${r.rating} out of 5">${renderStars(r.rating)}</div>
        </div>
        <p class="review-text">${escapeHtml(r.reviewText)}</p>
        <div class="review-meta">
          <span>Posted ${formatDate(r.createdAt)}</span>
          ${edited ? `<span>Edited ${formatDate(r.updatedAt)}</span>` : ''}
          <span class="badge">💬 ${r.commentCount} comment${r.commentCount != 1 ? 's' : ''}</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary btn-small" onclick="goTo('update', ${r.reviewId})">Update</button>
          <button class="btn btn-danger btn-small" onclick="goTo('delete', ${r.reviewId})">Delete</button>
        </div>
      </div>`;
    })
    .join('');
}

// Pass the chosen review to the update/delete page through localStorage
// (the spec says a "retrieve single review" function is not needed)
function goTo(page, reviewId) {
  const review = myReviews.find((r) => r.reviewId === reviewId);
  localStorage.setItem('selectedReview', JSON.stringify(review));
  window.location.href = `/review/${page}`;
}
