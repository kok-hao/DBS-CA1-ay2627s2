// All filtering, grouping, sorting and totals are done by get_sale_order_summary
// in the database (sql/04_sale_order_summary.sql). This file only sends the
// filter values, shows the rows it gets back and shows the SQL's error messages.

// Column headings for each view (the table header is rewritten for each)
const DETAIL_HEADERS = [
  "Order ID", "Order Date", "Customer Name", "Gender", "Product Name",
  "Category", "Qty", "Unit Price", "Total Amount", "Status",
];
const GROUP_NAMES = {
  product: "Product",
  product_type: "Product Category",
  age_group: "Age Group",
  gender: "Gender",
  member: "Member",
  month: "Month",
};
const GROUP_HEADERS = ["Orders", "Customers", "Quantity", "Total Amount", "Avg Order Value", "Latest Order"];

// Rows of the last search, kept so Export CSV can write exactly what is shown
let lastRows = [];
let lastGroupBy = "none";

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away
  if (!token || parseInt(role) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("navUsername").textContent = username;

  // Date range starts empty (= all orders). The starter defaulted to the last
  // 6 months, but the seed orders are all from early 2025 so that showed nothing.
  renderHead("none");
});

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function money(value) {
  return value === null || value === undefined ? "–" : `S$${parseFloat(value).toFixed(2)}`;
}

function shortDate(value) {
  return value
    ? new Date(value).toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" })
    : "–";
}

// Builds the query string. The totals request (groupBy = "all") leaves out the
// sort values, because sorting a single summary row is meaningless.
function buildParams(groupBy, withSort) {
  const fields = {
    startDate: "startDate",
    endDate: "endDate",
    gender: "genderFilter",
    productType: "productCategory",
    ageGroup: "ageGroup",
    status: "statusFilter",
  };

  const params = new URLSearchParams();
  for (const [name, id] of Object.entries(fields)) {
    const value = document.getElementById(id).value;
    if (value) params.append(name, value);
  }
  params.append("groupBy", groupBy);
  if (withSort) {
    params.append("sortBy", document.getElementById("sortBy").value);
    params.append("sortDir", document.getElementById("sortDir").value);
  }
  return params;
}

async function fetchSummary(params) {
  const res = await fetch(`/api/admin/dashboard/salesOrderSummary?${params.toString()}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
  });
  const data = await res.json();

  // Token missing or expired -> back to login
  if (res.status === 401 || data.message === "Invalid or expired token.") {
    logout();
  }
  return { ok: res.ok && data.success, data };
}

async function loadSummary() {
  const msgEl = document.getElementById("message");
  const groupBy = document.getElementById("groupBy").value;

  msgEl.className = "message hidden";
  renderHead(groupBy);
  showLoadingRows(groupBy === "none" ? DETAIL_HEADERS.length : GROUP_HEADERS.length + 1);

  try {
    // Two calls to the same SQL function: the table rows, and one overall
    // summary row (groupBy = "all") for the stat cards.
    const [table, totals] = await Promise.all([
      fetchSummary(buildParams(groupBy, true)),
      fetchSummary(buildParams("all", false)),
    ]);

    // The messages here are the ones the SQL function RAISEd (e.g. start > end)
    if (!table.ok) {
      showMessage(msgEl, table.data.message || "Failed to load data.", "error");
      clearTable();
      return;
    }

    lastRows = table.data.data;
    lastGroupBy = groupBy;
    renderTable(lastRows);
    updateStatCards(totals.ok ? totals.data.data : []);
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    clearTable();
  }
}

// Writes the table header row for the chosen view
function renderHead(groupBy) {
  const headers =
    groupBy === "none" ? DETAIL_HEADERS : [GROUP_NAMES[groupBy], ...GROUP_HEADERS];
  document.getElementById("summaryHead").innerHTML = headers
    .map((h) => `<th>${escapeHtml(h)}</th>`)
    .join("");
}

function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  const columns = lastGroupBy === "none" ? DETAIL_HEADERS.length : GROUP_HEADERS.length + 1;
  const unit = lastGroupBy === "none" ? "record" : "group";

  countEl.textContent = `${rows.length} ${unit}${rows.length !== 1 ? "s" : ""} found`;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="${columns}" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">🔍</div>
            <p>No records match your filter criteria.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows.map(lastGroupBy === "none" ? detailRow : groupRow).join("");
}

// One order line
function detailRow(row) {
  const statusClass =
    {
      COMPLETED: "status-completed",
      PACKING: "status-packing",
      CANCELLED: "status-cancelled",
    }[row.status] || "";

  return `
    <tr>
      <td><strong>#${row.orderId}</strong></td>
      <td>${shortDate(row.orderDatetime)}</td>
      <td>${escapeHtml(row.customerName)}</td>
      <td>${row.gender === "M" ? "Male" : row.gender === "F" ? "Female" : "–"}</td>
      <td>${escapeHtml(row.productName)}</td>
      <td>
        <span class="status-badge" style="background:#e8f4fd;color:#1b6ca8;">
          ${escapeHtml(row.productType) || "–"}
        </span>
      </td>
      <td>${row.quantity}</td>
      <td>${money(row.unitPrice)}</td>
      <td><strong>${money(row.totalAmount)}</strong></td>
      <td><span class="status-badge ${statusClass}">${escapeHtml(row.status)}</span></td>
    </tr>`;
}

// One group (product, age group, month ...)
function groupRow(row) {
  return `
    <tr>
      <td><strong>${escapeHtml(row.groupLabel)}</strong></td>
      <td>${row.orderCount}</td>
      <td>${row.customerCount}</td>
      <td>${row.quantity}</td>
      <td><strong>${money(row.totalAmount)}</strong></td>
      <td>${money(row.avgOrderValue)}</td>
      <td>${shortDate(row.orderDatetime)}</td>
    </tr>`;
}

// rows = the single "all" summary row (or [] when nothing matched the filters)
function updateStatCards(rows) {
  const t = rows[0] || {};

  document.getElementById("statTotalOrders").textContent = t.orderCount ?? 0;
  document.getElementById("statTotalRevenue").textContent = money(t.totalAmount ?? 0);
  document.getElementById("statTotalCustomers").textContent = t.customerCount ?? 0;
  document.getElementById("statAvgOrder").textContent = money(t.avgOrderValue ?? 0);
}

function showLoadingRows(columns) {
  const tbody = document.getElementById("summaryTableBody");
  document.getElementById("resultCount").textContent = "Loading...";

  tbody.innerHTML = Array(6)
    .fill(0)
    .map(
      () => `
    <tr class="loading-row">
      ${Array(columns)
        .fill(0)
        .map(() => `<td><div class="loading-cell" style="width:${60 + Math.random() * 40}%"></div></td>`)
        .join("")}
    </tr>`,
    )
    .join("");
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  lastRows = [];
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  // Reset stat cards
  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
    .forEach((id) => {
      document.getElementById(id).textContent = "–";
    });
}

function resetFilters() {
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";
  document.getElementById("productCategory").value = "";
  document.getElementById("ageGroup").value = "";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";
  document.getElementById("groupBy").value = "none";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("sortDir").value = "desc";

  renderHead("none");
  clearTable();
  document.getElementById("message").className = "message hidden";
}

// Wraps a value in quotes when it contains a comma, quote or line break
function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Downloads the rows currently shown as a CSV file (plain numbers, no "S$")
function exportCSV() {
  if (lastRows.length === 0) {
    alert("No data to export. Please search first.");
    return;
  }

  let header;
  let lines;
  if (lastGroupBy === "none") {
    header = DETAIL_HEADERS;
    lines = lastRows.map((r) => [
      r.orderId, shortDate(r.orderDatetime), r.customerName,
      r.gender === "M" ? "Male" : r.gender === "F" ? "Female" : "",
      r.productName, r.productType, r.quantity, r.unitPrice, r.totalAmount, r.status,
    ]);
  } else {
    header = [GROUP_NAMES[lastGroupBy], ...GROUP_HEADERS];
    lines = lastRows.map((r) => [
      r.groupLabel, r.orderCount, r.customerCount, r.quantity,
      r.totalAmount, r.avgOrderValue, shortDate(r.orderDatetime),
    ]);
  }

  const csv = [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n");

  // The leading ﻿ makes Excel read the file as UTF-8
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `sales_order_summary_${formatDate(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
