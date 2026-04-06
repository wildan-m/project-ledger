const express = require('express');
const router = express.Router();
const db_ops = require('../database');

// ---------------------------------------------------------------------------
// GET /reports — analytics dashboard
// ---------------------------------------------------------------------------
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const stats = db_ops.getDashboardStats(db);
  const categoryBreakdown = db_ops.getSpendingByCategory(db);
  const monthlySpending = db_ops.getMonthlySpending(db);
  const projects = db_ops.getAllProjects(db);

  res.render('reports/dashboard', {
    title: 'Financial Dashboard',
    stats,
    categoryBreakdown,
    monthlySpending,
    projects,
  });
});

// ---------------------------------------------------------------------------
// GET /reports/export — download all expenses as CSV
// ---------------------------------------------------------------------------
router.get('/export', (req, res) => {
  const db = req.app.locals.db;
  const projectId = req.query.project_id || null;
  const expenses = db_ops.getExpensesForExport(db, projectId);

  // Build CSV content with proper escaping
  const headers = [
    'ID',
    'Project',
    'Client',
    'Category',
    'Amount',
    'Description',
    'Vendor',
    'Subcontractor',
    'Expense Date',
    'Created At',
  ];

  const csvRows = [headers.join(',')];

  for (const exp of expenses) {
    const row = [
      exp.id,
      escapeCSV(exp.project_name),
      escapeCSV(exp.client_name),
      escapeCSV(exp.category),
      exp.amount.toFixed(2),
      escapeCSV(exp.description),
      escapeCSV(exp.vendor),
      escapeCSV(exp.subcontractor_name),
      exp.expense_date,
      exp.created_at,
    ];
    csvRows.push(row.join(','));
  }

  const csv = csvRows.join('\n');
  const filename = projectId ? `expenses-project-${projectId}.csv` : 'expenses-all.csv';

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

/**
 * Escape a value for CSV output.
 * Wraps in double-quotes if the value contains commas, quotes, or newlines.
 */
function escapeCSV(value) {
  if (value == null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

module.exports = router;
