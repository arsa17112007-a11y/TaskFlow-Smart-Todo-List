"""TaskFlow — Flask REST API & SQLite Backend.

Serves the TaskFlow SaaS dashboard frontend and provides RESTful CRUD
and analytics endpoints backed by a local SQLite database.
"""

from __future__ import annotations

import datetime
import os
import re
import sqlite3
import time
import uuid
from pathlib import Path
from typing import Any

from flask import Flask, g, jsonify, request, send_from_directory

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "taskflow.db"

ALLOWED_PRIORITIES = {"high", "medium", "low"}
ALLOWED_CATEGORIES = {"work", "personal", "study", "health", "finance", "general"}
CATEGORY_ORDER = ("work", "personal", "study", "health", "finance", "general")
PRIORITY_ORDER = ("high", "medium", "low")
DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAX_TITLE_LENGTH = 120


def create_app(db_path: str | Path | None = None) -> Flask:
    """Create and configure the Flask application."""
    app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")
    app.config["DATABASE"] = str(db_path or os.environ.get("TASKFLOW_DB_PATH", DEFAULT_DB_PATH))

    def get_db() -> sqlite3.Connection:
        if "db" not in g:
            conn = sqlite3.connect(app.config["DATABASE"])
            conn.row_factory = sqlite3.Row
            g.db = conn
        return g.db

    @app.teardown_appcontext
    def close_db(_exc: BaseException | None) -> None:
        db = g.pop("db", None)
        if db is not None:
            db.close()

    def init_db() -> None:
        conn = sqlite3.connect(app.config["DATABASE"])
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    priority TEXT NOT NULL DEFAULT 'medium',
                    category TEXT NOT NULL DEFAULT 'work',
                    due_date TEXT NOT NULL DEFAULT '',
                    completed INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    completed_at INTEGER DEFAULT NULL
                )
                """
            )
            # Safe migration for existing databases created before completed_at existed
            cols = {row[1] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()}
            if "completed_at" not in cols:
                conn.execute("ALTER TABLE tasks ADD COLUMN completed_at INTEGER DEFAULT NULL")
            conn.commit()
        finally:
            conn.close()

    init_db()

    def row_to_task(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "title": row["title"],
            "priority": row["priority"],
            "category": row["category"],
            "dueDate": row["due_date"],
            "completed": bool(row["completed"]),
            "createdAt": row["created_at"],
            "completedAt": row["completed_at"],
        }

    def validate_task_payload(payload: Any, *, partial: bool = False) -> tuple[dict[str, Any] | None, str | None]:
        if not isinstance(payload, dict):
            return None, "Request body must be a valid JSON object."

        cleaned: dict[str, Any] = {}

        if not partial or "title" in payload:
            raw_title = payload.get("title")
            if not isinstance(raw_title, str) or not raw_title.strip():
                return None, "Task title is required and cannot be empty."
            title = raw_title.strip()
            if len(title) > MAX_TITLE_LENGTH:
                return None, f"Task title must be {MAX_TITLE_LENGTH} characters or fewer."
            cleaned["title"] = title

        if not partial or "priority" in payload:
            priority = payload.get("priority", "medium")
            if not isinstance(priority, str) or priority not in ALLOWED_PRIORITIES:
                return None, "Priority must be one of: high, medium, low."
            cleaned["priority"] = priority

        if not partial or "category" in payload:
            category = payload.get("category", "work")
            if not isinstance(category, str) or category not in ALLOWED_CATEGORIES:
                return None, "Invalid task category."
            cleaned["category"] = category

        if not partial or "dueDate" in payload:
            due_date = payload.get("dueDate", "")
            if due_date is None:
                due_date = ""
            if not isinstance(due_date, str):
                return None, "Due date must be a string in YYYY-MM-DD format."
            due_date = due_date.strip()
            if due_date and not DATE_PATTERN.match(due_date):
                return None, "Due date must be in YYYY-MM-DD format."
            cleaned["due_date"] = due_date

        if "completed" in payload:
            completed = payload.get("completed")
            if not isinstance(completed, bool):
                return None, "Completed must be a boolean value."
            cleaned["completed"] = 1 if completed else 0
        elif not partial:
            cleaned["completed"] = 0

        if partial and not cleaned:
            return None, "No valid fields provided for update."

        return cleaned, None

    # ------------------------------------------------------------------
    # Frontend Routes
    # ------------------------------------------------------------------
    @app.get("/")
    def serve_index() -> Any:
        return send_from_directory(BASE_DIR, "index.html")

    # ------------------------------------------------------------------
    # REST API Endpoints
    # ------------------------------------------------------------------
    @app.get("/api/tasks")
    def list_tasks() -> Any:
        db = get_db()
        rows = db.execute(
            "SELECT id, title, priority, category, due_date, completed, created_at, completed_at "
            "FROM tasks ORDER BY created_at DESC"
        ).fetchall()
        return jsonify({"tasks": [row_to_task(row) for row in rows]}), 200

    @app.post("/api/tasks")
    def create_task() -> Any:
        payload = request.get_json(silent=True)
        cleaned, error = validate_task_payload(payload, partial=False)
        if error or cleaned is None:
            return jsonify({"error": error or "Invalid request payload."}), 400

        task_id = str(uuid.uuid4())
        created_at = int(time.time() * 1000)
        completed_at = created_at if cleaned["completed"] == 1 else None

        db = get_db()
        db.execute(
            """
            INSERT INTO tasks (id, title, priority, category, due_date, completed, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task_id,
                cleaned["title"],
                cleaned["priority"],
                cleaned["category"],
                cleaned["due_date"],
                cleaned["completed"],
                created_at,
                completed_at,
            ),
        )
        db.commit()

        row = db.execute(
            "SELECT id, title, priority, category, due_date, completed, created_at, completed_at "
            "FROM tasks WHERE id = ?",
            (task_id,),
        ).fetchone()
        return jsonify({"task": row_to_task(row)}), 201

    @app.put("/api/tasks/<task_id>")
    def update_task(task_id: str) -> Any:
        db = get_db()
        existing = db.execute(
            "SELECT id, title, priority, category, due_date, completed, created_at, completed_at "
            "FROM tasks WHERE id = ?",
            (task_id,),
        ).fetchone()
        if existing is None:
            return jsonify({"error": "Task not found."}), 404

        payload = request.get_json(silent=True)
        cleaned, error = validate_task_payload(payload, partial=True)
        if error or cleaned is None:
            return jsonify({"error": error or "Invalid request payload."}), 400

        if "completed" in cleaned:
            if cleaned["completed"] == 1 and existing["completed"] == 0:
                cleaned["completed_at"] = int(time.time() * 1000)
            elif cleaned["completed"] == 0:
                cleaned["completed_at"] = None

        assignments = ", ".join(f"{col} = ?" for col in cleaned)
        values = list(cleaned.values()) + [task_id]
        db.execute(f"UPDATE tasks SET {assignments} WHERE id = ?", values)
        db.commit()

        updated = db.execute(
            "SELECT id, title, priority, category, due_date, completed, created_at, completed_at "
            "FROM tasks WHERE id = ?",
            (task_id,),
        ).fetchone()
        return jsonify({"task": row_to_task(updated)}), 200

    @app.delete("/api/tasks/<task_id>")
    def delete_task(task_id: str) -> Any:
        db = get_db()
        cursor = db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        db.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Task not found."}), 404
        return jsonify({"deleted": True, "id": task_id}), 200

    @app.get("/api/analytics")
    def get_analytics() -> Any:
        db = get_db()
        rows = db.execute(
            "SELECT priority, category, due_date, completed, completed_at FROM tasks"
        ).fetchall()

        today = datetime.date.today()
        today_iso = today.isoformat()

        total = len(rows)
        completed_count = 0
        pending_count = 0
        overdue_count = 0
        high_priority_count = 0

        by_priority = {p: 0 for p in PRIORITY_ORDER}
        by_category = {c: 0 for c in CATEGORY_ORDER}

        # Build last 7 days buckets (oldest -> today)
        day_dates = [today - datetime.timedelta(days=offset) for offset in range(6, -1, -1)]
        weekly_counts_map = {d.isoformat(): 0 for d in day_dates}

        for row in rows:
            is_completed = bool(row["completed"])
            if is_completed:
                completed_count += 1
                comp_ts = row["completed_at"]
                if comp_ts is not None:
                    comp_date = datetime.date.fromtimestamp(comp_ts / 1000).isoformat()
                    if comp_date in weekly_counts_map:
                        weekly_counts_map[comp_date] += 1
            else:
                pending_count += 1
                due_date = row["due_date"] or ""
                if due_date and due_date < today_iso:
                    overdue_count += 1
                if row["priority"] == "high":
                    high_priority_count += 1

            if row["priority"] in by_priority:
                by_priority[row["priority"]] += 1
            if row["category"] in by_category:
                by_category[row["category"]] += 1

        completion_pct = round((completed_count / total) * 100) if total > 0 else 0

        return jsonify(
            {
                "summary": {
                    "total": total,
                    "completed": completed_count,
                    "pending": pending_count,
                    "overdue": overdue_count,
                    "highPriority": high_priority_count,
                    "completionPercentage": completion_pct,
                },
                "statusBreakdown": {
                    "completed": completed_count,
                    "pending": pending_count,
                },
                "weeklyCompletion": {
                    "labels": [d.strftime("%a %d") for d in day_dates],
                    "counts": [weekly_counts_map[d.isoformat()] for d in day_dates],
                },
                "byPriority": by_priority,
                "byCategory": by_category,
            }
        ), 200

    # ------------------------------------------------------------------
    # Error Handlers
    # ------------------------------------------------------------------
    @app.errorhandler(404)
    def handle_not_found(_err: Any) -> Any:
        if request.path.startswith("/api/"):
            return jsonify({"error": "API endpoint not found."}), 404
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_err: Any) -> Any:
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(500)
    def handle_server_error(_err: Any) -> Any:
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
