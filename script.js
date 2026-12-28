/**
 * TaskFlow — Smart To-Do List Application (Full-Stack Edition)
 * Vanilla JavaScript using Fetch API to communicate with the Flask + SQLite
 * REST backend, with loading states, error handling, accessible modals,
 * toast notifications, theme switching, search, filtering, and sorting.
 */

(() => {
  'use strict';

  const API_BASE = '/api/tasks';
  const THEME_STORAGE_KEY = 'color-scheme';
  const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

  // Application State
  const state = {
    tasks: [],
    isLoading: false,
    loadError: null,
    filterStatus: 'all',
    filterCategory: 'all',
    searchQuery: '',
    sortBy: 'newest',
    pendingDeleteId: null,
  };

  // DOM Elements
  const els = {
    themeMeta: document.querySelector('meta[name="color-scheme"]'),
    themeToggle: document.getElementById('theme-toggle'),
    themeLabel: document.getElementById('theme-toggle-label'),

    statTotal: document.getElementById('stat-total'),
    statPending: document.getElementById('stat-pending'),
    statCompleted: document.getElementById('stat-completed'),
    statHigh: document.getElementById('stat-high'),

    progressSummary: document.getElementById('progress-summary'),
    progressPercent: document.getElementById('progress-percent'),
    progressTrack: document.getElementById('progress-bar-track'),
    progressFill: document.getElementById('progress-fill'),

    taskForm: document.getElementById('task-form'),
    taskTitleInput: document.getElementById('task-title'),
    taskPriorityInput: document.getElementById('task-priority'),
    taskCategoryInput: document.getElementById('task-category'),
    taskDueDateInput: document.getElementById('task-due-date'),
    addTaskBtn: document.getElementById('add-task-btn'),

    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    filterTabs: document.querySelectorAll('.filter-tab'),
    countAll: document.getElementById('count-all'),
    countActive: document.getElementById('count-active'),
    countCompleted: document.getElementById('count-completed'),
    filterCategorySelect: document.getElementById('filter-category'),
    sortTasksSelect: document.getElementById('sort-tasks'),
    clearCompletedBtn: document.getElementById('clear-completed-btn'),

    apiErrorBanner: document.getElementById('api-error-banner'),
    apiErrorText: document.getElementById('api-error-text'),
    retryLoadBtn: document.getElementById('retry-load-btn'),
    loadingState: document.getElementById('loading-state'),

    taskList: document.getElementById('task-list'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDescription: document.getElementById('empty-description'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),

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
     Fetch API Helper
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
      throw new Error('Unable to connect to the server. Please check your connection and try again.');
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

  function setButtonLoading(button, isLoading, loadingText, defaultHtml) {
    if (!button) return;
    button.disabled = isLoading;
    if (isLoading) {
      button.dataset.defaultHtml = button.innerHTML;
      button.textContent = loadingText;
    } else if (defaultHtml || button.dataset.defaultHtml) {
      button.innerHTML = defaultHtml || button.dataset.defaultHtml;
    }
  }

  /* ========================================================================
     Theme Management (System Default + Persistent Override)
     ======================================================================== */
  const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function getResolvedTheme() {
    const content = els.themeMeta?.content || 'light dark';
    if (content === 'dark' || content === 'light') return content;
    return darkMediaQuery.matches ? 'dark' : 'light';
  }

  function updateThemeButtonUI() {
    const resolved = getResolvedTheme();
    const nextLabel = resolved === 'dark' ? 'Light mode' : 'Dark mode';
    if (els.themeLabel) {
      els.themeLabel.textContent = nextLabel;
    }
    if (els.themeToggle) {
      els.themeToggle.setAttribute('aria-label', `Switch to ${nextLabel.toLowerCase()}`);
    }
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

    updateThemeButtonUI();
    showToast(`Switched to ${targetScheme} mode.`, 'info');
  }

  function initThemeSync() {
    updateThemeButtonUI();
    darkMediaQuery.addEventListener('change', updateThemeButtonUI);
    window.addEventListener('storage', (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        const val = event.newValue;
        els.themeMeta.content = val === 'light' || val === 'dark' ? val : 'light dark';
        updateThemeButtonUI();
      }
    });
  }

  /* ========================================================================
     Form Validation (:user-invalid + ARIA + Trimmed Empty Check)
     ======================================================================== */
  function validateTitleInput(input) {
    const trimmed = input.value.trim();
    if (!trimmed) {
      input.setCustomValidity('Please enter a task title.');
    } else {
      input.setCustomValidity('');
    }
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

  /* ========================================================================
     Toast Notifications (popover="manual" + Accessible Live Region)
     ======================================================================== */
  let activeToastTimer = null;

  function showToast(message, variant = 'info') {
    // Suppress background toasts while a modal dialog is open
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
          // Ignore if already hidden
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
        // Fallback: remains visible inside fixed .toast-region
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

  /* ========================================================================
     Dialog Polyfill / Fallback for Browsers Without `closedby="any"`
     ======================================================================== */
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
     Date Formatting Helpers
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
     Task CRUD Operations (Fetch API -> Flask + SQLite)
     ======================================================================== */
  async function fetchTasks() {
    state.isLoading = true;
    state.loadError = null;
    render();

    try {
      const data = await apiRequest(API_BASE);
      state.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    } catch (err) {
      state.loadError = err.message || 'Failed to load tasks from the server.';
    } finally {
      state.isLoading = false;
      render();
    }
  }

  async function createTask({ title, priority, category, dueDate }) {
    setButtonLoading(els.addTaskBtn, true, 'Adding...');
    try {
      const data = await apiRequest(API_BASE, {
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
      els.taskTitleInput.classList.remove('user-invalid-fallback');
      els.taskTitleInput.setAttribute('aria-invalid', 'false');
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
    checkboxEl.disabled = true;

    try {
      const data = await apiRequest(`${API_BASE}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: nextCompleted }),
      });
      const index = state.tasks.findIndex((t) => t.id === id);
      if (index !== -1) state.tasks[index] = data.task;
      render();
      showToast(nextCompleted ? 'Task marked as completed.' : 'Task marked as active.', 'info');
    } catch (err) {
      checkboxEl.checked = task.completed;
      checkboxEl.disabled = false;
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
      const data = await apiRequest(`${API_BASE}/${encodeURIComponent(id)}`, {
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
      await apiRequest(`${API_BASE}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      state.tasks = state.tasks.filter((t) => t.id !== id);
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
          apiRequest(`${API_BASE}/${encodeURIComponent(t.id)}`, { method: 'DELETE' })
        )
      );
      const removedIds = new Set(completedTasks.map((t) => t.id));
      state.tasks = state.tasks.filter((t) => !removedIds.has(t.id));
      render();
      showToast(
        `Cleared ${completedTasks.length} completed ${completedTasks.length === 1 ? 'task' : 'tasks'}.`,
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Could not clear completed tasks.', 'danger');
      await fetchTasks();
    } finally {
      setButtonLoading(els.clearCompletedBtn, false);
    }
  }

  /* ========================================================================
     Filtering, Searching & Sorting
     ======================================================================== */
  function getFilteredTasks() {
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
      if (state.filterStatus === 'active' && task.completed) return false;
      if (state.filterStatus === 'completed' && !task.completed) return false;
      if (state.filterCategory !== 'all' && task.category !== state.filterCategory) return false;

      if (query) {
        const matchesTitle = task.title.toLowerCase().includes(query);
        const matchesCategory = task.category.toLowerCase().includes(query);
        if (!matchesTitle && !matchesCategory) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (state.sortBy === 'priority') {
        const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      }
      if (state.sortBy === 'due-date') {
        if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        const cmp = a.dueDate.localeCompare(b.dueDate);
        return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function renderDashboard() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const highPriority = state.tasks.filter((t) => !t.completed && t.priority === 'high').length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    els.statTotal.textContent = String(total);
    els.statPending.textContent = String(pending);
    els.statCompleted.textContent = String(completed);
    els.statHigh.textContent = String(highPriority);

    els.countAll.textContent = String(total);
    els.countActive.textContent = String(pending);
    els.countCompleted.textContent = String(completed);

    els.progressSummary.textContent = `${completed} of ${total} ${total === 1 ? 'task' : 'tasks'} completed`;
    els.progressPercent.textContent = `${percent}%`;
    els.progressFill.style.width = `${percent}%`;
    els.progressTrack.setAttribute('aria-valuenow', String(percent));

    els.clearCompletedBtn.hidden = completed === 0;
  }

  function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = `task-item${task.completed ? ' is-completed' : ''}`;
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
    els.loadingState.hidden = !state.isLoading;

    if (state.loadError) {
      els.apiErrorText.textContent = state.loadError;
      els.apiErrorBanner.hidden = false;
    } else {
      els.apiErrorBanner.hidden = true;
    }

    if (state.isLoading) {
      els.taskList.innerHTML = '';
      els.emptyState.hidden = true;
      return;
    }

    const visibleTasks = getFilteredTasks();
    els.taskList.innerHTML = '';

    if (visibleTasks.length === 0) {
      if (state.loadError) {
        els.emptyState.hidden = true;
        return;
      }

      els.emptyState.hidden = false;
      const hasFilters =
        state.tasks.length > 0 &&
        (state.searchQuery.trim() !== '' || state.filterStatus !== 'all' || state.filterCategory !== 'all');

      if (state.tasks.length === 0) {
        els.emptyTitle.textContent = 'No tasks yet';
        els.emptyDescription.textContent = 'Add your first task above to start organizing your day with TaskFlow.';
        els.resetFiltersBtn.hidden = true;
      } else if (hasFilters) {
        els.emptyTitle.textContent = 'No matching tasks';
        els.emptyDescription.textContent = 'Try adjusting your search query or active filters.';
        els.resetFiltersBtn.hidden = false;
      } else {
        els.emptyTitle.textContent = 'All caught up!';
        els.emptyDescription.textContent = 'Nothing to show in this view.';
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

  function render() {
    renderDashboard();
    renderTaskList();
  }

  /* ========================================================================
     Event Listeners & Initialization
     ======================================================================== */
  function bindEvents() {
    els.themeToggle.addEventListener('click', toggleTheme);
    els.retryLoadBtn.addEventListener('click', fetchTasks);

    setupValidationFallback(els.taskForm);
    setupValidationFallback(els.editForm);

    els.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const isValid = validateTitleInput(els.taskTitleInput);
      if (!isValid) {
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
      state.filterCategory = 'all';
      els.searchInput.value = '';
      els.clearSearchBtn.hidden = true;
      els.filterCategorySelect.value = 'all';
      els.filterTabs.forEach((t) => {
        const isAll = t.dataset.filter === 'all';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-pressed', String(isAll));
      });
      renderTaskList();
    });

    els.clearCompletedBtn.addEventListener('click', clearCompletedTasks);

    els.editCloseBtn.addEventListener('click', () => els.editDialog.close());
    els.editCancelBtn.addEventListener('click', () => els.editDialog.close());
    els.editDialog.addEventListener('close', () => {
      els.editDialog.returnValue = '';
    });

    els.editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const isValid = validateTitleInput(els.editTaskTitle);
      if (!isValid) {
        els.editTaskTitle.classList.add('user-invalid-fallback');
        els.editTaskTitle.focus();
        return;
      }

      const id = els.editTaskId.value;
      updateTask(id, {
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
    initThemeSync();
    setupDialogLightDismissFallback();
    bindEvents();
    fetchTasks();
  }

  init();
})();
