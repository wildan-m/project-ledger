# ProjectLedger

A freelance project expense tracker built with Node.js. Manage client projects, log expenses with receipt uploads, track budgets with subcontractor breakdowns, and export financial reports as CSV.

## Features

- **Project Management** — Create and manage projects with client details, budgets, and descriptions. Mark projects as approved with a digital approval timestamp.
- **Expense Tracking** — Log expenses by category with amounts, vendor info, notes, and dates. Assign expenses to specific subcontractors for granular tracking.
- **Receipt Uploads** — Attach receipt images (JPG, PNG, GIF, WebP) or PDFs to any expense. Files are stored locally and served directly from the application.
- **Subcontractor Budget Allocation** — Add subcontractors to projects with individual budget allocations. Track spending per subcontractor against their allocated amounts.
- **Budget Monitoring** — Real-time budget vs. actual spending with visual progress bars. Color-coded warnings when approaching or exceeding budget limits.
- **Financial Dashboard** — Aggregated view of all projects with total budget, total spent, and remaining funds. Category-level breakdowns and monthly spending trends.
- **CSV Export** — Download all expenses as a CSV file, or filter by project. Properly formatted with escaped fields for direct import into spreadsheets or accounting software.

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express
- **Database:** SQLite via better-sqlite3
- **File Uploads:** Multer
- **Templates:** EJS (server-rendered)
- **Styling:** Custom CSS (no framework dependency)

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm

### Installation

```bash
git clone https://github.com/wilfriedago/project-ledger.git
cd project-ledger
npm install
```

### Running

```bash
npm start
```

The application starts at [http://localhost:3000](http://localhost:3000). On first launch, the database is created automatically in `data/projectledger.db` and populated with starter data so you can explore the interface immediately.

To run with auto-reload during development:

```bash
npm run dev
```

### Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT`   | `3000`  | HTTP server port |

## Project Structure

```
src/
  app.js              Express server setup, middleware, route mounting
  database.js         SQLite schema, CRUD operations, analytics queries
  routes/
    projects.js       Project CRUD, approval workflow
    expenses.js       Expense creation with Multer receipt upload
    subcontractors.js Subcontractor management
    reports.js        Dashboard analytics, CSV export
views/
  partials/
    header.ejs        Shared page header and navigation
    footer.ejs        Shared page footer
  projects/
    index.ejs         Project listing with budget progress bars
    show.ejs          Project detail — expenses, subcontractors, approval
    new.ejs           Create project form
    edit.ejs          Edit project form
  expenses/
    new.ejs           Add expense form with receipt upload
  reports/
    dashboard.ejs     Financial analytics dashboard
public/
  style.css           Application stylesheet
uploads/              Receipt image storage
```

## License

MIT
