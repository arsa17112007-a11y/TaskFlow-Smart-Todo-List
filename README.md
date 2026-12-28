# TaskFlow — Full-Stack Smart To-Do List Application

TaskFlow is a modern, responsive full-stack task management dashboard built with **HTML5**, **CSS3**, and **Vanilla JavaScript** on the frontend, powered by a **Python Flask** REST API and **SQLite** database on the backend.

---

## Project Overview

TaskFlow combines a clean, accessible productivity UI with persistent server-side storage. The frontend communicates with the Flask REST API using the browser's `fetch()` API, displaying loading states during network requests and user-friendly error handling if the server is unavailable.

---

## Features

### Full-Stack & Backend Features
- **Flask REST API**: Clean JSON endpoints (`GET`, `POST`, `PUT`, `DELETE`) for task management.
- **SQLite Persistence**: Stores tasks reliably in a local `taskflow.db` SQLite database using parameterized queries.
- **Server-Side Validation & Error Handling**: Validates required fields, title length, allowed priority/category values, and `YYYY-MM-DD` due dates, returning structured `400` / `404` / `500` JSON responses.
- **Loading & Error UI States**: Displays a loading spinner while fetching tasks, disables action buttons during in-flight requests, and surfaces a retry banner or toast notification on errors.

### Frontend & Productivity Features
- **Add, Edit & Delete Tasks**: Create tasks with priority (`High`, `Medium`, `Low`), category (`Work`, `Personal`, `Study`, `Health`, `Finance`, `General`), and optional due date; edit via modal dialog; delete with confirmation.
- **Live Dashboard & Progress Bar**: Real-time counts for Total, Pending, Completed, and High Priority tasks, plus a completion percentage bar.
- **Search, Filter & Sort**: Live search by title/category, status tabs (`All`, `Active`, `Completed`), category filter, and sorting by newest, priority, or due date.
- **Due Date Awareness**: Highlights **Due Today** and **Overdue** pending tasks.
- **Dark & Light Mode**: Respects OS preference and persists manual theme overrides in `localStorage` without flash of unstyled content (FOUC).

---

## Technologies Used

- **Frontend**: HTML5 (semantic landmarks, `<dialog>`, `popover="manual"`), CSS3 (`light-dark()`, Grid, Flexbox, responsive media queries), Vanilla JavaScript (ES6+ `fetch`, `Intl.DateTimeFormat`).
- **Backend**: Python 3.12+, Flask 3.x, SQLite (`sqlite3` standard library).
- **Testing**: Python `unittest` (`test_api.py`) + browser end-to-end verification.

---

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Retrieve all tasks ordered by newest first | `200` |
| `POST` | `/api/tasks` | Create a new task (validates title, priority, category, dueDate) | `201`, `400` |
| `PUT` | `/api/tasks/:id` | Update task fields or toggle `completed` status | `200`, `400`, `404` |
| `DELETE` | `/api/tasks/:id` | Delete a task by ID | `200`, `404` |

---

## Project Structure

```text
TaskFlow/
├── app.py              # Flask REST API, SQLite setup, and static frontend serving
├── test_api.py         # Automated API unit/integration tests
├── requirements.txt    # Python dependencies (Flask)
├── index.html          # Semantic HTML5 structure, modals, loading & error states
├── style.css           # Responsive styling, light/dark theme tokens, animations
├── script.js           # Fetch API client, state management, validation, UI rendering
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
