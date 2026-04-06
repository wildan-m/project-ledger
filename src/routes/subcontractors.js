const express = require('express');
const router = express.Router();
const db_ops = require('../database');

// ---------------------------------------------------------------------------
// POST /subcontractors — add a subcontractor to a project
// ---------------------------------------------------------------------------
router.post('/', (req, res) => {
  const db = req.app.locals.db;
  const { project_id, name, role, allocated_budget, email, phone } = req.body;

  if (!project_id || !name) {
    return res.redirect(`/projects/${project_id || ''}?msg=Subcontractor name is required&msgType=error`);
  }

  db_ops.createSubcontractor(db, {
    project_id: parseInt(project_id, 10),
    name,
    role: role || '',
    allocated_budget: parseFloat(allocated_budget) || 0,
    email: email || '',
    phone: phone || '',
  });

  res.redirect(`/projects/${project_id}?msg=Subcontractor added`);
});

// ---------------------------------------------------------------------------
// POST /subcontractors/:id — update a subcontractor
// ---------------------------------------------------------------------------
router.post('/:id', (req, res) => {
  const db = req.app.locals.db;
  const sub = db_ops.getSubcontractorById(db, req.params.id);

  if (!sub) {
    return res.redirect('/projects?msg=Subcontractor not found&msgType=error');
  }

  const { name, role, allocated_budget, email, phone } = req.body;

  db_ops.updateSubcontractor(db, req.params.id, {
    name: name || sub.name,
    role: role || '',
    allocated_budget: parseFloat(allocated_budget) || 0,
    email: email || '',
    phone: phone || '',
  });

  res.redirect(`/projects/${sub.project_id}?msg=Subcontractor updated`);
});

// ---------------------------------------------------------------------------
// POST /subcontractors/:id/delete — remove a subcontractor
// ---------------------------------------------------------------------------
router.post('/:id/delete', (req, res) => {
  const db = req.app.locals.db;
  const sub = db_ops.getSubcontractorById(db, req.params.id);

  if (!sub) {
    return res.redirect('/projects?msg=Subcontractor not found&msgType=error');
  }

  const projectId = sub.project_id;
  db_ops.deleteSubcontractor(db, req.params.id);
  res.redirect(`/projects/${projectId}?msg=Subcontractor removed`);
});

module.exports = router;
