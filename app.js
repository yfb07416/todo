// ============================
// State
// ============================
const state = {
  todos: [],
  filter: {
    status: 'all',      // 'all' | 'active' | 'completed'
    priority: 'all',    // 'all' | 'high' | 'medium' | 'low'
    category: 'all',    // 'all' | string
    search: '',
    sort: 'createdDesc' // 'createdDesc' | 'createdAsc' | 'dueAsc' | 'priorityDesc'
  }
};

// ============================
// localStorage
// ============================
const STORAGE_KEY = 'todoflow_todos';

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.todos = raw ? JSON.parse(raw) : [];
  } catch {
    state.todos = [];
  }
}

function saveTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
}

// ============================
// ID Generator
// ============================
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================
// Data Helpers
// ============================
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function isOverdue(todo) {
  if (!todo.dueDate || todo.completed) return false;
  const today = new Date().toISOString().slice(0, 10);
  return todo.dueDate < today;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${y}/${m}/${d}`;
}

function getFilteredTodos() {
  const { status, priority, category, search, sort } = state.filter;

  let todos = [...state.todos];

  // Status filter
  if (status === 'active')    todos = todos.filter(t => !t.completed);
  if (status === 'completed') todos = todos.filter(t => t.completed);

  // Priority filter
  if (priority !== 'all') todos = todos.filter(t => t.priority === priority);

  // Category filter
  if (category !== 'all') todos = todos.filter(t => t.category === category);

  // Search filter
  if (search) {
    const q = search.toLowerCase();
    todos = todos.filter(t =>
      t.title.toLowerCase().includes(q) ||
      (t.category && t.category.toLowerCase().includes(q))
    );
  }

  // Sort
  todos.sort((a, b) => {
    switch (sort) {
      case 'createdAsc':
        return a.createdAt.localeCompare(b.createdAt);
      case 'dueAsc': {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      case 'priorityDesc':
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      case 'createdDesc':
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  return todos;
}

function getCategories() {
  const cats = new Set(state.todos.map(t => t.category).filter(Boolean));
  return [...cats].sort();
}

// ============================
// CRUD Operations
// ============================
function addTodo(title, priority, category, dueDate) {
  const todo = {
    id: generateId(),
    title: title.trim(),
    completed: false,
    priority,
    category: category.trim(),
    dueDate,
    createdAt: new Date().toISOString()
  };
  state.todos.unshift(todo);
  saveTodos();
  return todo;
}

function toggleTodo(id) {
  const todo = state.todos.find(t => t.id === id);
  if (todo) {
    todo.completed = !todo.completed;
    saveTodos();
  }
}

function updateTodo(id, fields) {
  const todo = state.todos.find(t => t.id === id);
  if (todo) {
    Object.assign(todo, fields);
    saveTodos();
  }
}

function deleteTodo(id) {
  state.todos = state.todos.filter(t => t.id !== id);
  saveTodos();
}

function clearCompleted() {
  const count = state.todos.filter(t => t.completed).length;
  state.todos = state.todos.filter(t => !t.completed);
  saveTodos();
  return count;
}

// ============================
// Toast
// ============================
function showToast(message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, 2500);
}

// ============================
// Render
// ============================
function render() {
  const filtered = getFilteredTodos();
  const todos = state.todos;
  const active = todos.filter(t => !t.completed).length;

  // Stats
  document.getElementById('stats-text').textContent = `${todos.length - active} / ${todos.length} 件`;

  // Active count
  document.getElementById('active-count').textContent =
    `${active} 件の未完了タスク`;

  // Update category datalist
  updateCategoryDatalist();

  // Update category filter dropdown
  updateCategoryFilter();

  // Render list
  const list = document.getElementById('todo-list');
  const emptyState = document.getElementById('empty-state');

  list.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.remove('hidden');
    list.classList.add('hidden');
  } else {
    emptyState.classList.add('hidden');
    list.classList.remove('hidden');

    filtered.forEach(todo => {
      const li = renderTodoItem(todo);
      list.appendChild(li);
    });
  }
}

function renderTodoItem(todo) {
  const overdue = isOverdue(todo);
  const li = document.createElement('li');
  li.className = `todo-item${todo.completed ? ' completed' : ''}${overdue ? ' overdue' : ''}`;
  li.dataset.id = todo.id;
  li.dataset.priority = todo.priority;

  const priorityLabel = { high: '高', medium: '中', low: '低' }[todo.priority];

  const categoryBadge = todo.category
    ? `<span class="todo-badge badge-category">${escHtml(todo.category)}</span>`
    : '';

  const dueMeta = todo.dueDate
    ? `<span class="due-date${overdue ? ' overdue-label' : ''}">📅 ${formatDate(todo.dueDate)}${overdue ? ' (期限切れ)' : ''}</span>`
    : '';

  li.innerHTML = `
    <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} aria-label="完了にする">
    <div class="todo-content">
      <div class="todo-title-row">
        <span class="todo-title">${escHtml(todo.title)}</span>
        ${categoryBadge}
        <span class="todo-badge badge-priority-${todo.priority}">${priorityLabel}</span>
      </div>
      ${dueMeta ? `<div class="todo-meta">${dueMeta}</div>` : ''}
    </div>
    <div class="todo-actions">
      <button class="action-btn edit-btn" title="編集" aria-label="編集">✎</button>
      <button class="action-btn delete-btn" title="削除" aria-label="削除">✕</button>
    </div>
  `;

  // Checkbox toggle
  li.querySelector('.todo-checkbox').addEventListener('change', () => {
    toggleTodo(todo.id);
    render();
  });

  // Edit
  li.querySelector('.edit-btn').addEventListener('click', () => {
    openEditModal(todo);
  });

  // Delete with animation
  li.querySelector('.delete-btn').addEventListener('click', () => {
    li.classList.add('removing');
    li.addEventListener('animationend', () => {
      deleteTodo(todo.id);
      render();
      showToast('タスクを削除しました');
    }, { once: true });
  });

  return li;
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateCategoryDatalist() {
  const datalist = document.getElementById('category-suggestions');
  const categories = getCategories();
  datalist.innerHTML = categories
    .map(c => `<option value="${escHtml(c)}">`)
    .join('');
}

function updateCategoryFilter() {
  const select = document.getElementById('filter-category');
  const current = state.filter.category;
  const categories = getCategories();

  select.innerHTML = `<option value="all">カテゴリ: すべて</option>` +
    categories.map(c => `<option value="${escHtml(c)}"${current === c ? ' selected' : ''}>${escHtml(c)}</option>`).join('');
}

// ============================
// Edit Modal
// ============================
function openEditModal(todo) {
  document.getElementById('edit-id').value = todo.id;
  document.getElementById('edit-title').value = todo.title;
  document.getElementById('edit-priority').value = todo.priority;
  document.getElementById('edit-category').value = todo.category;
  document.getElementById('edit-due-date').value = todo.dueDate;
  document.getElementById('edit-modal').classList.remove('hidden');
  document.getElementById('edit-title').focus();
}

function closeEditModal() {
  document.getElementById('edit-modal').classList.add('hidden');
}

// ============================
// Event Bindings
// ============================
function bindEvents() {
  // Add form
  document.getElementById('add-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('input-title').value.trim();
    if (!title) return;

    const priority = document.getElementById('input-priority').value;
    const category = document.getElementById('input-category').value;
    const dueDate = document.getElementById('input-due-date').value;

    addTodo(title, priority, category, dueDate);
    render();
    showToast('タスクを追加しました');

    // Reset form (keep priority)
    document.getElementById('input-title').value = '';
    document.getElementById('input-category').value = '';
    document.getElementById('input-due-date').value = '';
    document.getElementById('input-title').focus();
  });

  // Search
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');

  searchInput.addEventListener('input', () => {
    state.filter.search = searchInput.value;
    searchClear.classList.toggle('visible', !!searchInput.value);
    render();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.filter.search = '';
    searchClear.classList.remove('visible');
    render();
    searchInput.focus();
  });

  // Status tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.filter.status = btn.dataset.status;
      render();
    });
  });

  // Priority filter
  document.getElementById('filter-priority').addEventListener('change', e => {
    state.filter.priority = e.target.value;
    render();
  });

  // Category filter
  document.getElementById('filter-category').addEventListener('change', e => {
    state.filter.category = e.target.value;
    render();
  });

  // Sort order
  document.getElementById('sort-order').addEventListener('change', e => {
    state.filter.sort = e.target.value;
    render();
  });

  // Clear completed
  document.getElementById('clear-completed').addEventListener('click', () => {
    const count = clearCompleted();
    if (count > 0) {
      render();
      showToast(`${count} 件の完了タスクを削除しました`);
    } else {
      showToast('削除する完了タスクがありません');
    }
  });

  // Edit modal — save
  document.getElementById('edit-form').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const title = document.getElementById('edit-title').value.trim();
    if (!title) return;

    updateTodo(id, {
      title,
      priority: document.getElementById('edit-priority').value,
      category: document.getElementById('edit-category').value.trim(),
      dueDate: document.getElementById('edit-due-date').value
    });
    closeEditModal();
    render();
    showToast('タスクを更新しました');
  });

  // Edit modal — close buttons
  document.getElementById('modal-close').addEventListener('click', closeEditModal);
  document.getElementById('modal-cancel').addEventListener('click', closeEditModal);
  document.querySelector('.modal-backdrop').addEventListener('click', closeEditModal);

  // Escape key closes modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeEditModal();
  });
}

// ============================
// Init
// ============================
function init() {
  loadTodos();
  bindEvents();
  render();
}

init();
