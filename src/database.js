const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'projectledger.db');

/**
 * Initialize the database connection and create tables if they don't exist.
 * Uses WAL mode for better concurrent read performance.
 */
function getDatabase() {
  const fs = require('fs');
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Projects table: each project belongs to a client and has a total budget
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_email TEXT,
      description TEXT,
      budget REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      approved_at TEXT,
      approved_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Subcontractors table: budget allocations per project
  db.exec(`
    CREATE TABLE IF NOT EXISTS subcontractors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      role TEXT,
      allocated_budget REAL NOT NULL DEFAULT 0,
      email TEXT,
      phone TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // Expenses table: individual expense line items tied to a project
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      subcontractor_id INTEGER,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      vendor TEXT,
      receipt_path TEXT,
      expense_date TEXT NOT NULL DEFAULT (date('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (subcontractor_id) REFERENCES subcontractors(id) ON DELETE SET NULL
    )
  `);

  return db;
}

// ---------------------------------------------------------------------------
// Project operations
// ---------------------------------------------------------------------------

/** Retrieve all projects ordered by most recent first */
function getAllProjects(db) {
  return db.prepare(`
    SELECT p.*,
           COALESCE(SUM(e.amount), 0) AS total_spent
    FROM projects p
    LEFT JOIN expenses e ON e.project_id = p.id
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `).all();
}

/** Get a single project by ID with aggregated spending */
function getProjectById(db, id) {
  return db.prepare(`
    SELECT p.*,
           COALESCE(SUM(e.amount), 0) AS total_spent
    FROM projects p
    LEFT JOIN expenses e ON e.project_id = p.id
    WHERE p.id = ?
    GROUP BY p.id
  `).get(id);
}

/** Create a new project and return the inserted row */
function createProject(db, data) {
  const stmt = db.prepare(`
    INSERT INTO projects (name, client_name, client_email, description, budget)
    VALUES (@name, @client_name, @client_email, @description, @budget)
  `);
  const info = stmt.run(data);
  return getProjectById(db, info.lastInsertRowid);
}

/** Update an existing project */
function updateProject(db, id, data) {
  db.prepare(`
    UPDATE projects
    SET name = @name,
        client_name = @client_name,
        client_email = @client_email,
        description = @description,
        budget = @budget,
        updated_at = datetime('now')
    WHERE id = @id
  `).run({ ...data, id });
  return getProjectById(db, id);
}

/** Mark a project as approved with an approver name and timestamp */
function approveProject(db, id, approvedBy) {
  db.prepare(`
    UPDATE projects
    SET status = 'approved',
        approved_at = datetime('now'),
        approved_by = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(approvedBy, id);
  return getProjectById(db, id);
}

/** Delete a project (cascades to subcontractors and expenses) */
function deleteProject(db, id) {
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

// ---------------------------------------------------------------------------
// Subcontractor operations
// ---------------------------------------------------------------------------

/** Get all subcontractors for a project, with their total spend */
function getSubcontractorsByProject(db, projectId) {
  return db.prepare(`
    SELECT s.*,
           COALESCE(SUM(e.amount), 0) AS total_spent
    FROM subcontractors s
    LEFT JOIN expenses e ON e.subcontractor_id = s.id
    WHERE s.project_id = ?
    GROUP BY s.id
    ORDER BY s.name ASC
  `).all(projectId);
}

/** Get a single subcontractor by ID */
function getSubcontractorById(db, id) {
  return db.prepare(`
    SELECT s.*,
           COALESCE(SUM(e.amount), 0) AS total_spent
    FROM subcontractors s
    LEFT JOIN expenses e ON e.subcontractor_id = s.id
    WHERE s.id = ?
    GROUP BY s.id
  `).get(id);
}

/** Add a new subcontractor to a project */
function createSubcontractor(db, data) {
  const stmt = db.prepare(`
    INSERT INTO subcontractors (project_id, name, role, allocated_budget, email, phone)
    VALUES (@project_id, @name, @role, @allocated_budget, @email, @phone)
  `);
  const info = stmt.run(data);
  return getSubcontractorById(db, info.lastInsertRowid);
}

/** Update a subcontractor */
function updateSubcontractor(db, id, data) {
  db.prepare(`
    UPDATE subcontractors
    SET name = @name,
        role = @role,
        allocated_budget = @allocated_budget,
        email = @email,
        phone = @phone
    WHERE id = @id
  `).run({ ...data, id });
  return getSubcontractorById(db, id);
}

/** Remove a subcontractor */
function deleteSubcontractor(db, id) {
  db.prepare('DELETE FROM subcontractors WHERE id = ?').run(id);
}

// ---------------------------------------------------------------------------
// Expense operations
// ---------------------------------------------------------------------------

/** Get all expenses for a project, including subcontractor name */
function getExpensesByProject(db, projectId) {
  return db.prepare(`
    SELECT e.*, s.name AS subcontractor_name
    FROM expenses e
    LEFT JOIN subcontractors s ON e.subcontractor_id = s.id
    WHERE e.project_id = ?
    ORDER BY e.expense_date DESC, e.created_at DESC
  `).all(projectId);
}

/** Get a single expense by ID */
function getExpenseById(db, id) {
  return db.prepare(`
    SELECT e.*, s.name AS subcontractor_name
    FROM expenses e
    LEFT JOIN subcontractors s ON e.subcontractor_id = s.id
    WHERE e.id = ?
  `).get(id);
}

/** Create a new expense entry */
function createExpense(db, data) {
  const stmt = db.prepare(`
    INSERT INTO expenses (project_id, subcontractor_id, category, amount, description, vendor, receipt_path, expense_date)
    VALUES (@project_id, @subcontractor_id, @category, @amount, @description, @vendor, @receipt_path, @expense_date)
  `);
  const info = stmt.run({
    ...data,
    subcontractor_id: data.subcontractor_id || null,
    receipt_path: data.receipt_path || null,
  });
  return getExpenseById(db, info.lastInsertRowid);
}

/** Delete an expense and clean up its receipt file */
function deleteExpense(db, id) {
  const expense = getExpenseById(db, id);
  if (expense && expense.receipt_path) {
    const fs = require('fs');
    const fullPath = path.join(__dirname, '..', expense.receipt_path);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
}

// ---------------------------------------------------------------------------
// Analytics / reporting queries
// ---------------------------------------------------------------------------

/** Aggregate spending by category across all projects or a single project */
function getSpendingByCategory(db, projectId) {
  const where = projectId ? 'WHERE e.project_id = ?' : '';
  const params = projectId ? [projectId] : [];
  return db.prepare(`
    SELECT e.category,
           SUM(e.amount) AS total,
           COUNT(*) AS count
    FROM expenses e
    ${where}
    GROUP BY e.category
    ORDER BY total DESC
  `).all(...params);
}

/** Monthly spending trend for a project or all projects */
function getMonthlySpending(db, projectId) {
  const where = projectId ? 'WHERE e.project_id = ?' : '';
  const params = projectId ? [projectId] : [];
  return db.prepare(`
    SELECT strftime('%Y-%m', e.expense_date) AS month,
           SUM(e.amount) AS total
    FROM expenses e
    ${where}
    GROUP BY month
    ORDER BY month ASC
  `).all(...params);
}

/** Summary statistics for the dashboard */
function getDashboardStats(db) {
  const projects = db.prepare('SELECT COUNT(*) AS count FROM projects').get();
  const activeProjects = db.prepare("SELECT COUNT(*) AS count FROM projects WHERE status = 'active'").get();
  const totalBudget = db.prepare('SELECT COALESCE(SUM(budget), 0) AS total FROM projects').get();
  const totalSpent = db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM expenses').get();
  const expenseCount = db.prepare('SELECT COUNT(*) AS count FROM expenses').get();

  return {
    projectCount: projects.count,
    activeProjectCount: activeProjects.count,
    totalBudget: totalBudget.total,
    totalSpent: totalSpent.total,
    expenseCount: expenseCount.count,
    budgetRemaining: totalBudget.total - totalSpent.total,
  };
}

/** Get all expenses (optionally filtered by project) for CSV export */
function getExpensesForExport(db, projectId) {
  const where = projectId ? 'WHERE e.project_id = ?' : '';
  const params = projectId ? [projectId] : [];
  return db.prepare(`
    SELECT e.id,
           p.name AS project_name,
           p.client_name,
           e.category,
           e.amount,
           e.description,
           e.vendor,
           COALESCE(s.name, '') AS subcontractor_name,
           e.expense_date,
           e.created_at
    FROM expenses e
    JOIN projects p ON e.project_id = p.id
    LEFT JOIN subcontractors s ON e.subcontractor_id = s.id
    ${where}
    ORDER BY e.expense_date DESC
  `).all(...params);
}

// ---------------------------------------------------------------------------
// Seed data — populates the database with realistic starter records
// ---------------------------------------------------------------------------

function seedDatabase(db) {
  const projectCount = db.prepare('SELECT COUNT(*) AS count FROM projects').get();
  if (projectCount.count > 0) return; // Already seeded

  // Create projects
  const proj1 = createProject(db, {
    name: 'Greenfield Mobile App',
    client_name: 'Northstar Ventures',
    client_email: 'projects@northstarventures.io',
    description: 'Full-stack mobile application for inventory management with barcode scanning, real-time sync, and offline support.',
    budget: 42000,
  });

  const proj2 = createProject(db, {
    name: 'E-Commerce Platform Rebuild',
    client_name: 'Bloom & Branch Co.',
    client_email: 'tech@bloomandbranch.com',
    description: 'Complete rebuild of legacy e-commerce storefront to a modern headless architecture with improved checkout flow.',
    budget: 68000,
  });

  const proj3 = createProject(db, {
    name: 'Internal HR Portal',
    client_name: 'Cascade Financial Group',
    client_email: 'ops@cascadefinancial.com',
    description: 'Employee self-service portal for time-off requests, pay stubs, and benefits enrollment.',
    budget: 25000,
  });

  // Subcontractors for project 1
  const sub1a = createSubcontractor(db, {
    project_id: proj1.id,
    name: 'Maria Chen',
    role: 'UI/UX Designer',
    allocated_budget: 8000,
    email: 'maria@designstudio.co',
    phone: '(415) 555-0142',
  });

  const sub1b = createSubcontractor(db, {
    project_id: proj1.id,
    name: 'Jake Morrison',
    role: 'Backend Developer',
    allocated_budget: 15000,
    email: 'jake@morrisondev.com',
    phone: '(503) 555-0198',
  });

  // Subcontractors for project 2
  const sub2a = createSubcontractor(db, {
    project_id: proj2.id,
    name: 'Aisha Patel',
    role: 'Frontend Engineer',
    allocated_budget: 22000,
    email: 'aisha@webcraft.dev',
    phone: '(212) 555-0167',
  });

  const sub2b = createSubcontractor(db, {
    project_id: proj2.id,
    name: 'Tom Nguyen',
    role: 'DevOps & Infrastructure',
    allocated_budget: 12000,
    email: 'tom@cloudops.io',
    phone: '(512) 555-0134',
  });

  // Subcontractors for project 3
  createSubcontractor(db, {
    project_id: proj3.id,
    name: 'Rachel Kim',
    role: 'Full-Stack Developer',
    allocated_budget: 18000,
    email: 'rachel@devpartners.com',
    phone: '(206) 555-0189',
  });

  // Expenses for project 1
  createExpense(db, {
    project_id: proj1.id,
    subcontractor_id: sub1a.id,
    category: 'Design',
    amount: 3200,
    description: 'Wireframes and high-fidelity mockups for all app screens',
    vendor: 'Maria Chen Design',
    expense_date: '2026-01-15',
  });

  createExpense(db, {
    project_id: proj1.id,
    subcontractor_id: sub1b.id,
    category: 'Development',
    amount: 7500,
    description: 'API development — user auth, inventory CRUD, barcode endpoints',
    vendor: 'Morrison Dev LLC',
    expense_date: '2026-02-01',
  });

  createExpense(db, {
    project_id: proj1.id,
    subcontractor_id: null,
    category: 'Software & Licenses',
    amount: 450,
    description: 'Annual Figma team license and CodePush subscription',
    vendor: 'Figma Inc.',
    expense_date: '2026-01-10',
  });

  createExpense(db, {
    project_id: proj1.id,
    subcontractor_id: sub1b.id,
    category: 'Infrastructure',
    amount: 280,
    description: 'AWS staging environment — EC2, RDS, S3 for three months',
    vendor: 'Amazon Web Services',
    expense_date: '2026-02-15',
  });

  // Expenses for project 2
  createExpense(db, {
    project_id: proj2.id,
    subcontractor_id: sub2a.id,
    category: 'Development',
    amount: 11000,
    description: 'Next.js storefront implementation with product pages and cart',
    vendor: 'WebCraft Dev',
    expense_date: '2026-01-20',
  });

  createExpense(db, {
    project_id: proj2.id,
    subcontractor_id: sub2b.id,
    category: 'Infrastructure',
    amount: 4800,
    description: 'Kubernetes cluster setup, CI/CD pipeline, monitoring stack',
    vendor: 'CloudOps Solutions',
    expense_date: '2026-02-10',
  });

  createExpense(db, {
    project_id: proj2.id,
    subcontractor_id: null,
    category: 'Software & Licenses',
    amount: 1200,
    description: 'Stripe payment gateway integration fees and Algolia search',
    vendor: 'Various',
    expense_date: '2026-02-20',
  });

  createExpense(db, {
    project_id: proj2.id,
    subcontractor_id: sub2a.id,
    category: 'Development',
    amount: 6500,
    description: 'Checkout flow redesign, payment integration, order confirmation',
    vendor: 'WebCraft Dev',
    expense_date: '2026-03-05',
  });

  // Expenses for project 3
  createExpense(db, {
    project_id: proj3.id,
    subcontractor_id: null,
    category: 'Development',
    amount: 9000,
    description: 'Employee portal core: authentication, dashboard, time-off module',
    vendor: 'Dev Partners Inc.',
    expense_date: '2026-02-01',
  });

  createExpense(db, {
    project_id: proj3.id,
    subcontractor_id: null,
    category: 'Design',
    amount: 2400,
    description: 'UI component library and responsive layout design',
    vendor: 'Dev Partners Inc.',
    expense_date: '2026-01-25',
  });

  console.log('Database seeded with initial data.');
}

module.exports = {
  getDatabase,
  getAllProjects,
  getProjectById,
  createProject,
  updateProject,
  approveProject,
  deleteProject,
  getSubcontractorsByProject,
  getSubcontractorById,
  createSubcontractor,
  updateSubcontractor,
  deleteSubcontractor,
  getExpensesByProject,
  getExpenseById,
  createExpense,
  deleteExpense,
  getSpendingByCategory,
  getMonthlySpending,
  getDashboardStats,
  getExpensesForExport,
  seedDatabase,
};
