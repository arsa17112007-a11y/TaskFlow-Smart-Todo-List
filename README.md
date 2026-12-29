# TaskFlow — Full-Stack Smart Productivity Dashboard

TaskFlow is a modern, responsive full-stack SaaS task management dashboard built with **HTML5**, **CSS3**, **Vanilla JavaScript**, and **Chart.js** on the frontend, powered by a **Python Flask** REST API and **SQLite** database on the backend.

---

## Project Overview

TaskFlow combines a clean, collapsible SaaS dashboard with real-time analytics and persistent SQLite storage. The frontend communicates with the Flask REST API via the `fetch()` API, displaying loading states, user-friendly error banners with retry support, and live Chart.js visualizations computed from actual database records.

---

## Features

### SaaS Dashboard & Analytics
- **Collapsible Sidebar Navigation**: Switch seamlessly between **Dashboard**, **All Tasks**, **My Day**, **Upcoming Tasks**, **Completed Tasks**, **Categories**, and **Settings**, with a desktop collapse toggle and a responsive mobile drawer.
- **5 Dynamic Summary Cards**: Live counts for **Total Tasks**, **Completed**, **Pending**, **Overdue**, and **Completion Percentage** with an animated progress bar.
- **4 Real-Data Chart.js Visualizations**:
  - **Weekly Task Completion** (last 7 days bar chart)
  - **Completed vs Pending** (doughnut chart)
  - **Tasks by Priority** (bar chart)
  - **Tasks by Category** (doughnut chart)
- **Focused Insight Panels**: Quick-view sections for **Today's Tasks**, **Upcoming Deadlines**, **High-Priority Tasks**, and **Recently Completed**.

### Full-Stack & Task Management
- **Add, Edit & Delete Tasks**: Create tasks with priority (`High`, `Medium`, `Low`), category (`Work`, `Personal`, `Study`, `Health`, `Finance`, `General`), and optional due date; edit via modal dialog; delete with confirmation.
- **Search, Filter & Sort**: Live search by title/category, status tabs (`All`, `Active`, `Completed`), priority and category filters, and sorting by newest, due date, or priority.
- **Due Date Awareness**: Highlights **Due Today** and **Overdue** pending tasks.
- **Dark & Light Mode**: Respects OS preference and persists manual theme overrides in `localStorage` without flash of unstyled content (FOUC), with theme-aware Chart.js styling.
- **Settings & Data Export**: Switch theme modes (`System Default`, `Light`, `Dark`), export tasks as JSON, or clear completed tasks.

---

## Technologies Used

- **Frontend**: HTML5 (semantic landmarks, `<dialog>`, `<search>`, `popover="manual"`), CSS3 (`light-dark()`, Grid, Flexbox, responsive media queries), Vanilla JavaScript (ES6+ `fetch`, `Intl.DateTimeFormat`), Chart.js 4.
- **Backend**: Python 3.12+, Flask 3.x, SQLite (`sqlite3` standard library).
- **Testing**: Python `unittest` (`test_api.py`) + end-to-end browser verification.

---

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Retrieve all tasks ordered by newest first | `200` |
| `POST` | `/api/tasks` | Create a new task (validates title, priority, category, dueDate) | `201`, `400` |
| `PUT` | `/api/tasks/:id` | Update task fields or toggle `completed` status (`completedAt`) | `200`, `400`, `404` |
| `DELETE` | `/api/tasks/:id` | Delete a task by ID | `200`, `404` |
| `GET` | `/api/analytics` | Retrieve live summary metrics, 7-day completion, priority & category breakdowns | `200` |

---

## Project Structure

```text
TaskFlow/
├── app.py              # Flask REST API, analytics endpoint, SQLite setup, static serving
├── test_api.py         # Automated API & analytics unit/integration tests
├── requirements.txt    # Python dependencies (Flask)
├── index.html          # SaaS dashboard layout, sidebar, modals, loading & error states
├── style.css           # Responsive SaaS styling, light/dark theme tokens, animations
├── script.js           # Fetch API client, Chart.js rendering, multi-view navigation
└── README.md           # Project documentation
```

---

## Setup & Running Locally

### Prerequisites
- Python 3.10 or higher

### Installation & Startup

1. **Clone or open the project directory**:
   ```bash
   cd TaskFlow
   ```

2. **Create and activate a virtual environment**:
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux**:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask server**:
   ```bash
   python app.py
   ```
   Open **http://127.0.0.1:5000** in Google Chrome. The SQLite database (`taskflow.db`) is created automatically on first run.

### Running API Tests
```bash
python -m unittest test_api.py -v
```
