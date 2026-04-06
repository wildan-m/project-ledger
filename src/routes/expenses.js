const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const db_ops = require('../database');

// ---------------------------------------------------------------------------
// Multer configuration for receipt image uploads
// ---------------------------------------------------------------------------
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(__dirname, '..', '..', 'uploads'));
  },
  filename: (_req, file, cb) => {
    // Prefix with timestamp to avoid collisions
    const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`;
    cb(null, uniqueName);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp|pdf/;
  const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
  const mimeOk = allowed.test(file.mimetype);
  cb(null, extOk && mimeOk);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
});

// ---------------------------------------------------------------------------
// GET /expenses/new?project_id=:id — render the "add expense" form
// ---------------------------------------------------------------------------
router.get('/new', (req, res) => {
  const db = req.app.locals.db;
  const projectId = req.query.project_id;

  if (!projectId) {
    return res.redirect('/projects?msg=Select a project first&msgType=error');
  }

  const project = db_ops.getProjectById(db, projectId);
  if (!project) {
    return res.redirect('/projects?msg=Project not found&msgType=error');
  }

  const subcontractors = db_ops.getSubcontractorsByProject(db, projectId);

  res.render('expenses/new', {
    title: `Add Expense — ${project.name}`,
    project,
    subcontractors,
    categories: [
      'Development',
      'Design',
      'Infrastructure',
      'Software & Licenses',
      'Travel',
      'Office Supplies',
      'Marketing',
      'Legal & Compliance',
      'Consulting',
      'Miscellaneous',
    ],
  });
});

// ---------------------------------------------------------------------------
// POST /expenses — create an expense (with optional receipt upload)
// ---------------------------------------------------------------------------
router.post('/', upload.single('receipt'), (req, res) => {
  const db = req.app.locals.db;
  const { project_id, subcontractor_id, category, amount, description, vendor, expense_date } = req.body;

  if (!project_id || !category || !amount) {
    return res.redirect(`/expenses/new?project_id=${project_id}&msg=Category and amount are required&msgType=error`);
  }

  const receiptPath = req.file ? `uploads/${req.file.filename}` : null;

  db_ops.createExpense(db, {
    project_id: parseInt(project_id, 10),
    subcontractor_id: subcontractor_id ? parseInt(subcontractor_id, 10) : null,
    category,
    amount: parseFloat(amount),
    description: description || '',
    vendor: vendor || '',
    receipt_path: receiptPath,
    expense_date: expense_date || new Date().toISOString().split('T')[0],
  });

  res.redirect(`/projects/${project_id}?msg=Expense added`);
});

// ---------------------------------------------------------------------------
// GET /expenses/:id/receipt — view the receipt image for an expense
// ---------------------------------------------------------------------------
router.get('/:id/receipt', (req, res) => {
  const db = req.app.locals.db;
  const expense = db_ops.getExpenseById(db, req.params.id);

  if (!expense || !expense.receipt_path) {
    return res.status(404).render('error', {
      title: 'Not Found',
      message: 'No receipt found for this expense.',
      status: 404,
    });
  }

  // Redirect to the static file URL
  res.redirect(`/${expense.receipt_path}`);
});

// ---------------------------------------------------------------------------
// POST /expenses/:id/delete — remove an expense
// ---------------------------------------------------------------------------
router.post('/:id/delete', (req, res) => {
  const db = req.app.locals.db;
  const expense = db_ops.getExpenseById(db, req.params.id);

  if (!expense) {
    return res.redirect('/projects?msg=Expense not found&msgType=error');
  }

  const projectId = expense.project_id;
  db_ops.deleteExpense(db, req.params.id);
  res.redirect(`/projects/${projectId}?msg=Expense deleted`);
});

module.exports = router;
