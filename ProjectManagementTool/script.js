
const $ = id => document.getElementById(id);

const KEYS = {
  tasks: "taskora_final_tasks",
  projects: "taskora_final_projects",
  messages: "taskora_final_messages",
  notices: "taskora_final_notices",
  user: "taskora_final_user"
};

let tasks = JSON.parse(localStorage.getItem(KEYS.tasks) || "[]");
let projects = JSON.parse(localStorage.getItem(KEYS.projects) || "[]");
let messages = JSON.parse(localStorage.getItem(KEYS.messages) || "[]");
let notices = JSON.parse(localStorage.getItem(KEYS.notices) || "[]");
let currentUser = JSON.parse(localStorage.getItem(KEYS.user) || "null");
let signupMode = false;

function save() {
  localStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
  localStorage.setItem(KEYS.projects, JSON.stringify(projects));
  localStorage.setItem(KEYS.messages, JSON.stringify(messages));
  localStorage.setItem(KEYS.notices, JSON.stringify(notices));
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2600);
}

function notify(message) {
  notices.unshift({ id: Date.now(), message, time: new Date().toLocaleString() });
  notices = notices.slice(0, 30);
  save();
  renderNotifications();
}

function showAuth() {
  $("authScreen").classList.remove("hidden");
  $("app").classList.add("hidden");
}

function showApp() {
  $("authScreen").classList.add("hidden");
  $("app").classList.remove("hidden");

  const name = currentUser?.name || "Workspace User";
  $("userName").textContent = name;
  $("userAvatar").textContent = name.charAt(0).toUpperCase();
  $("todayDate").textContent = "◷ " + new Date().toLocaleDateString("en-IN", {
    day:"2-digit", month:"short", year:"numeric"
  });

  renderAll();
}

function setAuthMode(isSignup) {
  signupMode = isSignup;
  $("nameGroup").classList.toggle("hidden", !signupMode);
  $("authTitle").textContent = signupMode ? "Create your account" : "Welcome back!";
  $("authSubmit").textContent = signupMode ? "Create Account →" : "Sign In →";
  $("authSwitch").innerHTML = signupMode
    ? 'Already have an account? <a href="#" id="switchAuth">Sign in</a>'
    : 'New to TASKORA? <a href="#" id="switchAuth">Create an account</a>';

  $("switchAuth").addEventListener("click", event => {
    event.preventDefault();
    setAuthMode(!signupMode);
  });
}

$("switchAuth").addEventListener("click", event => {
  event.preventDefault();
  setAuthMode(true);
});

$("authForm").addEventListener("submit", event => {
  event.preventDefault();

  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;
  const name = $("authName").value.trim();

  if (!email || password.length < 4) {
    toast("Enter a valid email and password (minimum 4 characters).");
    return;
  }

  currentUser = {
    name: signupMode && name ? name : email.split("@")[0],
    email
  };

  localStorage.setItem(KEYS.user, JSON.stringify(currentUser));
  showApp();
  toast("Welcome to TASKORA!");
});

$("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem(KEYS.user);
  currentUser = null;
  showAuth();
  toast("You have logged out.");
});

function navigate(page) {
  document.querySelectorAll(".page").forEach(section => section.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.remove("active"));

  const target = $("page-" + page);
  if (!target) return;

  target.classList.add("active");
  const nav = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (nav) nav.classList.add("active");

  if (page === "tasks") renderTasks();
  if (page === "projects") renderProjects();
  if (page === "workload") renderWorkload();
  if (page === "discussion") renderMessages();
  if (page === "achievements") renderAchievements();
  if (page === "analytics") renderAnalytics();

  $("notificationPanel").classList.add("hidden");
}

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.go));
});

function openModal(id) {
  $(id).classList.remove("hidden");
}

function closeModal(id) {
  $(id).classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});

document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal(modal.id);
  });
});

function openTaskModal(task = null) {
  $("taskForm").reset();
  $("editTaskId").value = task?.id || "";
  $("taskModalTitle").textContent = task ? "Edit task" : "Create a task";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskAssignee").value = task?.assignee || currentUser?.name || "";
  $("taskDue").value = task?.due || "";
  $("taskPriority").value = task?.priority || "Medium";
  $("taskStatus").value = task?.status || "To Do";
  updateProjectOptions(task?.project || "");
  openModal("taskModal");
}

function updateProjectOptions(selected = "") {
  $("taskProject").innerHTML = '<option value="">General</option>' +
    projects.map(project =>
      `<option value="${project.id}" ${project.id === selected ? "selected" : ""}>${escapeHTML(project.name)}</option>`
    ).join("");
}

$("heroCreateTask").addEventListener("click", () => openTaskModal());
$("addTaskBtn").addEventListener("click", () => openTaskModal());
$("heroNewProject").addEventListener("click", () => openModal("projectModal"));
$("addProjectBtn").addEventListener("click", () => openModal("projectModal"));

$("taskForm").addEventListener("submit", event => {
  event.preventDefault();

  const id = $("editTaskId").value;
  const taskData = {
    id: id || String(Date.now()),
    title: $("taskTitle").value.trim(),
    description: $("taskDescription").value.trim(),
    assignee: $("taskAssignee").value.trim() || "Unassigned",
    due: $("taskDue").value,
    priority: $("taskPriority").value,
    status: $("taskStatus").value,
    project: $("taskProject").value,
    updated: new Date().toISOString()
  };

  if (id) {
    tasks = tasks.map(task => task.id === id ? taskData : task);
    notify("Task updated: " + taskData.title);
    toast("Task updated successfully!");
  } else {
    tasks.unshift(taskData);
    notify("New task created: " + taskData.title);
    toast("New task created!");
  }

  save();
  closeModal("taskModal");
  renderAll();
});

$("projectForm").addEventListener("submit", event => {
  event.preventDefault();

  const project = {
    id: String(Date.now()),
    name: $("projectName").value.trim(),
    description: $("projectDescription").value.trim(),
    due: $("projectDue").value,
    created: new Date().toISOString()
  };

  projects.unshift(project);
  save();
  closeModal("projectModal");
  $("projectForm").reset();
  renderAll();
  notify("New project created: " + project.name);
  toast("Project created!");
});

function getRisk(task) {
  if (task.status === "Completed" || !task.due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.due + "T00:00:00");
  const days = Math.ceil((due - today) / 86400000);
  return days <= 2;
}

function renderStats() {
  const total = tasks.length;
  const progress = tasks.filter(t => t.status === "In Progress").length;
  const completed = tasks.filter(t => t.status === "Completed").length;
  const risks = tasks.filter(getRisk).length;
  const percent = total ? Math.round(completed / total * 100) : 0;

  $("totalTasks").textContent = total;
  $("progressTasks").textContent = progress;
  $("completedTasks").textContent = completed;
  $("riskTasks").textContent = risks;
  $("progressPercent").textContent = percent + "%";
  $("overallBar").style.width = percent + "%";

  $("deadlineInsight").textContent = risks
    ? `${risks} task(s) have deadlines within two days or are overdue. Review them soon.`
    : "No urgent deadline risks detected. Keep your projects moving!";
}

function taskCard(task) {
  const priorityClass = task.priority.toLowerCase();
  const nextStatus = task.status === "To Do" ? "In Progress" :
    task.status === "In Progress" ? "Completed" : "To Do";

  return `
    <article class="task-card">
      <h4>${escapeHTML(task.title)}</h4>
      <p>${escapeHTML(task.description || "No description added.")}</p>
      <div class="task-meta">
        <span class="tag ${priorityClass}">${escapeHTML(task.priority)}</span>
        <span class="tag">${escapeHTML(task.assignee)}</span>
        ${task.due ? `<span class="tag">${escapeHTML(task.due)}</span>` : ""}
        ${getRisk(task) ? '<span class="tag high">Deadline risk</span>' : ""}
      </div>
      <div class="task-actions">
        <button data-action="next" data-id="${task.id}">Move → ${nextStatus}</button>
        <button data-action="edit" data-id="${task.id}">Edit</button>
        <button data-action="delete" data-id="${task.id}">Delete</button>
      </div>
    </article>`;
}

function renderTasks() {
  const search = ($("taskSearch").value || "").toLowerCase();
  const filter = $("taskFilter").value;

  const filtered = tasks.filter(task => {
    const matchesText = (task.title + " " + task.description + " " + task.assignee).toLowerCase().includes(search);
    const matchesPriority = filter === "all" || task.priority === filter;
    return matchesText && matchesPriority;
  });

  const groups = [
    ["To Do", "todoList", "todoCount"],
    ["In Progress", "doingList", "doingCount"],
    ["Completed", "doneList", "doneCount"]
  ];

  groups.forEach(([status, listId, countId]) => {
    const items = filtered.filter(task => task.status === status);
    $(countId).textContent = items.length;
    $(listId).innerHTML = items.length
      ? items.map(taskCard).join("")
      : '<div class="empty-state">No tasks here yet.</div>';
  });

  document.querySelectorAll(".task-actions button").forEach(button => {
    button.addEventListener("click", () => {
      const task = tasks.find(item => item.id === button.dataset.id);
      if (!task) return;

      if (button.dataset.action === "edit") openTaskModal(task);

      if (button.dataset.action === "delete") {
        if (confirm("Delete this task?")) {
          tasks = tasks.filter(item => item.id !== task.id);
          save();
          renderAll();
          notify("Task deleted: " + task.title);
        }
      }

      if (button.dataset.action === "next") {
        task.status = task.status === "To Do" ? "In Progress" :
          task.status === "In Progress" ? "Completed" : "To Do";
        task.updated = new Date().toISOString();
        save();
        renderAll();
        notify(task.title + " moved to " + task.status);
        toast("Task status updated!");
      }
    });
  });
}

$("taskSearch").addEventListener("input", renderTasks);
$("taskFilter").addEventListener("change", renderTasks);

function renderRecent() {
  const recent = tasks.slice(0, 5);
  $("recentTasks").className = "recent-list" + (recent.length ? "" : " empty-state");
  $("recentTasks").innerHTML = recent.length
    ? recent.map(task => `
      <div class="recent-item">
        <div><strong>${escapeHTML(task.title)}</strong><br><small>${escapeHTML(task.assignee)}</small></div>
        <span class="tag">${escapeHTML(task.status)}</span>
      </div>`).join("")
    : "No tasks yet. Create your first task!";
}

function renderProjects() {
  $("projectGrid").innerHTML = projects.length
    ? projects.map(project => {
      const count = tasks.filter(task => task.project === project.id).length;
      return `
        <article class="project-card">
          <span class="tag">✦ PROJECT</span>
          <h3>${escapeHTML(project.name)}</h3>
          <p>${escapeHTML(project.description || "No project description.")}</p>
          <p class="project-date">${project.due ? "Target: " + escapeHTML(project.due) : "No target date"} · ${count} tasks</p>
          <div class="task-actions" style="margin-top:15px">
            <button data-project-delete="${project.id}">Delete project</button>
          </div>
        </article>`;
    }).join("")
    : '<div class="panel empty-state">No projects yet. Create your first project!</div>';

  document.querySelectorAll("[data-project-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("Delete this project? Its tasks will remain under General.")) return;
      const id = button.dataset.projectDelete;
      projects = projects.filter(project => project.id !== id);
      tasks = tasks.map(task => task.project === id ? { ...task, project: "" } : task);
      save();
      renderAll();
      toast("Project deleted.");
    });
  });
}

$("generatePlan").addEventListener("click", () => {
  const prompt = $("aiPrompt").value.trim();
  if (!prompt) {
    toast("Describe your task first.");
    return;
  }

  const words = prompt.split(/\s+/).length;
  const steps = [
    "Break the goal into smaller, manageable tasks.",
    "Identify the most important task and start with it.",
    "Set a realistic deadline for each step.",
    "Work in focused sessions and take short breaks.",
    "Review your progress and adjust the plan if needed."
  ];

  if (/presentation|ppt|slides/i.test(prompt)) {
    steps.splice(1, 1, "Create an outline and organize the main topics.");
    steps.splice(2, 1, "Prepare slides with clear points and useful visuals.");
  } else if (/website|app|project|code/i.test(prompt)) {
    steps.splice(1, 1, "Plan the design, features and required components.");
    steps.splice(2, 1, "Build one feature at a time and test your progress.");
  }

  $("aiResult").innerHTML = `
    <p><strong>Your goal:</strong> ${escapeHTML(prompt)}</p>
    <p><strong>Suggested plan:</strong></p>
    <ol>${steps.map(step => `<li>${escapeHTML(step)}</li>`).join("")}</ol>
    <p><strong>Tip:</strong> Start with one small action today.</p>
    <small class="muted">Demo assistant: suggestions are generated using simple rules, not an external AI service.</small>`;
});

function renderWorkload() {
  const counts = {};
  tasks.filter(task => task.status !== "Completed").forEach(task => {
    const name = task.assignee || "Unassigned";
    counts[name] = (counts[name] || 0) + 1;
  });

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(item => item[1]));

  $("workloadList").innerHTML = entries.length
    ? entries.map(([name, count]) => `
      <div class="workload-row">
        <strong>${escapeHTML(name)}</strong>
        <div class="workload-bar"><div style="width:${count / max * 100}%"></div></div>
        <span>${count}</span>
      </div>`).join("")
    : '<p class="empty-state">No active tasks to balance yet.</p>';

  const average = entries.length ? tasks.filter(t => t.status !== "Completed").length / entries.length : 0;
  const busiest = entries[0];
  $("workloadInsight").textContent = entries.length
    ? `There are ${entries.length} active assignee(s). Average active tasks per person: ${average.toFixed(1)}. ${busiest[1] > average * 1.5 ? busiest[0] + " has the highest workload. Consider redistributing some tasks." : "The current workload looks reasonably balanced."}`
    : "Add tasks with assignee names to view workload.";
}

$("balanceBtn").addEventListener("click", () => {
  renderWorkload();
  toast("Workload analysis updated!");
});

$("discussionForm").addEventListener("submit", event => {
  event.preventDefault();
  const message = $("discussionInput").value.trim();
  if (!message) return;

  messages.push({
    id: Date.now(),
    author: currentUser?.name || "Workspace User",
    message,
    time: new Date().toLocaleString()
  });

  save();
  $("discussionInput").value = "";
  renderMessages();
  notify("New discussion message posted.");
});

function renderMessages() {
  $("discussionMessages").innerHTML = messages.length
    ? messages.map(item => `
      <div class="message">
        <strong>${escapeHTML(item.author)}</strong>
        <p>${escapeHTML(item.message)}</p>
        <small>${escapeHTML(item.time)}</small>
      </div>`).join("")
    : '<div class="empty-state">No discussions yet. Start the conversation!</div>';

  $("discussionMessages").scrollTop = $("discussionMessages").scrollHeight;
}

function getBadges() {
  const completed = tasks.filter(task => task.status === "Completed").length;
  return [
    { icon:"🌱", name:"First Step", description:"Create your first task.", unlocked:tasks.length >= 1 },
    { icon:"🎯", name:"Task Starter", description:"Complete your first task.", unlocked:completed >= 1 },
    { icon:"🔥", name:"On a Roll", description:"Complete 5 tasks.", unlocked:completed >= 5 },
    { icon:"🏆", name:"Task Champion", description:"Complete 10 tasks.", unlocked:completed >= 10 },
    { icon:"🚀", name:"Project Builder", description:"Create 3 projects.", unlocked:projects.length >= 3 },
    { icon:"🤝", name:"Team Player", description:"Post your first discussion.", unlocked:messages.length >= 1 }
  ];
}

function renderAchievements() {
  $("achievementGrid").innerHTML = getBadges().map(badge => `
    <div class="badge-card ${badge.unlocked ? "" : "locked"}">
      <div class="medal">${badge.icon}</div>
      <h3>${badge.name}</h3>
      <p>${badge.description}</p>
      <span class="tag">${badge.unlocked ? "UNLOCKED ✓" : "LOCKED"}</span>
    </div>`).join("");
}

function renderAnalytics() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === "Completed").length;
  const progress = tasks.filter(t => t.status === "In Progress").length;
  const todo = tasks.filter(t => t.status === "To Do").length;
  const rate = total ? Math.round(completed / total * 100) : 0;

  $("analyticsTotal").textContent = total;
  $("analyticsRate").textContent = rate + "%";
  $("analyticsProjects").textContent = projects.length;
  $("analyticsWins").textContent = getBadges().filter(b => b.unlocked).length;

  const rows = [
    ["To Do", todo], ["In Progress", progress], ["Completed", completed]
  ];

  $("analyticsBars").innerHTML = rows.map(([name, count]) => `
    <div class="chart-row">
      <strong>${name}</strong>
      <div class="chart-track"><div style="width:${total ? count / total * 100 : 0}%"></div></div>
      <span>${count}</span>
    </div>`).join("");
}

function renderNotifications() {
  $("notificationDot").style.display = notices.length ? "block" : "none";
  $("notificationList").innerHTML = notices.length
    ? notices.map(item => `<div class="notification-item">${escapeHTML(item.message)}<br><small>${escapeHTML(item.time)}</small></div>`).join("")
    : '<p class="empty-state">You are all caught up!</p>';
}

$("notificationBtn").addEventListener("click", () => {
  $("notificationPanel").classList.toggle("hidden");
  renderNotifications();
});

$("clearNotifications").addEventListener("click", () => {
  notices = [];
  save();
  renderNotifications();
});

function renderAll() {
  updateProjectOptions();
  renderStats();
  renderTasks();
  renderRecent();
  renderProjects();
  renderWorkload();
  renderMessages();
  renderAchievements();
  renderAnalytics();
  renderNotifications();
}

if (currentUser) {
  showApp();
} else {
  showAuth();
  setAuthMode(false);
}
