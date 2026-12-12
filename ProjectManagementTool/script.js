const PROJECT_KEY = "taskflow_v2_projects";
const TASK_KEY = "taskflow_v2_tasks";
const COMMENT_KEY = "taskora_comments_v1";
const NOTICE_KEY = "taskora_notices_v1";

const loadData = (key, fallback) => {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
};
let projects = loadData(PROJECT_KEY, [{id:1,name:"My First Project",description:"Your first workspace project."}]);
let tasks = loadData(TASK_KEY, []);
let comments = loadData(COMMENT_KEY, []);
let notices = loadData(NOTICE_KEY, []);
let editingTaskId = null;
let generatedPlan = [];

const $ = id => document.getElementById(id);
const statuses = ["todo","progress","completed"];
const statusNames = {todo:"To do",progress:"In progress",completed:"Completed"};

function saveAll(){
  localStorage.setItem(PROJECT_KEY,JSON.stringify(projects));
  localStorage.setItem(TASK_KEY,JSON.stringify(tasks));
  localStorage.setItem(COMMENT_KEY,JSON.stringify(comments));
  localStorage.setItem(NOTICE_KEY,JSON.stringify(notices));
}
function safe(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2600);}
function notify(message){
  notices.unshift({id:Date.now()+Math.random(),message,time:new Date().toLocaleString()});
  notices=notices.slice(0,30);saveAll();renderNotifications();
}
function openModal(id){$(id).classList.remove("hidden");}
function closeModal(id){$(id).classList.add("hidden");}
function projectName(id){return projects.find(p=>String(p.id)===String(id))?.name||"Unknown project";}
function dueRisk(task){
  if(!task.dueDate||task.status==="completed")return "none";
  const due=new Date(task.dueDate+"T23:59:59");
  const days=Math.ceil((due-new Date())/86400000);
  if(days<0)return "overdue";
  if(days<=2 && task.status!=="completed")return "high";
  if(days<=5 && task.status==="todo")return "watch";
  return "none";
}
function updateProjectOptions(){
  const filter=$("projectFilter"),select=$("taskProject"),old=filter.value||"all";
  filter.innerHTML='<option value="all">All projects</option>'+projects.map(p=>`<option value="${p.id}">${safe(p.name)}</option>`).join("");
  filter.value=projects.some(p=>String(p.id)===old)?old:"all";
  select.innerHTML=projects.map(p=>`<option value="${p.id}">${safe(p.name)}</option>`).join("");
}
function renderTaskCard(task){
  const risk=dueRisk(task);
  const current=statuses.indexOf(task.status||"todo");
  const next=statuses[(current+1)%statuses.length];
  return `<article class="task-card">
    <span class="priority ${safe(task.priority||"Medium")}">${safe(task.priority||"Medium")} priority</span>
    ${risk!=="none"?`<span class="priority High">${risk==="overdue"?"Overdue":"Deadline soon"}</span>`:""}
    <h4>${safe(task.title)}</h4><p>${safe(task.description||"No description added.")}</p>
    <div class="task-meta"><span>◇ ${safe(projectName(task.projectId))}</span><span>◉ ${safe(task.assignee||"Unassigned")}</span><span>◷ ${safe(task.dueDate||"No due date")}</span></div>
    <div class="task-actions"><button data-action="move" data-id="${task.id}">${task.status==="completed"?"↶ Reopen":"→ "+statusNames[next]}</button><button class="edit-btn" data-action="edit" data-id="${task.id}">✎ Edit</button><button data-action="discuss" data-id="${task.id}">☷ Discuss</button><button class="delete-btn" data-action="delete" data-id="${task.id}">Delete</button></div>
  </article>`;
}
function renderBoard(){
  const query=$("searchInput").value.toLowerCase().trim(),pf=$("projectFilter").value,priority=$("priorityFilter").value;
  const filtered=tasks.filter(t=>(t.title||"").toLowerCase().includes(query)||(t.assignee||"").toLowerCase().includes(query)||(t.description||"").toLowerCase().includes(query)||projectName(t.projectId).toLowerCase().includes(query))
    .filter(t=>pf==="all"||String(t.projectId)===pf).filter(t=>priority==="all"||(t.priority||"Medium")===priority);
  const targets={todo:"todoList",progress:"progressList",completed:"completedList"};
  statuses.forEach(status=>{
    const list=filtered.filter(t=>(t.status||"todo")===status);
    $(targets[status]).innerHTML=list.length?list.map(renderTaskCard).join(""):'<div class="empty-state">✧<br>No tasks here yet.</div>';
    $({todo:"todoBadge",progress:"progressBadge",completed:"completedBadge"}[status]).textContent=list.length;
  });
}
function renderStats(){
  const total=tasks.length,done=tasks.filter(t=>t.status==="completed").length,progress=tasks.filter(t=>t.status==="progress").length,risks=tasks.filter(t=>dueRisk(t)!=="none").length;
  $("totalCount").textContent=total;$("progressCount").textContent=progress;$("completedCount").textContent=done;$("riskCount").textContent=risks;
  const percent=total?Math.round(done/total*100):0;
  $("overallPercent").textContent=percent+"%";$("overallProgressBar").style.width=percent+"%";
  $("progressMessage").textContent=percent===100&&total?"Every task complete. Incredible work!":percent>=50?"You're making strong progress. Keep going!":"Every small step moves the project forward.";
  $("doneLabel").textContent=done+" completed";$("remainingLabel").textContent=(total-done)+" remaining";
  const riskTasks=tasks.filter(t=>dueRisk(t)!=="none");
  $("riskSummary").textContent=riskTasks.length?`${riskTasks.length} task(s) need attention. ${riskTasks.slice(0,2).map(t=>t.title).join(" • ")}. Review deadlines and update task status.`:"No deadline risks detected. Add due dates to get deadline insights.";
}
function progressFor(id){const list=tasks.filter(t=>String(t.projectId)===String(id));return list.length?Math.round(list.filter(t=>t.status==="completed").length/list.length*100):0;}
function renderProjects(){
  const html=projects.map(p=>{const count=tasks.filter(t=>String(t.projectId)===String(p.id)).length,percent=progressFor(p.id);return `<article class="project-card"><h3>◇ ${safe(p.name)}</h3><p>${safe(p.description||"No project description.")}</p><div class="project-meta"><span>${count} tasks</span><b>${percent}%</b></div><div class="mini-track"><span style="width:${percent}%"></span></div><button class="btn btn-secondary" data-project="${p.id}">Open board ↗</button></article>`;}).join("");
  $("projectGrid").innerHTML=html||'<div class="empty-state">Create your first project to get started.</div>';
  $("recentProjects").innerHTML=projects.slice(-3).reverse().map(p=>`<article class="project-card"><h3>◇ ${safe(p.name)}</h3><p>${safe(p.description||"Workspace project")}</p><div class="project-meta"><span>${tasks.filter(t=>String(t.projectId)===String(p.id)).length} tasks</span><b>${progressFor(p.id)}%</b></div><div class="mini-track"><span style="width:${progressFor(p.id)}%"></span></div><button class="text-btn" data-project="${p.id}">View project ↗</button></article>`).join("")||'<div class="empty-state">No projects yet.</div>';
}
function renderWorkload(){
  const counts={};tasks.forEach(t=>{const name=(t.assignee||"Unassigned").trim();counts[name]=(counts[name]||0)+1;});
  const entries=Object.entries(counts).sort((a,b)=>a[1]-b[1]);const max=Math.max(1,...entries.map(x=>x[1]));
  $("workloadList").innerHTML=entries.length?entries.map(([name,count])=>`<div class="workload-row"><b>${safe(name)}</b><div class="workload-track"><span style="width:${count/max*100}%"></span></div><strong>${count}</strong></div>`).join(""):'<div class="empty-state">No assigned tasks yet.</div>';
  if(entries.length>=2){const [light]=entries,[heavy]=entries.slice(-1);$("workloadSuggestion").textContent=heavy[1]-light[1]>=2?`Smart suggestion: ${heavy[0]} has ${heavy[1]} tasks while ${light[0]} has ${light[1]}. Consider moving one suitable task to ${light[0]}.`:`Workload looks reasonably balanced. Keep checking assignments as tasks are added.`;}
  else $("workloadSuggestion").textContent="Add tasks assigned to at least two team members to compare workload distribution.";
}
function renderDiscussion(){
  const select=$("discussionTask"),current=select.value;
  select.innerHTML=tasks.map(t=>`<option value="${t.id}">${safe(t.title)}</option>`).join("");
  if(tasks.some(t=>String(t.id)===current))select.value=current;
  const id=Number(select.value),thread=comments.filter(c=>c.taskId===id);
  $("discussionThread").innerHTML=id?(thread.length?thread.map(c=>`<div class="comment"><b>${safe(c.author)}</b><small>${safe(c.time)}</small><p>${safe(c.text)}</p></div>`).join(""):'<div class="empty-state">No comments yet. Start the conversation.</div>'):'<div class="empty-state">Create a task first to start a discussion.</div>';
}
function renderAchievements(){
  const done=tasks.filter(t=>t.status==="completed").length,projectsDone=projects.filter(p=>{const a=tasks.filter(t=>String(t.projectId)===String(p.id));return a.length&&a.every(t=>t.status==="completed");}).length;
  const items=[["🌱","First step","Create your first task.",tasks.length>=1],["⚡","Momentum","Have 5 tasks in your workspace.",tasks.length>=5],["🏆","First victory","Complete your first task.",done>=1],["💎","Five-star finisher","Complete 5 tasks.",done>=5],["🚀","Project champion","Finish an entire project.",projectsDone>=1],["🧠","Team planner","Assign tasks to 2 team members.",new Set(tasks.map(t=>t.assignee).filter(Boolean)).size>=2]];
  $("achievementGrid").innerHTML=items.map(([icon,title,desc,unlocked])=>`<article class="achievement ${unlocked?"":"locked"}"><div class="medal">${icon}</div><h3>${unlocked?"Unlocked • ":"Locked • "}${title}</h3><p>${desc}</p></article>`).join("");
}
function renderAnalytics(){
  const total=tasks.length||1,groups=[["To do",tasks.filter(t=>t.status==="todo").length],["In progress",tasks.filter(t=>t.status==="progress").length],["Completed",tasks.filter(t=>t.status==="completed").length]];
  $("statusChart").innerHTML=groups.map(([name,count])=>`<div class="chart-bar"><span>${count}</span><i style="height:${Math.max(3,count/total*100)}%"></i><small>${name}</small></div>`).join("");
  const risks=tasks.filter(t=>dueRisk(t)!=="none");
  $("riskReport").innerHTML=risks.length?risks.map(t=>`<div class="risk-item"><span>${safe(t.title)}</span><b>${dueRisk(t)==="overdue"?"OVERDUE":"DUE SOON"}</b></div>`).join(""):'<div class="empty-state">No deadline risks detected.</div>';
}
function renderNotifications(){
  $("notificationDot").style.display=notices.length?"block":"none";
  $("notificationList").innerHTML=notices.length?notices.slice(0,12).map(n=>`<div class="notification-item">${safe(n.message)}<small>${safe(n.time)}</small></div>`).join(""):'<div class="empty-state">No notifications yet.</div>';
}
function renderAll(){
  updateProjectOptions();renderBoard();renderStats();renderProjects();renderWorkload();renderDiscussion();renderAchievements();renderAnalytics();renderNotifications();
}
function showView(name){
  const views=["dashboard","board","projects","assistant","workload","discussion","achievements","analytics"];
  views.forEach(v=>$(v+"View").classList.toggle("hidden",v!==name));
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  if(name==="workload")renderWorkload();if(name==="discussion")renderDiscussion();if(name==="achievements")renderAchievements();if(name==="analytics")renderAnalytics();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id);}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal").forEach(m=>m.classList.add("hidden"));});
$("todayDate").textContent=new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
$("newProjectBtn").onclick=$("projectsNewBtn").onclick=()=>openModal("projectModal");
$("newTaskBtn").onclick=$("bannerAddTask").onclick=()=>{
  if(!projects.length){toast("Create a project first.");openModal("projectModal");return;}
  editingTaskId=null;$("taskForm").reset();$("taskModalTitle").textContent="Create a task";$("saveTaskBtn").textContent="Save task ✦";updateProjectOptions();openModal("taskModal");
};
$("projectForm").addEventListener("submit",e=>{
  e.preventDefault();const name=$("projectName").value.trim();if(!name)return;
  projects.push({id:Date.now(),name,description:$("projectDescription").value.trim()});saveAll();e.target.reset();closeModal("projectModal");renderAll();notify("New project created: "+name);toast("Project created successfully ✦");
});
$("taskForm").addEventListener("submit",e=>{
  e.preventDefault();const title=$("taskTitle").value.trim(),assignee=$("taskAssignee").value.trim();if(!title||!assignee)return;
  const data={title,description:$("taskDescription").value.trim(),projectId:Number($("taskProject").value),assignee,dueDate:$("taskDate").value,priority:$("taskPriority").value,status:$("taskStatus").value};
  if(editingTaskId!==null){const task=tasks.find(t=>t.id===editingTaskId);if(task)Object.assign(task,data);notify("Task updated: "+title);}
  else{tasks.unshift({id:Date.now(),...data});notify("New task assigned to "+assignee+": "+title);}
  saveAll();e.target.reset();closeModal("taskModal");editingTaskId=null;renderAll();toast("Task saved successfully ✦");
});
document.addEventListener("click",e=>{
  const action=e.target.closest("[data-action]");
  if(action){
    const id=Number(action.dataset.id),task=tasks.find(t=>t.id===id);if(!task)return;
    if(action.dataset.action==="move"){const i=statuses.indexOf(task.status||"todo");task.status=statuses[(i+1)%3];saveAll();renderAll();notify(`${task.title} moved to ${statusNames[task.status]}.`);toast("Task status updated.");}
    if(action.dataset.action==="delete"){if(confirm("Delete this task?")){tasks=tasks.filter(t=>t.id!==id);comments=comments.filter(c=>c.taskId!==id);saveAll();renderAll();toast("Task deleted.");}}
    if(action.dataset.action==="edit"){editingTaskId=id;updateProjectOptions();$("taskTitle").value=task.title;$("taskDescription").value=task.description||"";$("taskProject").value=task.projectId;$("taskAssignee").value=task.assignee||"";$("taskDate").value=task.dueDate||"";$("taskPriority").value=task.priority||"Medium";$("taskStatus").value=task.status||"todo";$("taskModalTitle").textContent="Edit task";$("saveTaskBtn").textContent="Update task ✦";openModal("taskModal");}
    if(action.dataset.action==="discuss"){showView("discussion");$("discussionTask").value=String(id);renderDiscussion();}
  }
  const projectBtn=e.target.closest("[data-project]");if(projectBtn){showView("board");$("projectFilter").value=String(projectBtn.dataset.project);renderBoard();}
});
$("searchInput").addEventListener("input",renderBoard);$("projectFilter").addEventListener("change",renderBoard);$("priorityFilter").addEventListener("change",renderBoard);
$("discussionTask").addEventListener("change",renderDiscussion);
$("commentForm").addEventListener("submit",e=>{
  e.preventDefault();const taskId=Number($("discussionTask").value),text=$("commentText").value.trim(),author=$("commentAuthor").value.trim();if(!taskId||!text)return;
  comments.push({id:Date.now(),taskId,author:author||"Team member",text,time:new Date().toLocaleString()});saveAll();$("commentText").value="";renderDiscussion();notify("New comment added to "+(tasks.find(t=>t.id===taskId)?.title||"a task")+".");toast("Comment posted.");
});
function buildPlan(prompt){
  const words=prompt.toLowerCase();let steps=["Clarify the goal and list the required outcomes","Break the work into smaller tasks and estimate effort","Prepare the design, resources and project structure","Build the main features in manageable stages","Test the result, collect feedback and fix issues","Review completion and document the final outcome"];
  if(words.includes("website")||words.includes("app"))steps=["Gather requirements and identify the target users","Plan pages, user flow and key features","Create the UI design and responsive layout","Build the frontend screens and interactions","Connect data storage and required backend APIs","Test forms, navigation, security and mobile layout","Deploy the application and prepare project documentation"];
  else if(words.includes("event"))steps=["Define event goals, audience and schedule","Prepare budget, venue and resource checklist","Assign responsibilities to team members","Create promotion and registration materials","Coordinate event-day activities","Collect feedback and prepare a summary report"];
  else if(words.includes("research")||words.includes("report"))steps=["Define the research question and objectives","Collect information from reliable sources","Organize findings into key themes","Analyze results and identify conclusions","Prepare the report with references","Review, proofread and submit the final report"];
  return steps;
}
$("generatePlanBtn").addEventListener("click",()=>{
  const prompt=$("aiPrompt").value.trim();if(!prompt){toast("Describe your goal first.");return;}
  generatedPlan=buildPlan(prompt);$("aiPlan").innerHTML=generatedPlan.map((s,i)=>`<div class="plan-step"><span>${i+1}</span>${safe(s)}</div>`).join("");$("addPlanTasksBtn").classList.remove("hidden");toast("Suggested plan generated ✧");
});
$("addPlanTasksBtn").addEventListener("click",()=>{
  if(!projects.length){toast("Create a project first.");openModal("projectModal");return;}
  const projectId=projects[0].id;generatedPlan.forEach((title,i)=>tasks.unshift({id:Date.now()+i,title,description:"Suggested by TASKORA planning assistant.",projectId,assignee:"Workspace User",dueDate:"",priority:"Medium",status:"todo"}));
  saveAll();renderAll();notify(generatedPlan.length+" suggested subtasks added to the board.");showView("board");toast("Action plan added to your board!");
});
$("notificationBtn").onclick=()=>{$("notificationPanel").classList.toggle("hidden");renderNotifications();};
$("closeNotifications").onclick=()=>$("notificationPanel").classList.add("hidden");
document.addEventListener("click",e=>{if(!e.target.closest("#notificationPanel")&&!e.target.closest("#notificationBtn"))$("notificationPanel").classList.add("hidden");});
renderAll();