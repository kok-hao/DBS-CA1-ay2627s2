# ST0525 Database Systems – CA1 (HydroMax Shop)

An online shop for stainless steel bottles with **product reviews**, **nested comments** and an
**admin sales dashboard**. The business rules and validation live in PostgreSQL stored
procedures / functions; the Node.js app only passes data to them and shows their messages.

## Prerequisites

- [Node.js](https://nodejs.org/) (a current LTS version; includes npm)
- [PostgreSQL](https://www.postgresql.org/) with pgAdmin

## Setup

### 1. Database

1. In pgAdmin, create a database named `ecommerce`.
2. Restore the starter data into it (`ecommerce_db_restore.sql` from the assignment pack), as in
   the Setup Guide. This creates and fills the 5 given tables: `member_role`, `member`,
   `product`, `sale_order`, `sale_order_item`.
3. Open the Query Tool on `ecommerce` and run these files from [`ecommerce/sql/`](ecommerce/sql/)
   **in order**:

   | File | What it adds |
   | --- | --- |
   | `01_create_review_comment_tables.sql` | `review` and `comment` tables (**drops and recreates them**) |
   | `02_review_procedures.sql` | `create_review`, `update_review`, `delete_review`, `get_reviews` |
   | `03_comment_procedures.sql` | `create_comment`, `get_comments`, `delete_comment` |
   | `04_sale_order_summary.sql` | `get_sale_order_summary` (admin dashboard) |

   `02`–`04` only drop and recreate functions, so they are safe to re-run. Do not re-run `01`
   once you have real reviews or comments, because it deletes them.

   `functions_&_stored_procedures.sql` (repo root, added in the final commit) is a pgAdmin export of all the functions
   and procedures, for reference.

### 2. Application

```bash
cd ecommerce
npm install
```

Check `ecommerce/.env` and set your own values:

| Variable | Meaning |
| --- | --- |
| `PORT` | Port the app listens on (default `3000`) |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Where PostgreSQL is (default `localhost`, `5432`, `ecommerce`) |
| `DB_USER`, `DB_PASSWORD` | Your PostgreSQL login |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Secret for signing login tokens, and how long a login lasts |

### 3. Run

```bash
npm run dev     # restarts on changes (nodemon)
# or
npm start
```

These work from `ecommerce/` and also from the repo root (a small root `package.json` forwards
`npm run dev` / `npm start` to the app, and `npm run setup` does the install).

Open <http://localhost:3000>.

## Using the app

Log in or register at `/auth/login`. The seeded members are in `ecommerce/SeedData.sql`
(role 1 = ADMIN, role 2 = USER).

| Page | Who | What |
| --- | --- | --- |
| `/product/retrieve/` | Members | Browse products. **Reviews & Comments** opens a product's reviews with their nested comments; post, reply and delete comments there. |
| `/review/create/` | Members | Review a product you have in a COMPLETED order |
| `/review/retrieve/all/` | Members | Your reviews, with Update and Delete buttons |
| `/review/update/`, `/review/delete/` | Members | Edit or delete one of your reviews (deleting also deletes its comments) |
| `/admin/dashboard/salesOrderSummary/` | Admin only | Filter, group and sort the sales data; **Export CSV** |

## Project layout

```
ecommerce/
  sql/           numbered SQL files (tables, procedures, functions) - run in order
  src/
    server.js    loads .env and starts the server
    app.js       Express app, API routes and HTML pages
    routers/     one router per feature (routes + middleware chain)
    controllers/ build the request data, call the model, send the response
    models/      SQL only: call the stored procedures / functions
    middleware/  JWT login check, admin check, password hashing
    utils/       dbErrors.js: turns SQL errors into HTTP status codes
  public/        HTML, CSS and JavaScript for each page
```

## How errors work

The stored procedures check every rule (who owns what, completed orders only, empty text,
bad filters ...) and `RAISE` an error with a readable message and a SQLSTATE code.
`utils/dbErrors.js` maps the code to an HTTP status (`22023` → 400, `42501` → 403,
`P0002` → 404, `23505` → 409) and the page shows the message. The same procedures can be
called directly in pgAdmin, e.g. `CALL create_review(2, 5, 4, 'Great bottle', NULL);` or
`SELECT * FROM get_sale_order_summary(NULL, NULL, 'F', NULL, NULL, 'COMPLETED', 'product', 'total_amount', 'desc');`.
