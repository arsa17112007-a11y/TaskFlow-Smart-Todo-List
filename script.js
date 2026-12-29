/**
 * TaskFlow — Modern SaaS Productivity Dashboard (Full-Stack Edition)
 * Manages multi-view sidebar navigation, Flask + SQLite Fetch API sync,
 * Chart.js analytics, task CRUD, filtering, sorting, modals, and theming.
 */

(() => {
  'use strict';

  const API_TASKS = '/api/tasks';
  const API_ANALYTICS = '/api/analytics';
  const THEME_STORAGE_KEY = 'color-scheme';
  const SIDEBAR_STORAGE_KEY = 'taskflow.sidebar.collapsed';
  const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };
  const CATEGORIES = ['work', 'personal', 'study', 'health', 'finance', 'general'];

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Overview of your tasks, deadlines, and productivity analytics',
    },
    'all-tasks': {
      title: 'All Tasks',
      subtitle: 'Create, search, filter, and manage all your tasks',
    },
    'my-day': {
      title: 'My Day',
      subtitle: 'Focus on tasks scheduled for today',
    },
    upcoming: {
      title: 'Upcoming Tasks',
      subtitle: 'Plan ahead for tasks with future deadlines',
    },
    completed: {
      title: 'Completed Tasks',
      subtitle: 'Review your finished work and clear completed items',
    },
    categories: {
      title: 'Categories',
      subtitle: 'Browse tasks grouped by workspace category',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Customize appearance and manage your workspace data',
    },
  };

  // Application State
  const state = {
    tasks: [],
    analytics: null,
    currentView: 'dashboard',
    isLoading: false,
    loadError: null,
    filterStatus: 'all',
    filterPriority: 'all',
    filterCategory: 'all',
    searchQuery: '',
    sortBy: 'newest',
    pendingDeleteId: null,
    charts: {
      weekly: null,
      status: null,
      priority: null,
      category: null,
    },
  };

  // DOM Elements
  const els = {
    dashboardShell: document.getElementById('dashboard-shell'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    sidebarCollapseBtn: document.getElementById('sidebar-collapse-btn'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    navItems: document.querySelectorAll('.nav-item[data-view]'),
    navBadgeAll: document.getElementById('nav-badge-all'),
    navBadgeToday: document.getElementById('nav-badge-today'),
    navBadgeUpcoming: document.getElementById('nav-badge-upcoming'),
    navBadgeCompleted: document.getElementById('nav-badge-completed'),

    viewTitle: document.getElementById('view-title'),
    viewSubtitle: document.getElementById('view-subtitle'),
    quickAddNavBtn: document.getElementById('quick-add-nav-btn'),

    themeMeta: document.querySelector('meta[name="color-scheme"]'),
    themeToggle: document.getElementById('theme-toggle'),
    themeLabel: document.getElementById('theme-toggle-label'),
    settingsThemeBtns: document.querySelectorAll('.settings-theme-btn'),

    apiErrorBanner: document.getElementById('api-error-banner'),
    apiErrorText: document.getElementById('api-error-text'),
    retryLoadBtn: document.getElementById('retry-load-btn'),
    loadingState: document.getElementById('loading-state'),

    // Views
    viewDashboard: document.getElementById('view-dashboard'),
    viewTasks: document.getElementById('view-tasks'),
    viewCategories: document.getElementById('view-categories'),
    viewSettings: document.getElementById('view-settings'),

    // Dashboard Stats & Insights
    statTotal: document.getElementById('stat-total'),
    statCompleted: document.getElementById('stat-completed'),
    statPending: document.getElementById('stat-pending'),
    statOverdue: document.getElementById('stat-overdue'),
    statRate: document.getElementById('stat-rate'),
    progressSummary: document.getElementById('progress-summary'),
    progressPercent: document.getElementById('progress-percent'),
    progressTrack: document.getElementById('progress-bar-track'),
    progressFill: document.getElementById('progress-fill'),

    insightToday: document.getElementById('insight-today'),
    insightUpcoming: document.getElementById('insight-upcoming'),
    insightHigh: document.getElementById('insight-high'),
    insightCompleted: document.getElementById('insight-completed'),
    jumpHighPriorityBtn: document.getElementById('jump-high-priority'),

    // Task Composer & Filters
    composerCard: document.getElementById('composer-card'),
    taskForm: document.getElementById('task-form'),
    taskTitleInput: document.getElementById('task-title'),
    taskPriorityInput: document.getElementById('task-priority'),
    taskCategoryInput: document.getElementById('task-category'),
    taskDueDateInput: document.getElementById('task-due-date'),
    addTaskBtn: document.getElementById('add-task-btn'),

    tasksHeading: document.getElementById('tasks-heading'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    statusFilterTabsWrap: document.getElementById('status-filter-tabs'),
    filterTabs: document.querySelectorAll('.filter-tab'),
    countAll: document.getElementById('count-all'),
    countActive: document.getElementById('count-active'),
    countCompleted: document.getElementById('count-completed'),
    filterPrioritySelect: document.getElementById('filter-priority'),
    filterCategorySelect: document.getElementById('filter-category'),
    sortTasksSelect: document.getElementById('sort-tasks'),
    clearCompletedBtn: document.getElementById('clear-completed-btn'),

    taskList: document.getElementById('task-list'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDescription: document.getElementById('empty-description'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),

    // Categories & Settings
    categoriesGrid: document.getElementById('categories-grid'),
    exportJsonBtn: document.getElementById('export-json-btn'),
    settingsClearCompletedBtn: document.getElementById('settings-clear-completed-btn'),

    // Modals
    editDialog: document.getElementById('edit-dialog'),
    editForm: document.getElementById('edit-task-form'),
    editCloseBtn: document.getElementById('edit-close-btn'),
    editCancelBtn: document.getElementById('edit-cancel-btn'),
    editSaveBtn: document.getElementById('edit-save-btn'),
    editTaskId: document.getElementById('edit-task-id'),
    editTaskTitle: document.getElementById('edit-task-title'),
    editTaskPriority: document.getElementById('edit-task-priority'),
    editTaskCategory: document.getElementById('edit-task-category'),
    editTaskDueDate: document.getElementById('edit-task-due-date'),

    deleteDialog: document.getElementById('delete-dialog'),
    deleteCloseBtn: document.getElementById('delete-close-btn'),
    deleteTaskName: document.getElementById('delete-task-name'),

    toastRegion: document.getElementById('toast-region'),
    toastAnnouncer: document.getElementById('toast-announcer'),
  };

  /* ========================================================================
     Fetch API Helpers
     ======================================================================== */
  async function apiRequest(url, options = {}) {
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    };

    let response;
    try {
      response = await fetch(url, config);
    } catch {
      throw new Error('Unable to connect to the server. Please check that Flask is running.');
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const message = data && data.error ? data.error : `Request failed (${response.status}).`;
      throw new Error(message);
    }

    return data;
  }

  function setButtonLoading(button, isLoading, loadingText) {
    if (!button) return;
    button.disabled = isLoading;
    if (isLoading) {
      button.dataset.defaultHtml = button.innerHTML;
      button.textContent = loadingText;
    } else if (button.dataset.defaultHtml) {
      button.innerHTML = button.dataset.defaultHtml;
    }
  }

  /* ========================================================================
     Date Helpers
     ======================================================================== */
  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatDueDate(dateStr, isCompleted) {
    if (!dateStr) return null;
    const today = getTodayISO();
    const [year, month, day] = dateStr.split('-').map(Number);
    const formatted = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
    }).format(new Date(year, month - 1, day));

    if (!isCompleted && dateStr < today) {
      return { label: `Overdue · ${formatted}`, status: 'is-overdue' };
    }
    if (!isCompleted && dateStr === today) {
      return { label: 'Due Today', status: 'is-today' };
    }
    return { label: `Due ${formatted}`, status: '' };
  }

  /* ========================================================================
     Theme & Sidebar Management
     ======================================================================== */
  const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function getResolvedTheme() {
    const content = els.themeMeta?.content || 'light dark';
    if (content === 'dark' || content === 'light') return content;
    return darkMediaQuery.matches ? 'dark' : 'light';
  }

  function updateThemeUI() {
    const resolved = getResolvedTheme();
    const nextLabel = resolved === 'dark' ? 'Light mode' : 'Dark mode';
    if (els.themeLabel) els.themeLabel.textContent = nextLabel;
    if (els.themeToggle) {
      els.themeToggle.setAttribute('aria-label', `Switch to ${nextLabel.toLowerCase()}`);
    }

    const stored = (() => {
      try {
        return localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        return null;
      }
    })();
    const activeSetting = stored === 'light' || stored === 'dark' ? stored : 'system';
    els.settingsThemeBtns.forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.themeChoice === activeSetting);
    });

    renderCharts();
  }

  function setThemeChoice(choice) {
    try {
      if (choice === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
        els.themeMeta.content = 'light dark';
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, choice);
        els.themeMeta.content = choice;
      }
    } catch {
      els.themeMeta.content = choice === 'system' ? 'light dark' : choice;
    }
    updateThemeUI();
    showToast(`Theme set to ${choice}.`, 'info');
  }

  function toggleTheme() {
    const currentResolved = getResolvedTheme();
    const targetScheme = currentResolved === 'dark' ? 'light' : 'dark';
    const systemScheme = darkMediaQuery.matches ? 'dark' : 'light';

    try {
      if (targetScheme === systemScheme) {
        localStorage.removeItem(THEME_STORAGE_KEY);
        els.themeMeta.content = 'light dark';
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, targetScheme);
        els.themeMeta.content = targetScheme;
      }
    } catch {
      els.themeMeta.content = targetScheme;
    }

    updateThemeUI();
    showToast(`Switched to ${targetScheme} mode.`, 'info');
  }

  function initSidebar() {
    try {
      const collapsed = localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
      els.dashboardShell.classList.toggle('is-sidebar-collapsed', collapsed);
      els.sidebarCollapseBtn.setAttribute('aria-expanded', String(!collapsed));
    } catch {
      // Ignore storage errors
    }

    els.sidebarCollapseBtn.addEventListener('click', () => {
      const isCollapsed = els.dashboardShell.classList.toggle('is-sidebar-collapsed');
      els.sidebarCollapseBtn.setAttribute('aria-expanded', String(!isCollapsed));
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
      } catch {
        // Ignore storage errors
      }
    });

    const closeMobileSidebar = () => {
      els.dashboardShell.classList.remove('is-mobile-sidebar-open');
      els.sidebarBackdrop.hidden = true;
      els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
    };

    els.mobileMenuBtn.addEventListener('click', () => {
      const open = els.dashboardShell.classList.toggle('is-mobile-sidebar-open');
      els.sidebarBackdrop.hidden = !open;
      els.mobileMenuBtn.setAttribute('aria-expanded', String(open));
    });

    els.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
    els.navItems.forEach((btn) => {
      btn.addEventListener('click', closeMobileSidebar);
    });
  }

  /* ========================================================================
     Navigation & View Switching
     ======================================================================== */
  function switchView(viewName, options = {}) {
    if (!VIEW_META[viewName]) return;
    state.currentView = viewName;

    // Update topbar title & subtitle
    els.viewTitle.textContent = VIEW_META[viewName].title;
    els.viewSubtitle.textContent = VIEW_META[viewName].subtitle;

    // Update sidebar active state
    els.navItems.forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    // Show target section
    const isTaskWorkspace = ['all-tasks', 'my-day', 'upcoming', 'completed'].includes(viewName);
    els.viewDashboard.hidden = viewName !== 'dashboard';
    els.viewTasks.hidden = !isTaskWorkspace;
    els.viewCategories.hidden = viewName !== 'categories';
    els.viewSettings.hidden = viewName !== 'settings';

    // Configure Task Workspace per view
    if (isTaskWorkspace) {
      els.composerCard.hidden = viewName === 'completed' || viewName === 'upcoming';
      els.statusFilterTabsWrap.hidden = viewName !== 'all-tasks';
      els.tasksHeading.textContent = VIEW_META[viewName].title;

      if (viewName === 'my-day' && !els.taskDueDateInput.value) {
        els.taskDueDateInput.value = getTodayISO();
      } else if (viewName === 'all-tasks' && options.resetDueDate) {
        els.taskDueDateInput.value = '';
      }

      if (options.focusInput) {
        requestAnimationFrame(() => els.taskTitleInput.focus());
      }
    }

    render();
  }

  /* ========================================================================
     Form Validation & Toasts
     ======================================================================== */
  function validateTitleInput(input) {
    const trimmed = input.value.trim();
    input.setCustomValidity(trimmed ? '' : 'Please enter a task title.');
    const isValid = input.validity.valid;
    input.setAttribute('aria-invalid', isValid ? 'false' : 'true');
    return isValid;
  }

  function setupValidationFallback(form) {
    const titleInput = form.querySelector('input[name="title"]');
    if (!titleInput) return;
    titleInput.setAttribute('aria-invalid', 'false');

    titleInput.addEventListener('input', () => {
      if (titleInput.value.trim()) {
        titleInput.setCustomValidity('');
        titleInput.classList.remove('user-invalid-fallback');
        titleInput.setAttribute('aria-invalid', 'false');
      }
    });

    titleInput.addEventListener('blur', () => {
      if (titleInput.value.length > 0 && !titleInput.value.trim()) {
        validateTitleInput(titleInput);
        titleInput.classList.add('user-invalid-fallback');
      }
    });
  }

  let activeToastTimer = null;

  function showToast(message, variant = 'info') {
    if (document.querySelector('dialog[open]')) {
      els.toastAnnouncer.textContent = message;
      return;
    }

    els.toastRegion.innerHTML = '';
    if (activeToastTimer) {
      clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${variant}`;
    toast.setAttribute('popover', 'manual');

    const textSpan = document.createElement('span');
    textSpan.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    `;

    const dismissToast = () => {
      if (activeToastTimer) {
        clearTimeout(activeToastTimer);
        activeToastTimer = null;
      }
      if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
        try {
          toast.hidePopover();
        } catch {
          // Ignore
        }
      }
      toast.remove();
    };

    closeBtn.addEventListener('click', dismissToast);
    toast.append(textSpan, closeBtn);
    els.toastRegion.appendChild(toast);

    if (typeof toast.showPopover === 'function') {
      try {
        toast.showPopover();
      } catch {
        // Fallback inside .toast-region
      }
    }

    els.toastAnnouncer.textContent = '';
    requestAnimationFrame(() => {
      els.toastAnnouncer.textContent = message;
    });

    const scheduleDismiss = () => {
      activeToastTimer = setTimeout(() => {
        if (toast.contains(document.activeElement)) {
          scheduleDismiss();
          return;
        }
        dismissToast();
      }, 3500);
    };

    toast.addEventListener('mouseenter', () => {
      if (activeToastTimer) clearTimeout(activeToastTimer);
    });
    toast.addEventListener('mouseleave', scheduleDismiss);
    scheduleDismiss();
  }

  function setupDialogLightDismissFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (event, dialog) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          dialog.close();
        }
      });
    }
  }

  /* ========================================================================
     Data Sync (Tasks + Analytics from Flask & SQLite)
     ======================================================================== */
  async function refreshAllData({ showLoader = false } = {}) {
    if (showLoader) {
      state.isLoading = true;
      state.loadError = null;
      render();
    }

    try {
      const [tasksRes, analyticsRes] = await Promise.all([
        apiRequest(API_TASKS),
        apiRequest(API_ANALYTICS),
      ]);
      state.tasks = Array.isArray(tasksRes.tasks) ? tasksRes.tasks : [];
      state.analytics = analyticsRes;
      state.loadError = null;
    } catch (err) {
      state.loadError = err.message || 'Failed to load data from the server.';
    } finally {
      state.isLoading = false;
      render();
    }
  }

  async function refreshAnalyticsOnly() {
    try {
      state.analytics = await apiRequest(API_ANALYTICS);
    } catch {
      // Fallback: compute locally if analytics call fails transiently
    }
  }

  /* ========================================================================
     Task CRUD Operations
     ======================================================================== */
  async function createTask({ title, priority, category, dueDate }) {
    setButtonLoading(els.addTaskBtn, true, 'Adding...');
    try {
      const data = await apiRequest(API_TASKS, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          priority,
          category,
          dueDate: dueDate || '',
        }),
      });
      state.tasks.unshift(data.task);
      state.loadError = null;
      els.taskForm.reset();
      els.taskPriorityInput.value = 'medium';
      els.taskCategoryInput.value = 'work';
      if (state.currentView === 'my-day') {
        els.taskDueDateInput.value = getTodayISO();
      }
      els.taskTitleInput.classList.remove('user-invalid-fallback');
      els.taskTitleInput.setAttribute('aria-invalid', 'false');

      await refreshAnalyticsOnly();
      render();
      showToast('Task added successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add task.', 'danger');
    } finally {
      setButtonLoading(els.addTaskBtn, false);
    }
  }

  async function toggleTaskCompletion(id, checkboxEl) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    const nextCompleted = !task.completed;
    if (checkboxEl) checkboxEl.disabled = true;

    try {
      const data = await apiRequest(`${API_TASKS}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: nextCompleted }),
      });
      const index = state.tasks.findIndex((t) => t.id === id);
      if (index !== -1) state.tasks[index] = data.task;

      await refreshAnalyticsOnly();
      render();
      showToast(nextCompleted ? 'Task marked as completed.' : 'Task marked as active.', 'info');
    } catch (err) {
      if (checkboxEl) {
        checkboxEl.checked = task.completed;
        checkboxEl.disabled = false;
      }
      showToast(err.message || 'Could not update task status.', 'danger');
    }
  }

  function openEditModal(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;

    els.editTaskId.value = task.id;
    els.editTaskTitle.value = task.title;
    els.editTaskTitle.setCustomValidity('');
    els.editTaskTitle.classList.remove('user-invalid-fallback');
    els.editTaskTitle.setAttribute('aria-invalid', 'false');
    els.editTaskPriority.value = task.priority;
    els.editTaskCategory.value = task.category;
    els.editTaskDueDate.value = task.dueDate || '';

    els.editDialog.showModal();
  }

  async function updateTask(id, updates) {
    setButtonLoading(els.editSaveBtn, true, 'Saving...');
    try {
      const data = await apiRequest(`${API_TASKS}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: updates.title.trim(),
          priority: updates.priority,
          category: updates.category,
          dueDate: updates.dueDate || '',
        }),
      });
      const index = state.tasks.findIndex((t) => t.id === id);
      if (index !== -1) state.tasks[index] = data.task;
      els.editDialog.close();

      await refreshAnalyticsOnly();
      render();
      showToast('Task updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update task.', 'danger');
    } finally {
      setButtonLoading(els.editSaveBtn, false);
    }
  }

  function openDeleteModal(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    state.pendingDeleteId = id;
    els.deleteTaskName.textContent = `"${task.title}"`;
    els.deleteDialog.showModal();
  }

  async function deleteTask(id) {
    try {
      await apiRequest(`${API_TASKS}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      state.tasks = state.tasks.filter((t) => t.id !== id);
      await refreshAnalyticsOnly();
      render();
      showToast('Task deleted.', 'danger');
    } catch (err) {
      showToast(err.message || 'Could not delete task.', 'danger');
    }
  }

  async function clearCompletedTasks() {
    const completedTasks = state.tasks.filter((t) => t.completed);
    if (completedTasks.length === 0) return;

    setButtonLoading(els.clearCompletedBtn, true, 'Clearing...');
    try {
      await Promise.all(
        completedTasks.map((t) =>
          apiRequest(`${API_TASKS}/${encodeURIComponent(t.id)}`, { method: 'DELETE' })
        )
      );
      const removedIds = new Set(completedTasks.map((t) => t.id));
      state.tasks = state.tasks.filter((t) => !removedIds.has(t.id));
      await refreshAnalyticsOnly();
      render();
      showToast(
        `Cleared ${completedTasks.length} completed ${completedTasks.length === 1 ? 'task' : 'tasks'}.`,
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Could not clear completed tasks.', 'danger');
      await refreshAllData();
    } finally {
      setButtonLoading(els.clearCompletedBtn, false);
    }
  }

  /* ========================================================================
     Analytics & Chart.js Rendering
     ======================================================================== */
  function computeFallbackSummary() {
    const today = getTodayISO();
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const overdue = state.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < today).length;
    const completionPercentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, overdue, completionPercentage };
  }

  function renderCharts() {
    if (typeof window.Chart !== 'function' || !state.analytics) return;

    const isDark = getResolvedTheme() === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    const surfaceBorder = isDark ? '#131c31' : '#ffffff';

    const commonFont = {
      family: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      size: 12,
    };

    const { weeklyCompletion, statusBreakdown, byPriority, byCategory } = state.analytics;

    // 1. Weekly Task Completion (Bar Chart)
    const weeklyCtx = document.getElementById('chart-weekly');
    if (weeklyCtx) {
      if (state.charts.weekly) state.charts.weekly.destroy();
      state.charts.weekly = new window.Chart(weeklyCtx, {
        type: 'bar',
        data: {
          labels: weeklyCompletion.labels,
          datasets: [
            {
              label: 'Completed Tasks',
              data: weeklyCompletion.counts,
              backgroundColor: isDark ? '#818cf8' : '#4f46e5',
              borderRadius: 6,
              maxBarThickness: 32,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: textColor, font: commonFont },
            },
            y: {
              beginAtZero: true,
              ticks: { stepSize: 1, precision: 0, color: textColor, font: commonFont },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    // 2. Completed vs Pending (Doughnut Chart)
    const statusCtx = document.getElementById('chart-status');
    if (statusCtx) {
      if (state.charts.status) state.charts.status.destroy();
      state.charts.status = new window.Chart(statusCtx, {
        type: 'doughnut',
        data: {
          labels: ['Completed', 'Pending'],
          datasets: [
            {
              data: [statusBreakdown.completed, statusBreakdown.pending],
              backgroundColor: [isDark ? '#34d399' : '#059669', isDark ? '#fbbf24' : '#d97706'],
              borderColor: surfaceBorder,
              borderWidth: 3,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: textColor, font: commonFont, usePointStyle: true, padding: 16 },
            },
          },
        },
      });
    }

    // 3. Tasks by Priority (Bar Chart)
    const priorityCtx = document.getElementById('chart-priority');
    if (priorityCtx) {
      if (state.charts.priority) state.charts.priority.destroy();
      state.charts.priority = new window.Chart(priorityCtx, {
        type: 'bar',
        data: {
          labels: ['High', 'Medium', 'Low'],
          datasets: [
            {
              label: 'Tasks',
              data: [byPriority.high, byPriority.medium, byPriority.low],
              backgroundColor: [
                isDark ? '#f87171' : '#dc2626',
                isDark ? '#fbbf24' : '#d97706',
                isDark ? '#34d399' : '#059669',
              ],
              borderRadius: 6,
              maxBarThickness: 44,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: textColor, font: commonFont },
            },
            y: {
              beginAtZero: true,
              ticks: { stepSize: 1, precision: 0, color: textColor, font: commonFont },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    // 4. Tasks by Category (Doughnut Chart)
    const categoryCtx = document.getElementById('chart-category');
    if (categoryCtx) {
      if (state.charts.category) state.charts.category.destroy();
      const catLabels = CATEGORIES.map((c) => c.charAt(0).toUpperCase() + c.slice(1));
      const catCounts = CATEGORIES.map((c) => byCategory[c] || 0);
      state.charts.category = new window.Chart(categoryCtx, {
        type: 'doughnut',
        data: {
          labels: catLabels,
          datasets: [
            {
              data: catCounts,
              backgroundColor: ['#6366f1', '#ec4899', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6'],
              borderColor: surfaceBorder,
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '58%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: textColor, font: commonFont, usePointStyle: true, padding: 12 },
            },
          },
        },
      });
    }
  }

  /* ========================================================================
     Rendering Views
     ======================================================================== */
  function renderSummaryAndBadges() {
    const today = getTodayISO();
    const summary = state.analytics?.summary || computeFallbackSummary();

    els.statTotal.textContent = String(summary.total);
    els.statCompleted.textContent = String(summary.completed);
    els.statPending.textContent = String(summary.pending);
    els.statOverdue.textContent = String(summary.overdue);
    els.statRate.textContent = `${summary.completionPercentage}%`;

    els.progressSummary.textContent = `${summary.completed} of ${summary.total} ${summary.total === 1 ? 'task' : 'tasks'} completed`;
    els.progressPercent.textContent = `${summary.completionPercentage}%`;
    els.progressFill.style.width = `${summary.completionPercentage}%`;
    els.progressTrack.setAttribute('aria-valuenow', String(summary.completionPercentage));

    // Sidebar & tab badges
    const todayCount = state.tasks.filter((t) => !t.completed && t.dueDate === today).length;
    const upcomingCount = state.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate > today).length;

    els.navBadgeAll.textContent = String(summary.total);
    els.navBadgeToday.textContent = String(todayCount);
    els.navBadgeUpcoming.textContent = String(upcomingCount);
    els.navBadgeCompleted.textContent = String(summary.completed);

    els.countAll.textContent = String(summary.total);
    els.countActive.textContent = String(summary.pending);
    els.countCompleted.textContent = String(summary.completed);

    els.clearCompletedBtn.hidden = summary.completed === 0;
  }

  function renderMiniList(container, tasks, emptyMessage) {
    container.innerHTML = '';
    if (tasks.length === 0) {
      const p = document.createElement('p');
      p.className = 'mini-empty';
      p.textContent = emptyMessage;
      container.appendChild(p);
      return;
    }

    for (const task of tasks.slice(0, 5)) {
      const li = document.createElement('li');
      li.className = `mini-task-item${task.completed ? ' is-completed' : ''}`;

      const left = document.createElement('div');
      left.className = 'mini-task-left';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'task-checkbox';
      chk.checked = task.completed;
      chk.setAttribute('aria-label', `Toggle "${task.title}"`);
      chk.addEventListener('change', () => toggleTaskCompletion(task.id, chk));

      const span = document.createElement('span');
      span.className = 'mini-task-title';
      span.textContent = task.title;

      left.append(chk, span);

      const badge = document.createElement('span');
      if (task.dueDate) {
        const dueInfo = formatDueDate(task.dueDate, task.completed);
        badge.className = `badge badge-due ${dueInfo.status}`.trim();
        badge.textContent = dueInfo.label;
      } else {
        badge.className = `badge badge-priority-${task.priority}`;
        badge.textContent = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
      }

      li.append(left, badge);
      container.appendChild(li);
    }
  }

  function renderDashboardInsights() {
    const today = getTodayISO();

    const todayTasks = state.tasks.filter((t) => !t.completed && t.dueDate === today);
    const upcomingTasks = state.tasks
      .filter((t) => !t.completed && t.dueDate && t.dueDate > today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const highTasks = state.tasks.filter((t) => !t.completed && t.priority === 'high');
    const recentCompleted = state.tasks
      .filter((t) => t.completed)
      .sort((a, b) => (b.completedAt || b.createdAt) - (a.completedAt || a.createdAt));

    renderMiniList(els.insightToday, todayTasks, 'No pending tasks due today.');
    renderMiniList(els.insightUpcoming, upcomingTasks, 'No upcoming deadlines scheduled.');
    renderMiniList(els.insightHigh, highTasks, 'No pending high-priority tasks.');
    renderMiniList(els.insightCompleted, recentCompleted, 'No completed tasks yet.');
  }

  function getVisibleTasksForCurrentView() {
    const today = getTodayISO();
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
      if (state.currentView === 'my-day') {
        if (task.dueDate !== today) return false;
      } else if (state.currentView === 'upcoming') {
        if (task.completed || !task.dueDate || task.dueDate <= today) return false;
      } else if (state.currentView === 'completed') {
        if (!task.completed) return false;
      } else if (state.currentView === 'all-tasks') {
        if (state.filterStatus === 'active' && task.completed) return false;
        if (state.filterStatus === 'completed' && !task.completed) return false;
      }

      if (state.filterPriority !== 'all' && task.priority !== state.filterPriority) return false;
      if (state.filterCategory !== 'all' && task.category !== state.filterCategory) return false;

      if (query) {
        const matchesTitle = task.title.toLowerCase().includes(query);
        const matchesCategory = task.category.toLowerCase().includes(query);
        if (!matchesTitle && !matchesCategory) return false;
      }
      return true;
    });

    const sortMode = state.currentView === 'upcoming' && state.sortBy === 'newest' ? 'due-date' : state.sortBy;

    return filtered.sort((a, b) => {
      if (sortMode === 'priority') {
        const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      }
      if (sortMode === 'due-date') {
        if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        const cmp = a.dueDate.localeCompare(b.dueDate);
        return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }

  function createTaskElement(task) {
    const today = getTodayISO();
    const isOverdue = !task.completed && task.dueDate && task.dueDate < today;

    const li = document.createElement('li');
    li.className = `task-item${task.completed ? ' is-completed' : ''}${isOverdue ? ' is-overdue-card' : ''}`;
    li.dataset.id = task.id;

    const main = document.createElement('div');
    main.className = 'task-main';

    const checkboxId = `chk-${task.id}`;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = checkboxId;
    checkbox.className = 'task-checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', `Mark "${task.title}" as ${task.completed ? 'pending' : 'completed'}`);
    checkbox.addEventListener('change', () => toggleTaskCompletion(task.id, checkbox));

    const content = document.createElement('div');
    content.className = 'task-content';

    const titleLabel = document.createElement('label');
    titleLabel.htmlFor = checkboxId;
    titleLabel.className = 'task-title';
    titleLabel.textContent = task.title;

    const badges = document.createElement('div');
    badges.className = 'task-badges';

    const priorityBadge = document.createElement('span');
    priorityBadge.className = `badge badge-priority-${task.priority}`;
    priorityBadge.textContent = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
    badges.appendChild(priorityBadge);

    const categoryBadge = document.createElement('span');
    categoryBadge.className = 'badge badge-category';
    categoryBadge.textContent = task.category;
    badges.appendChild(categoryBadge);

    const dueInfo = formatDueDate(task.dueDate, task.completed);
    if (dueInfo) {
      const dueBadge = document.createElement('span');
      dueBadge.className = `badge badge-due ${dueInfo.status}`.trim();
      dueBadge.textContent = dueInfo.label;
      badges.appendChild(dueBadge);
    }

    content.append(titleLabel, badges);
    main.append(checkbox, content);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'task-action-btn edit-btn';
    editBtn.setAttribute('aria-label', `Edit "${task.title}"`);
    editBtn.title = 'Edit task';
    editBtn.innerHTML = `
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path>
        <path d="m15 5 4 4"></path>
      </svg>
    `;
    editBtn.addEventListener('click', () => openEditModal(task.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'task-action-btn delete-btn';
    deleteBtn.setAttribute('aria-label', `Delete "${task.title}"`);
    deleteBtn.title = 'Delete task';
    deleteBtn.innerHTML = `
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 6h18"></path>
        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
      </svg>
    `;
    deleteBtn.addEventListener('click', () => openDeleteModal(task.id));

    actions.append(editBtn, deleteBtn);
    li.append(main, actions);
    return li;
  }

  function renderTaskList() {
    const visibleTasks = getVisibleTasksForCurrentView();
    els.taskList.innerHTML = '';

    if (state.isLoading) {
      els.emptyState.hidden = true;
      return;
    }

    if (visibleTasks.length === 0) {
      if (state.loadError) {
        els.emptyState.hidden = true;
        return;
      }
      els.emptyState.hidden = false;

      const hasActiveFilters =
        state.searchQuery.trim() !== '' ||
        state.filterPriority !== 'all' ||
        state.filterCategory !== 'all' ||
        (state.currentView === 'all-tasks' && state.filterStatus !== 'all');

      if (hasActiveFilters) {
        els.emptyTitle.textContent = 'No matching tasks';
        els.emptyDescription.textContent = 'Try adjusting your search query or active filters.';
        els.resetFiltersBtn.hidden = false;
      } else if (state.currentView === 'my-day') {
        els.emptyTitle.textContent = 'Nothing scheduled for today';
        els.emptyDescription.textContent = 'Add a task due today above to plan your day.';
        els.resetFiltersBtn.hidden = true;
      } else if (state.currentView === 'upcoming') {
        els.emptyTitle.textContent = 'No upcoming deadlines';
        els.emptyDescription.textContent = 'Tasks with future due dates will appear here.';
        els.resetFiltersBtn.hidden = true;
      } else if (state.currentView === 'completed') {
        els.emptyTitle.textContent = 'No completed tasks yet';
        els.emptyDescription.textContent = 'Check off tasks as you finish them to see your progress.';
        els.resetFiltersBtn.hidden = true;
      } else {
        els.emptyTitle.textContent = 'No tasks yet';
        els.emptyDescription.textContent = 'Add your first task above to start organizing your day with TaskFlow.';
        els.resetFiltersBtn.hidden = true;
      }
      return;
    }

    els.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();
    for (const task of visibleTasks) {
      fragment.appendChild(createTaskElement(task));
    }
    els.taskList.appendChild(fragment);
  }

  function renderCategoriesView() {
    els.categoriesGrid.innerHTML = '';
    for (const category of CATEGORIES) {
      const catTasks = state.tasks.filter((t) => t.category === category);
      const completed = catTasks.filter((t) => t.completed).length;
      const pending = catTasks.length - completed;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'category-card';
      card.innerHTML = `
        <div class="category-card-top">
          <span class="category-name">${category}</span>
          <span class="category-count">${catTasks.length} ${catTasks.length === 1 ? 'task' : 'tasks'}</span>
        </div>
        <div class="category-meta">${pending} pending &middot; ${completed} completed</div>
      `;
      card.addEventListener('click', () => {
        state.filterCategory = category;
        els.filterCategorySelect.value = category;
        state.filterStatus = 'all';
        els.filterTabs.forEach((t) => {
          const isAll = t.dataset.filter === 'all';
          t.classList.toggle('is-active', isAll);
          t.setAttribute('aria-pressed', String(isAll));
        });
        switchView('all-tasks');
      });
      els.categoriesGrid.appendChild(card);
    }
  }

  function render() {
    els.loadingState.hidden = !state.isLoading;
    if (state.loadError) {
      els.apiErrorText.textContent = state.loadError;
      els.apiErrorBanner.hidden = false;
    } else {
      els.apiErrorBanner.hidden = true;
    }

    renderSummaryAndBadges();

    if (state.currentView === 'dashboard') {
      renderDashboardInsights();
      renderCharts();
    } else if (state.currentView === 'categories') {
      renderCategoriesView();
    } else if (state.currentView !== 'settings') {
      renderTaskList();
    }
  }

  /* ========================================================================
     Event Listeners & Initialization
     ======================================================================== */
  function bindEvents() {
    els.themeToggle.addEventListener('click', toggleTheme);
    darkMediaQuery.addEventListener('change', updateThemeUI);

    els.settingsThemeBtns.forEach((btn) => {
      btn.addEventListener('click', () => setThemeChoice(btn.dataset.themeChoice));
    });

    window.addEventListener('storage', (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        const val = event.newValue;
        els.themeMeta.content = val === 'light' || val === 'dark' ? val : 'light dark';
        updateThemeUI();
      }
    });

    // Sidebar & Quick Navigation
    els.navItems.forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view, { resetDueDate: true }));
    });

    document.querySelector('[data-nav="dashboard"]')?.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('dashboard');
    });

    document.querySelectorAll('[data-jump-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.jumpView));
    });

    els.jumpHighPriorityBtn.addEventListener('click', () => {
      state.filterPriority = 'high';
      els.filterPrioritySelect.value = 'high';
      state.filterStatus = 'active';
      els.filterTabs.forEach((t) => {
        const active = t.dataset.filter === 'active';
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-pressed', String(active));
      });
      switchView('all-tasks');
    });

    els.quickAddNavBtn.addEventListener('click', () => {
      switchView('all-tasks', { focusInput: true, resetDueDate: true });
    });

    els.retryLoadBtn.addEventListener('click', () => refreshAllData({ showLoader: true }));

    // Form validation & submission
    setupValidationFallback(els.taskForm);
    setupValidationFallback(els.editForm);

    els.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateTitleInput(els.taskTitleInput)) {
        els.taskTitleInput.classList.add('user-invalid-fallback');
        els.taskTitleInput.focus();
        return;
      }

      createTask({
        title: els.taskTitleInput.value,
        priority: els.taskPriorityInput.value,
        category: els.taskCategoryInput.value,
        dueDate: els.taskDueDateInput.value,
      });
    });

    // Search & Filters
    els.searchInput.addEventListener('input', () => {
      state.searchQuery = els.searchInput.value;
      els.clearSearchBtn.hidden = state.searchQuery.length === 0;
      renderTaskList();
    });

    els.clearSearchBtn.addEventListener('click', () => {
      els.searchInput.value = '';
      state.searchQuery = '';
      els.clearSearchBtn.hidden = true;
      els.searchInput.focus();
      renderTaskList();
    });

    els.filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        state.filterStatus = tab.dataset.filter;
        els.filterTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-pressed', String(active));
        });
        renderTaskList();
      });
    });

    els.filterPrioritySelect.addEventListener('change', () => {
      state.filterPriority = els.filterPrioritySelect.value;
      renderTaskList();
    });

    els.filterCategorySelect.addEventListener('change', () => {
      state.filterCategory = els.filterCategorySelect.value;
      renderTaskList();
    });

    els.sortTasksSelect.addEventListener('change', () => {
      state.sortBy = els.sortTasksSelect.value;
      renderTaskList();
    });

    els.resetFiltersBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.filterStatus = 'all';
      state.filterPriority = 'all';
      state.filterCategory = 'all';
      els.searchInput.value = '';
      els.clearSearchBtn.hidden = true;
      els.filterPrioritySelect.value = 'all';
      els.filterCategorySelect.value = 'all';
      els.filterTabs.forEach((t) => {
        const isAll = t.dataset.filter === 'all';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-pressed', String(isAll));
      });
      renderTaskList();
    });

    els.clearCompletedBtn.addEventListener('click', clearCompletedTasks);
    els.settingsClearCompletedBtn.addEventListener('click', clearCompletedTasks);

    els.exportJsonBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.tasks, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `taskflow-export-${getTodayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Tasks exported as JSON.', 'success');
    });

    // Modals
    els.editCloseBtn.addEventListener('click', () => els.editDialog.close());
    els.editCancelBtn.addEventListener('click', () => els.editDialog.close());
    els.editDialog.addEventListener('close', () => {
      els.editDialog.returnValue = '';
    });

    els.editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateTitleInput(els.editTaskTitle)) {
        els.editTaskTitle.classList.add('user-invalid-fallback');
        els.editTaskTitle.focus();
        return;
      }

      updateTask(els.editTaskId.value, {
        title: els.editTaskTitle.value,
        priority: els.editTaskPriority.value,
        category: els.editTaskCategory.value,
        dueDate: els.editTaskDueDate.value,
      });
    });

    els.deleteCloseBtn.addEventListener('click', () => els.deleteDialog.close());
    els.deleteDialog.addEventListener('close', () => {
      const choice = els.deleteDialog.returnValue;
      els.deleteDialog.returnValue = '';
      const targetId = state.pendingDeleteId;
      state.pendingDeleteId = null;

      if (choice === 'confirm' && targetId) {
        deleteTask(targetId);
      }
    });
  }

  function init() {
    initSidebar();
    updateThemeUI();
    setupDialogLightDismissFallback();
    bindEvents();
    refreshAllData({ showLoader: true });
  }

  init();
})();
