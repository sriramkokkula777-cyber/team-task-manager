const API_BASE = '/api';

// Utility for fetching
async function apiFetch(endpoint, options = {}) {
    function getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }

    const headers = {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken'),
        ...(options.headers || {})
    };

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (!res.ok) {
        let err;
        try { err = await res.json(); } catch(e) { err = { error: 'An error occurred' }; }
        throw err;
    }
    // If it's a 204 No Content, don't try to parse JSON
    if (res.status === 204) return {};
    try { return await res.json(); } catch(e) { return {}; }
}

let currentUser = null;

window.addEventListener('hashchange', navigate);
window.addEventListener('load', navigate);

async function navigate() {
    const hash = window.location.hash || '#dashboard';
    const app = document.getElementById('app');
    
    try {
        currentUser = await apiFetch('/auth/user/');
    } catch (e) {
        currentUser = null;
    }

    if (!currentUser && hash !== '#login' && hash !== '#signup') {
        window.location.hash = '#login';
        return;
    }

    if (currentUser && (hash === '#login' || hash === '#signup')) {
        window.location.hash = '#dashboard';
        return;
    }

    if (hash === '#login') renderLogin(app);
    else if (hash === '#signup') renderSignup(app);
    else if (hash === '#dashboard') renderDashboard(app);
    else if (hash === '#projects') renderProjects(app);
    else renderDashboard(app); 
}

function renderLogin(app) {
    app.innerHTML = `
        <div class="auth-wrapper">
            <div class="glass-card auth-card">
                <h2>Login</h2>
                <form id="loginForm">
                    <input type="text" id="username" placeholder="Username" required>
                    <input type="password" id="password" placeholder="Password" required>
                    <button type="submit">Sign In</button>
                    <div class="form-footer">
                        Don't have an account? <a href="#signup">Sign up</a>
                    </div>
                </form>
            </div>
        </div>
    `;
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        try {
            await apiFetch('/auth/login/', {
                method: 'POST',
                body: JSON.stringify({ username, password })
            });
            window.location.hash = '#dashboard';
        } catch (e) {
            alert('Login failed: ' + JSON.stringify(e));
        }
    });
}

function renderSignup(app) {
    app.innerHTML = `
        <div class="auth-wrapper">
            <div class="glass-card auth-card">
                <h2>Create Account</h2>
                <form id="signupForm">
                    <input type="text" id="username" placeholder="Username" required>
                    <input type="email" id="email" placeholder="Email" required>
                    <input type="password" id="password" placeholder="Password" required>
                    <button type="submit">Sign Up</button>
                    <div class="form-footer">
                        Already have an account? <a href="#login">Login</a>
                    </div>
                </form>
            </div>
        </div>
    `;
    document.getElementById('signupForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        try {
            await apiFetch('/auth/register/', {
                method: 'POST',
                body: JSON.stringify({ username, email, password })
            });
            window.location.hash = '#dashboard';
        } catch (e) {
            alert('Signup failed: ' + JSON.stringify(e));
        }
    });
}

function getAppLayout(contentHTML) {
    return `
        <div class="app-container">
            <div class="sidebar">
                <h2>Task Manager</h2>
                <ul class="nav-links">
                    <li><a href="#dashboard" class="${window.location.hash === '#dashboard' ? 'active' : ''}">Dashboard</a></li>
                    <li><a href="#projects" class="${window.location.hash === '#projects' ? 'active' : ''}">Projects</a></li>
                </ul>
                <div style="margin-top: auto;">
                    <p style="margin-bottom: 12px; color: var(--text-secondary)">Signed in as <strong>${currentUser.username}</strong></p>
                    <button class="secondary small" id="logoutBtn">Logout</button>
                </div>
            </div>
            <div class="main-content">
                ${contentHTML}
            </div>
        </div>
        <div id="modalContainer"></div>
    `;
}

async function handleLogout() {
    await apiFetch('/auth/logout/', { method: 'POST' });
    window.location.hash = '#login';
}

async function renderDashboard(app) {
    app.innerHTML = `
        <div class="loader-container"><div class="loader"></div></div>
    `;
    
    try {
        const tasks = await apiFetch('/tasks/');
        const todoTasks = tasks.filter(t => t.status === 'TODO');
        const inProgressTasks = tasks.filter(t => t.status === 'IN_PROGRESS');
        const doneTasks = tasks.filter(t => t.status === 'DONE');

        const content = `
            <div class="board-header">
                <h1>My Tasks</h1>
                <button class="small" onclick="openNewTaskModal()">+ New Task</button>
            </div>
            
            <div class="kanban-board">
                <div class="kanban-col">
                    <h3>To Do (${todoTasks.length})</h3>
                    ${todoTasks.map(taskCardHTML).join('')}
                </div>
                <div class="kanban-col">
                    <h3>In Progress (${inProgressTasks.length})</h3>
                    ${inProgressTasks.map(taskCardHTML).join('')}
                </div>
                <div class="kanban-col">
                    <h3>Done (${doneTasks.length})</h3>
                    ${doneTasks.map(taskCardHTML).join('')}
                </div>
            </div>
        `;
        
        app.innerHTML = getAppLayout(content);
        document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    } catch (e) {
        app.innerHTML = getAppLayout(`<h1>Error loading dashboard</h1>`);
        document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    }
}

function taskCardHTML(task) {
    return `
        <div class="task-card" onclick="openTaskModal(${task.id})">
            <div class="task-title">${escapeHTML(task.title)}</div>
            ${task.description ? `<div class="task-desc">${escapeHTML(task.description).substring(0, 50)}...</div>` : ''}
            <div class="task-meta">
                <span class="status-badge status-${task.status}">${task.status.replace('_', ' ')}</span>
            </div>
        </div>
    `;
}

async function renderProjects(app) {
    app.innerHTML = `<div class="loader-container"><div class="loader"></div></div>`;
    try {
        const projects = await apiFetch('/projects/');
        const content = `
            <div class="board-header">
                <h1>Projects</h1>
                <button class="small" onclick="openNewProjectModal()">+ New Project</button>
            </div>
            <div class="task-grid">
                ${projects.map(p => `
                    <div class="glass-card" style="padding: 24px;">
                        <h3>${escapeHTML(p.name)}</h3>
                        <p class="task-desc" style="margin-top: 8px;">${escapeHTML(p.description || '')}</p>
                    </div>
                `).join('')}
            </div>
        `;
        app.innerHTML = getAppLayout(content);
        document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    } catch (e) {
        app.innerHTML = getAppLayout(`<h1>Error loading projects</h1>`);
        document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    }
}

function escapeHTML(str) {
    if(!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag]));
}

// Modal Functions
function showModal(title, content) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
        <div class="glass-card modal-content">
            <div class="modal-header">
                <h2>${title}</h2>
                <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">&times;</button>
            </div>
            ${content}
        </div>
    `;
    document.getElementById('modalContainer').appendChild(modal);
    return modal;
}

window.openNewProjectModal = () => {
    const modal = showModal('New Project', `
        <form id="newProjectForm">
            <input type="text" id="p_name" placeholder="Project Name" required>
            <textarea id="p_desc" placeholder="Description" rows="3"></textarea>
            <button type="submit">Create Project</button>
        </form>
    `);
    document.getElementById('newProjectForm').onsubmit = async (e) => {
        e.preventDefault();
        try {
            await apiFetch('/projects/', {
                method: 'POST',
                body: JSON.stringify({
                    name: document.getElementById('p_name').value,
                    description: document.getElementById('p_desc').value
                })
            });
            modal.remove();
            navigate(); // reload
        } catch (e) { alert('Error: ' + JSON.stringify(e)); }
    };
};

window.openNewTaskModal = async () => {
    try {
        const projects = await apiFetch('/projects/');
        if (projects.length === 0) {
            alert("You need to create a project first!");
            return;
        }
        const modal = showModal('New Task', `
            <form id="newTaskForm">
                <input type="text" id="t_title" placeholder="Task Title" required>
                <textarea id="t_desc" placeholder="Description" rows="3"></textarea>
                <select id="t_project" required>
                    <option value="">Select Project</option>
                    ${projects.map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('')}
                </select>
                <select id="t_status">
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="DONE">Done</option>
                </select>
                <button type="submit">Create Task</button>
            </form>
        `);
        document.getElementById('newTaskForm').onsubmit = async (e) => {
            e.preventDefault();
            try {
                await apiFetch('/tasks/', {
                    method: 'POST',
                    body: JSON.stringify({
                        title: document.getElementById('t_title').value,
                        description: document.getElementById('t_desc').value,
                        project: document.getElementById('t_project').value,
                        status: document.getElementById('t_status').value,
                    })
                });
                modal.remove();
                navigate(); // reload
            } catch (e) { alert('Error: ' + JSON.stringify(e)); }
        };
    } catch (e) {}
};

window.openTaskModal = async (taskId) => {
    try {
        const task = await apiFetch(`/tasks/${taskId}/`);
        const projects = await apiFetch('/projects/');
        const modal = showModal('Edit Task', `
            <form id="editTaskForm">
                <input type="text" id="e_title" value="${escapeHTML(task.title)}" required>
                <textarea id="e_desc" rows="3">${escapeHTML(task.description || '')}</textarea>
                <select id="e_project" required>
                    ${projects.map(p => `<option value="${p.id}" ${p.id === task.project ? 'selected' : ''}>${escapeHTML(p.name)}</option>`).join('')}
                </select>
                <select id="e_status">
                    <option value="TODO" ${task.status === 'TODO' ? 'selected' : ''}>To Do</option>
                    <option value="IN_PROGRESS" ${task.status === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
                    <option value="DONE" ${task.status === 'DONE' ? 'selected' : ''}>Done</option>
                </select>
                <div class="flex-row" style="margin-top: 16px;">
                    <button type="submit">Save Changes</button>
                    <button type="button" class="secondary" onclick="deleteTask(${task.id}, this.closest('.modal-overlay'))">Delete</button>
                </div>
            </form>
        `);
        document.getElementById('editTaskForm').onsubmit = async (e) => {
            e.preventDefault();
            try {
                await apiFetch(`/tasks/${task.id}/`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        title: document.getElementById('e_title').value,
                        description: document.getElementById('e_desc').value,
                        project: document.getElementById('e_project').value,
                        status: document.getElementById('e_status').value,
                    })
                });
                modal.remove();
                navigate(); // reload
            } catch (e) { alert('Error: ' + JSON.stringify(e)); }
        };
    } catch (e) {}
};

window.deleteTask = async (taskId, modal) => {
    if (confirm("Are you sure you want to delete this task?")) {
        try {
            await apiFetch(`/tasks/${taskId}/`, { method: 'DELETE' });
            modal.remove();
            navigate();
        } catch (e) { alert('Error deleting task'); }
    }
};
