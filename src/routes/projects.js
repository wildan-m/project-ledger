const express = require('express');
const router = express.Router();
const db_ops = require('../database');

// ---------------------------------------------------------------------------
// GET /projects — list all projects
// ---------------------------------------------------------------------------
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const projects = db_ops.getAllProjects(db);
  res.render('projects/index', { title: 'Projects', projects });
});

// ---------------------------------------------------------------------------
// GET /projects/new — render the "create project" form
// ---------------------------------------------------------------------------
router.get('/new', (_req, res) => {
  res.render('projects/new', { title: 'New Project' });
});

// ---------------------------------------------------------------------------
// POST /projects — create a project
// ---------------------------------------------------------------------------
router.post('/', (req, res) => {
  const db = req.app.locals.db;
  const { name, client_name, client_email, description, budget } = req.body;

  if (!name || !client_name || !budget) {
    return res.redirect('/projects/new?msg=Name, client, and budget are required&msgType=error');
  }

  const project = db_ops.createProject(db, {
    name,
    client_name,
    client_email: client_email || '',
    description: description || '',
    budget: parseFloat(budget) || 0,
  });

  res.redirect(`/projects/${project.id}?msg=Project created successfully`);
});

// ---------------------------------------------------------------------------
// GET /projects/:id — project detail page
// ---------------------------------------------------------------------------
router.get('/:id', (req, res) => {
  const db = req.app.locals.db;
  const project = db_ops.getProjectById(db, req.params.id);

  if (!project) {
    return res.status(404).render('error', {
      title: 'Not Found',
      message: 'Project not found.',
      status: 404,
    });
  }

  const expenses = db_ops.getExpensesByProject(db, project.id);
  const subcontractors = db_ops.getSubcontractorsByProject(db, project.id);
  const categoryBreakdown = db_ops.getSpendingByCategory(db, project.id);

  res.render('projects/show', {
    title: project.name,
    project,
    expenses,
    subcontractors,
    categoryBreakdown,
  });
});

// ---------------------------------------------------------------------------
// GET /projects/:id/edit — render edit form
// ---------------------------------------------------------------------------
router.get('/:id/edit', (req, res) => {
  const db = req.app.locals.db;
  const project = db_ops.getProjectById(db, req.params.id);

  if (!project) {
    return res.status(404).render('error', {
      title: 'Not Found',
      message: 'Project not found.',
      status: 404,
    });
  }

  res.render('projects/edit', { title: `Edit ${project.name}`, project });
});

// ---------------------------------------------------------------------------
// POST /projects/:id — update a project
// ---------------------------------------------------------------------------
router.post('/:id', (req, res) => {
  const db = req.app.locals.db;
  const { name, client_name, client_email, description, budget } = req.body;

  db_ops.updateProject(db, req.params.id, {
    name,
    client_name,
    client_email: client_email || '',
    description: description || '',
    budget: parseFloat(budget) || 0,
  });

  res.redirect(`/projects/${req.params.id}?msg=Project updated`);
});

// ---------------------------------------------------------------------------
// POST /projects/:id/approve — digitally approve a project
// ---------------------------------------------------------------------------
router.post('/:id/approve', (req, res) => {
  const db = req.app.locals.db;
  const { approved_by } = req.body;

  if (!approved_by) {
    return res.redirect(`/projects/${req.params.id}?msg=Approver name is required&msgType=error`);
  }

  db_ops.approveProject(db, req.params.id, approved_by);
  res.redirect(`/projects/${req.params.id}?msg=Project approved successfully`);
});

// ---------------------------------------------------------------------------
// POST /projects/:id/delete — remove a project
// ---------------------------------------------------------------------------
router.post('/:id/delete', (req, res) => {
  const db = req.app.locals.db;
  db_ops.deleteProject(db, req.params.id);
  res.redirect('/projects?msg=Project deleted');
});

module.exports = router;
