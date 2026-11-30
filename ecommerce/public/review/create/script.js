// Create a review. All rules (completed order, rating 1-5, one review per
// product) are checked by create_review in SQL; this page shows its message.

document.addEventListener('DOMContentLoaded', () => {
  if (!requireLogin()) return;
  loadProducts();
  document.getElementById('reviewForm').addEventListener('submit', submitReview);
});

async function loadProducts() {
  const select = document.getElementById('productSelect');
  try {
    const { ok, data } = await apiRequest('/api/product/retrieve/all');
    if (!ok) {
      showMessage(data.message, 'error');
      return;
    }
    select.innerHTML =
      `<option value="">-- Choose a product --</option>` +
      data.products.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');

    // Pre-select the product chosen on the products page ("Write a Review" button)
    const selectedId = localStorage.getItem('selectedProductId');
    if (selectedId) select.value = selectedId;
  } catch (err) {
    showMessage('Failed to load products. Please try again.', 'error');
  }
}

async function submitReview(e) {
  e.preventDefault();
  const submitBtn = e.target.querySelector("button[type='submit']");
  const checked = document.querySelector("input[name='rating']:checked");

  const body = {
    productId: document.getElementById('productSelect').value || null,
    rating: checked ? checked.value : null,
    reviewText: document.getElementById('reviewText').value,
  };

  submitBtn.disabled = true;
  try {
    const { ok, data } = await apiRequest('/api/review/create', 'POST', body);
    if (ok) {
      localStorage.removeItem('selectedProductId');
      localStorage.removeItem('selectedProductName');
      showMessage('Review submitted! Redirecting to your reviews...', 'success');
      setTimeout(() => (window.location.href = '/review/retrieve/all'), 1200);
      return;
    }
    showMessage(data.message, 'error');
  } catch (err) {
    showMessage('Cannot connect to server. Is the app running?', 'error');
  }
  submitBtn.disabled = false;
}
