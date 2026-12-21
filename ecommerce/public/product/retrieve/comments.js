// Reviews + nested comments for one product, shown in a pop-up on /product/retrieve.
// Uses escapeHtml, formatDate, renderStars and apiRequest from /review/common.js.
//
// Every rule (no top-level comment on your own review, no reply to a deleted
// comment, only delete your own comment, blank / too long text ...) is checked
// by the stored procedures. This file only shows the message they RAISE.
// The Delete button is hidden on other members' comments purely for a tidier UI;
// delete_comment still rejects it if someone calls the API directly.

let openProductId = null;

// ==============================
// POP-UP
// ==============================

async function openReviews(productId) {
  openProductId = productId;
  document.getElementById('reviewModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden'; // stop the product grid scrolling behind it
  await loadReviews();
}

// Closes on the ✕ button, on a click on the dark backdrop, or on Escape
function closeReviews(event) {
  if (event && event.target !== event.currentTarget) return; // click was inside the box
  document.getElementById('reviewModal').classList.add('hidden');
  document.body.style.overflow = '';
  openProductId = null;
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openProductId !== null) closeReviews();
});

// ==============================
// REVIEWS
// ==============================

async function loadReviews() {
  const body = document.getElementById('modalBody');
  body.innerHTML = '<p class="modal-loading">Loading reviews...</p>';

  try {
    // Existing endpoint: returns the product and its reviews
    const { ok, data } = await apiRequest(`/api/product/retrieve/${openProductId}`);
    if (!ok) {
      body.innerHTML = `<div class="message error">${escapeHtml(data.message)}</div>`;
      return;
    }

    document.getElementById('modalTitle').textContent = `Reviews – ${data.product.name}`;

    if (data.reviews.length === 0) {
      body.innerHTML = `
        <div class="modal-empty">
          <div class="no-results-icon">📝</div>
          <p>No reviews for this product yet.</p>
        </div>`;
      return;
    }

    body.innerHTML = data.reviews.map(renderReview).join('');
    // Each review's comment thread is loaded separately
    await Promise.all(data.reviews.map((review) => loadComments(review.id)));
  } catch (err) {
    body.innerHTML = '<div class="message error">Failed to load reviews. Please try again.</div>';
  }
}

function renderReview(review) {
  return `
    <div class="review-item">
      <div class="review-head">
        <span class="review-author">${escapeHtml(review.memberUsername)}</span>
        <span class="review-stars">${renderStars(review.rating)}</span>
      </div>
      <p class="review-text">${escapeHtml(review.reviewText)}</p>
      <div class="review-date">${formatDate(review.updatedAt)}</div>

      <div class="comments-section">
        <h4>Comments</h4>
        <div id="msg-${review.id}" class="message hidden"></div>
        <div id="comments-${review.id}" class="comment-list">
          <p class="no-comments">Loading comments...</p>
        </div>

        <div class="comment-form">
          <textarea id="new-comment-${review.id}" class="comment-input"
            placeholder="Write a comment..."></textarea>
          <button class="btn-sm btn-primary" onclick="window.createComment(${review.id})">
            Post Comment
          </button>
        </div>
      </div>
    </div>`;
}

// ==============================
// COMMENTS
// ==============================

async function loadComments(reviewId) {
  const list = document.getElementById(`comments-${reviewId}`);

  try {
    const { ok, data } = await apiRequest(`/api/comment/retrieve/${reviewId}`);
    if (!ok) {
      list.innerHTML = '';
      showReviewMessage(reviewId, data.message, 'error');
      return;
    }

    list.innerHTML =
      data.comments.length === 0
        ? '<p class="no-comments">No comments yet.</p>'
        : data.comments.map((comment) => renderComment(comment, reviewId)).join('');
  } catch (err) {
    list.innerHTML = '';
    showReviewMessage(reviewId, 'Failed to load comments.', 'error');
  }
}

// get_comments returns a flat list already in thread order, each row with its
// depth (0 = top-level). Indenting by depth is enough to draw the nesting.
function renderComment(comment, reviewId) {
  const myId = Number(localStorage.getItem('memberId'));
  const isMine = !comment.isDeleted && comment.memberId === myId;
  const indent = Math.min(comment.depth, 6) * 24; // cap so deep threads stay readable

  // Soft-deleted comment: only a placeholder, so the replies under it still make sense
  if (comment.isDeleted) {
    return `
      <div class="comment deleted" style="margin-left: ${indent}px">
        <div class="comment-text">[deleted]</div>
      </div>`;
  }

  return `
    <div class="comment ${comment.depth > 0 ? 'reply' : ''}" style="margin-left: ${indent}px">
      <div class="comment-meta">
        <strong>${escapeHtml(comment.memberUsername)}</strong>
        · ${formatDate(comment.createdAt)}
      </div>
      <div class="comment-text">${escapeHtml(comment.commentText)}</div>
      <div class="comment-actions">
        <button class="link-btn" onclick="toggleReplyForm(${comment.commentId})">Reply</button>
        ${
          isMine
            ? `<button class="link-btn danger"
                 onclick="deleteComment(${comment.commentId}, ${reviewId})">Delete</button>`
            : ''
        }
      </div>

      <div id="reply-form-${comment.commentId}" class="comment-form hidden">
        <textarea id="reply-text-${comment.commentId}" class="comment-input"
          placeholder="Write a reply..."></textarea>
        <div class="btn-row">
          <button class="btn-sm btn-primary"
            onclick="window.createComment(${reviewId}, ${comment.commentId})">Post Reply</button>
          <button class="btn-sm btn-secondary"
            onclick="toggleReplyForm(${comment.commentId})">Cancel</button>
        </div>
      </div>
    </div>`;
}

function toggleReplyForm(commentId) {
  document.getElementById(`reply-form-${commentId}`).classList.toggle('hidden');
}

// parentCommentId null -> top-level comment on the review, otherwise a reply
// Called from the buttons as window.createComment(...): inside an inline onclick,
// a bare createComment(...) resolves to the browser's built-in
// document.createComment() first, so the click would silently do nothing.
async function createComment(reviewId, parentCommentId = null) {
  const inputId = parentCommentId ? `reply-text-${parentCommentId}` : `new-comment-${reviewId}`;
  const input = document.getElementById(inputId);

  try {
    const { ok, data } = await apiRequest('/api/comment/create', 'POST', {
      reviewId,
      parentCommentId,
      commentText: input.value,
    });

    if (!ok) {
      showReviewMessage(reviewId, data.message, 'error');
      return;
    }

    input.value = '';
    showReviewMessage(reviewId, data.message, 'success');
    await loadComments(reviewId);
  } catch (err) {
    showReviewMessage(reviewId, 'Could not reach the server. Please try again.', 'error');
  }
}

async function deleteComment(commentId, reviewId) {
  if (!confirm('Delete this comment?')) return;

  try {
    const { ok, data } = await apiRequest('/api/comment/delete', 'DELETE', { commentId });

    showReviewMessage(reviewId, data.message, ok ? 'success' : 'error');
    if (ok) await loadComments(reviewId);
  } catch (err) {
    showReviewMessage(reviewId, 'Could not reach the server. Please try again.', 'error');
  }
}

// Messages appear inside the review they belong to, not at the top of the page
function showReviewMessage(reviewId, msg, type) {
  const el = document.getElementById(`msg-${reviewId}`);
  el.textContent = msg;
  el.className = `message ${type}`;
}
