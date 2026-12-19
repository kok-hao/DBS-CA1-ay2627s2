const express = require('express');
const path = require('path');

// Import route handlers
const memberRouter = require('./routers/Member.router');
const productRouter = require('./routers/Product.router');
const reviewRouter = require('./routers/Review.router');
const commentRouter = require('./routers/Comment.router');
const adminRouter = require('./routers/Admin.router');

const app = express();

// Parse incoming JSON and form request bodies so req.body works
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (HTML, CSS, JS) from ecommerce/public
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

// ==============================
// API ROUTES
// ==============================

app.use('/api/auth', memberRouter);
app.use('/api/product', productRouter);
app.use('/api/review', reviewRouter);
app.use('/api/comment', commentRouter);
app.use('/api/admin', adminRouter);

// ==============================
// HTML PAGES
// ==============================

const sendPage = (page) => (req, res) => {
  res.sendFile(path.join(publicDir, page, 'index.html'));
};

app.get('/', sendPage('auth/login'));
app.get('/auth/login', sendPage('auth/login'));
app.get('/auth/register', sendPage('auth/register'));
app.get('/product/retrieve', sendPage('product/retrieve'));
app.get('/review/create', sendPage('review/create'));
app.get('/review/retrieve/all', sendPage('review/retrieve/all'));
app.get('/review/update', sendPage('review/update'));
app.get('/review/delete', sendPage('review/delete'));
app.get('/admin/dashboard/salesOrderSummary', sendPage('admin/dashboard/salesOrderSummary'));

module.exports = app;
