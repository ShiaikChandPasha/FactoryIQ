# FactoryIQ

Local Nexgile manufacturing portal prototype built with React, Vite, Python's standard-library HTTP server, and SQLite.

## Start locally

Requires Node.js 20.19+ or 22.12+ and Python 3.10+.

Run in this project folder:

```powershell
npm install
python server.py
```

Leave the Python terminal running. In a second terminal in the same folder:

```powershell
npm run dev
```

Open **http://127.0.0.1:5173**. API: http://127.0.0.1:8000/api/health.
Both processes bind to loopback for local use. Stop either with Ctrl+C in its terminal.

## Implemented

- Overview with calculated program-health metrics, production completion by site, alerts, and activity history.
- Programs/projects, production work orders, quality issues, inventory, service requests, and document metadata.
- Create and edit records with server-side validation, persistent SQLite storage, and change history.
- Site and status filters, sorting by name/date/newest, text search within each module, CSV export of filtered records.
- Workspace-wide search (Ctrl+K), keyboard dismissal, and modal keyboard focus handling.
- Module-specific statuses and automatic inventory stock-status calculation.
- Responsive layout, notification panel, empty/error states, and getting-started help.

Demo records seed only when the database is empty. User changes live in `data/factoryiq.db`, which is excluded from Git. Back up this file to preserve your data. No cloud credentials are required.

## Checks

```powershell
python -m unittest test_server.py -v
npm run build
npm run format:check
```

The API tests use an isolated temporary database and leave demo data unchanged.

## Scope and limitations

This is a local demonstration, not a production deployment. The displayed administrator profile is illustrative. Authentication, role-based/customer access restrictions, real ERP/MES/PLM/QMS/WMS integrations, file attachments and document version storage, CAD viewers, detailed workflow approvals, email notifications, scheduled reporting, and PDF/Excel exports are not implemented. Document entries are metadata only. The activity log records creation and update messages, not full version snapshots. Dashboard counts derive from stored demo records; they do not represent live manufacturing telemetry. Fonts fall back to installed system fonts if Google Fonts is unavailable.

No repository push or cloud deployment is required to run the app.

## Design references

The original interface uses a restrained green palette, a persistent navigation rail, grouped metric cards, and consistent table tools. References consulted:

- [IBM Carbon: data tables](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines)
- [Material Design: canonical layouts](https://m3.material.io/foundations/layout/canonical-layouts)

Browser-verified flows: create a project, update progress, reload and find the saved project, export CSV, search across modules, filter by site, sort programs, and navigate every module. Desktop (1440px) and mobile (390px) layouts were inspected. A sample `Pilot assembly validation` project is retained to demonstrate the verified workflow.
