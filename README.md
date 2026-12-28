# TaskFlow — Smart To-Do List Application

TaskFlow is a modern, responsive task management dashboard built with **HTML5**, **CSS3**, and **Vanilla JavaScript**, featuring **Local Storage** persistence, priority levels, categories, due dates, real-time search and filtering, dark/light mode, and accessible modal dialogs.

---

## Project Overview

TaskFlow is designed as a clean, distraction-free productivity tool that runs entirely in the browser with zero external dependencies or backend requirements. Every task, completion state, and theme preference is automatically saved to the browser's `localStorage` and restored across page reloads.

---

## Features

### Core Task Management
- **Add Tasks**: Create tasks with a title, priority (`High`, `Medium`, `Low`), category (`Work`, `Personal`, `Study`, `Health`, `Finance`, `General`), and optional due date.
- **Form Validation**: Prevents empty or whitespace-only task submissions with accessible inline error feedback.
- **Edit Tasks**: Update any existing task's title, priority, category, or due date via a modal dialog.
- **Delete with Confirmation**: Safeguards against accidental deletion using a confirmation modal before removing a task.
- **Toggle Completion**: Mark tasks as completed or pending with instant dashboard and progress updates.
- **Local Storage Persistence**: Automatically persists tasks (`taskflow.tasks.v1`) and theme preference (`color-scheme`), restoring them after browser refresh and syncing across tabs.

### Dashboard & Productivity Tools
- **Live Analytics Cards**: Displays Total, Pending, Completed, and High Priority task counts.
- **Completion Progress Bar**: Visualizes overall completion percentage (`0%–100%`).
- **Real-Time Search**: Filter tasks instantaneously by title or category using the `<search>` bar.
- **Status & Category Filters**: Switch between **All**, **Active**, and **Completed** tabs, filter by category, and sort by newest, priority, or due date.
- **Due Date Awareness**: Highlights tasks that are **Due Today** or **Overdue**.
- **Dark & Light Mode**: Automatically respects the OS color scheme and provides a persistent theme toggle in the header without flash of unstyled content (FOUC).
- **Empty-State Design**: Contextual empty states when no tasks exist or when search/filter criteria return no matches.
- **Toast Notifications**: Non-intrusive notifications for task creation, updates, completion, deletion, and theme changes.

---

## Technologies Used

- **HTML5**: Semantic landmarks (`<header>`, `<main>`, `<section>`, `<search>`, `<footer>`), native `<dialog>` modals, and `popover="manual"` toast notifications.
- **CSS3**: CSS custom properties, `light-dark()` color theming, CSS Grid & Flexbox, responsive media queries (desktop, tablet, mobile), and `prefers-reduced-motion` support.
- **Vanilla JavaScript (ES6+)**: Modular IIFE architecture, DOM manipulation with `DocumentFragment`, `Intl.DateTimeFormat`, `crypto.randomUUID()`, and `localStorage` API.

---

## Project Structure

```text
TaskFlow/
├── index.html      # Semantic HTML5 structure and modal dialogs
├── style.css       # Responsive styling, light/dark theme tokens, animations
├── script.js       # State management, CRUD logic, validation, Local Storage
└── README.md       # Project documentation
```

---

## Setup & Running Locally

No build tools, package managers, or backend servers are required.

1. **Clone or download** the repository:
   ```bash
   git clone <repository-url>
   cd TaskFlow
   ```
2. **Run locally**:
   - **Option A**: Open `index.html` directly in Google Chrome or any modern browser.
   - **Option B**: Serve with a local static server (recommended):
     ```bash
     # Using Python
     python -m http.server 8080
     ```
     Then open `http://localhost:8080` in your browser.

---

## Screenshots

> Add screenshots of your running application in the `screenshots/` directory and update the paths below if needed.

| Desktop (Light Mode) | Desktop (Dark Mode) |
| :---: | :---: |
| ![TaskFlow Light Mode](screenshots/desktop-light.png) | ![TaskFlow Dark Mode](screenshots/desktop-dark.png) |

| Mobile Responsive View | Edit & Confirmation Modals |
| :---: | :---: |
| ![TaskFlow Mobile View](screenshots/mobile-view.png) | ![TaskFlow Modal](screenshots/edit-modal.png) |

---

## Browser Compatibility

Tested in modern Chromium-based browsers (Google Chrome, Microsoft Edge) as well as Firefox and Safari, with progressive enhancement fallbacks for `<dialog closedby="any">` and `:user-invalid`.
