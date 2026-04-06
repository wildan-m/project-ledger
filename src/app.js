const express = require('express');
const path = require('path');
const { getDatabase, seedDatabase } = require('./database');

const projectRoutes = require('./routes/projects');
const expenseRoutes = require('./routes/expenses');
const subcontractorRoutes = require('./routes/subcontractors');
const reportRoutes = require('./routes/reports');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Database initialization
// ---------------------------------------------------------------------------
const db = getDatabase();
seedDatabase(db);

// Make the database available to all route handlers
app.locals.db = db;

// ---------------------------------------------------------------------------
// View engine and middleware
// ---------------------------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Serve static assets (CSS, client-side JS)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Serve uploaded receipt images at /uploads/*
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Flash-style messages via query params (lightweight, no session dependency)
app.use((req, res, next) => {
  res.locals.flash = req.query.msg || null;
  res.locals.flashType = req.query.msgType || 'success';
  next();
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.get('/', (_req, res) => res.redirect('/projects'));

app.use('/projects', projectRoutes);
app.use('/expenses', expenseRoutes);
app.use('/subcontractors', subcontractorRoutes);
app.use('/reports', reportRoutes);

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you requested could not be found.',
    status: 404,
  });
});

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).render('error', {
    title: 'Server Error',
    message: 'An unexpected error occurred. Please try again later.',
    status: 500,
  });
});

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`ProjectLedger running at http://localhost:${PORT}`);
});

module.exports = app;
