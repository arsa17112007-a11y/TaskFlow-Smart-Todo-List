"""Automated API tests for TaskFlow Flask + SQLite backend."""

import tempfile
import unittest
from pathlib import Path

from app import create_app


class TaskFlowApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp_dir.name) / "test_taskflow.db"
        self.app = create_app(db_path=self.db_path)
        self.client = self.app.test_client()

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_get_tasks_initially_empty(self) -> None:
        res = self.client.get("/api/tasks")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), {"tasks": []})

    def test_post_task_validation_rejects_empty_title(self) -> None:
        for bad_title in ["", "   ", None]:
            res = self.client.post("/api/tasks", json={"title": bad_title})
            self.assertEqual(res.status_code, 400)
            self.assertIn("error", res.get_json())

    def test_full_crud_lifecycle(self) -> None:
        # 1. Create
        create_res = self.client.post(
            "/api/tasks",
            json={
                "title": "  Prepare backend API  ",
                "priority": "high",
                "category": "work",
                "dueDate": "2026-12-30",
            },
        )
        self.assertEqual(create_res.status_code, 201)
        task = create_res.get_json()["task"]
        self.assertEqual(task["title"], "Prepare backend API")
        self.assertEqual(task["priority"], "high")
        self.assertEqual(task["category"], "work")
        self.assertEqual(task["dueDate"], "2026-12-30")
        self.assertFalse(task["completed"])

        task_id = task["id"]

        # 2. Read
        list_res = self.client.get("/api/tasks")
        self.assertEqual(list_res.status_code, 200)
        tasks = list_res.get_json()["tasks"]
        self.assertEqual(len(tasks), 1)
        self.assertEqual(tasks[0]["id"], task_id)

        # 3. Update (completion + fields)
        update_res = self.client.put(
            f"/api/tasks/{task_id}",
            json={"title": "Prepare Flask & SQLite API", "completed": True, "priority": "medium"},
        )
        self.assertEqual(update_res.status_code, 200)
        updated = update_res.get_json()["task"]
        self.assertEqual(updated["title"], "Prepare Flask & SQLite API")
        self.assertTrue(updated["completed"])
        self.assertEqual(updated["priority"], "medium")

        # 4. Delete
        delete_res = self.client.delete(f"/api/tasks/{task_id}")
        self.assertEqual(delete_res.status_code, 200)
        self.assertEqual(delete_res.get_json(), {"deleted": True, "id": task_id})

        # 5. Confirm deleted
        after_res = self.client.get("/api/tasks")
        self.assertEqual(after_res.get_json()["tasks"], [])

    def test_update_and_delete_missing_task_return_404(self) -> None:
        put_res = self.client.put("/api/tasks/non-existent-id", json={"completed": True})
        self.assertEqual(put_res.status_code, 404)

        del_res = self.client.delete("/api/tasks/non-existent-id")
        self.assertEqual(del_res.status_code, 404)

    def test_analytics_endpoint_reflects_real_data(self) -> None:
        # Create one overdue task, one completed task, and one pending task
        self.client.post(
            "/api/tasks",
            json={"title": "Overdue task", "priority": "high", "category": "work", "dueDate": "2020-01-01"},
        )
        t2 = self.client.post(
            "/api/tasks",
            json={"title": "Done today", "priority": "low", "category": "study"},
        ).get_json()["task"]
        self.client.put(f"/api/tasks/{t2['id']}", json={"completed": True})

        res = self.client.get("/api/analytics")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()

        self.assertEqual(data["summary"]["total"], 2)
        self.assertEqual(data["summary"]["completed"], 1)
        self.assertEqual(data["summary"]["pending"], 1)
        self.assertEqual(data["summary"]["overdue"], 1)
        self.assertEqual(data["summary"]["completionPercentage"], 50)
        self.assertEqual(data["byPriority"]["high"], 1)
        self.assertEqual(data["byPriority"]["low"], 1)
        self.assertEqual(data["byCategory"]["work"], 1)
        self.assertEqual(data["byCategory"]["study"], 1)
        self.assertEqual(len(data["weeklyCompletion"]["labels"]), 7)
        self.assertEqual(data["weeklyCompletion"]["counts"][-1], 1)


if __name__ == "__main__":
    unittest.main()
