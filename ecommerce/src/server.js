const path = require('path');
const dotenv = require('dotenv');

// Load ecommerce/.env before anything reads process.env (db.js, jwtMiddleware.js)
dotenv.config({
  path: path.join(__dirname, '..', '.env'),
});

const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
