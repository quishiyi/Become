import { dateKey, getDailyState, getLongGoals, getTimedGoals, saveDailyState, saveLongGoals, saveTimedGoals, uid } from "./storage.js";
import { closeDialog, daysUntil, initNavigation, openDialog, toast } from "./shared.js";

initNavigation();
const todayKey = dateKey();
let daily = getDailyState(todayKey);
let longGoals = getLongGoals();
let timedGoals = getTimedGoals();

function safeHtml(value = "") {
  return String(value).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
}

const longDialog = document.querySelector("#long-goal-dialog");
const longForm = document.querySelector("#long-goal-form");
const timedDialog = document.querySelector("#timed-goal-dialog");
const timedForm = document.querySelector("#timed-goal-form");

document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => closeDialog(button.closest("dialog"))));
document.querySelector("#long-progress").addEventListener("input", (event) => { document.querySelector("#progress-output").textContent = `${event.target.value}%`; });
document.querySelector("#timed-reminder-enabled").addEventListener("change", (event) => { document.querySelector("#timed-reminder-wrap").hidden = !event.target.checked; });

document.querySelector("#add-long-goal").addEventListener("click", () => openLongDialog());
document.querySelector("#add-timed-goal").addEventListener("click", () => openTimedDialog());

function openLongDialog(goal = null) {
  longForm.reset();
  document.querySelector("#long-dialog-title").textContent = goal ? "编辑长期目标" : "新增长期目标";
  document.querySelector("#long-id").value = goal?.id || "";
  document.querySelector("#long-name").value = goal?.name || "";
  document.querySelector("#long-start").value = goal?.startDate || todayKey;
  document.querySelector("#long-end").value = goal?.endDate || "";
  document.querySelector("#long-description").value = goal?.description || "";
  document.querySelector("#long-progress").value = goal?.progress ?? 0;
  document.querySelector("#progress-output").textContent = `${goal?.progress ?? 0}%`;
  document.querySelector("#long-stages").value = (goal?.stages || []).map((stage) => stage.name).join("\n");
  document.querySelector("#long-reminder").value = String(goal?.reminderDays ?? 7);
  openDialog(longDialog);
}

longForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = document.querySelector("#long-id").value;
  const startDate = document.querySelector("#long-start").value;
  const endDate = document.querySelector("#long-end").value;
  if (endDate < startDate) { toast("预计完成日期不能早于开始日期"); return; }
  const old = longGoals.find((goal) => goal.id === id);
  const oldStages = old?.stages || [];
  const stages = document.querySelector("#long-stages").value.split("\n").map((name) => name.trim()).filter(Boolean).map((name) => {
    const match = oldStages.find((stage) => stage.name === name);
    return match || { id: uid(), name, completed: false };
  });
  const goal = {
    id: id || uid(), name: document.querySelector("#long-name").value.trim(), startDate, endDate,
    description: document.querySelector("#long-description").value.trim(), progress: Number(document.querySelector("#long-progress").value),
    reminderDays: Number(document.querySelector("#long-reminder").value), stages, status: old?.status || "active",
    actualCompletedAt: old?.actualCompletedAt || null, createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  longGoals = id ? longGoals.map((item) => item.id === id ? goal : item) : [goal, ...longGoals];
  if (!saveLongGoals(longGoals)) { toast("保存失败，浏览器空间可能不足"); return; }
  closeDialog(longDialog); renderAll(); toast(id ? "目标已更新" : "目标已创建");
});

function renderLongGoals() {
  const list = document.querySelector("#long-goal-list");
  list.replaceChildren();
  document.querySelector("#long-goal-empty").hidden = longGoals.length > 0;
  longGoals.forEach((goal) => {
    const card = document.createElement("article"); card.className = `goal-card${goal.status === "completed" ? " is-complete" : ""}`; card.dataset.longId = goal.id;
    const days = daysUntil(goal.endDate);
    const stageItems = (goal.stages || []).map((stage) => `<label class="stage-row"><input type="checkbox" data-stage-id="${safeHtml(stage.id)}" ${stage.completed ? "checked" : ""}><span>${safeHtml(stage.name)}</span></label>`).join("");
    card.innerHTML = `<div class="goal-card-top"><div><span class="status-label">${goal.status === "completed" ? "已完成" : days < 0 ? "已到预计日期" : `还有 ${days} 天`}</span><h3></h3></div><strong class="progress-number">${goal.progress || 0}%</strong></div><p class="goal-description"></p><div class="progress-line"><span style="width:${goal.progress || 0}%"></span></div><div class="goal-dates"><span>${goal.startDate}</span><span>→</span><span>${goal.endDate}</span></div>${stageItems ? `<details class="stage-panel"><summary>阶段计划 ${(goal.stages || []).filter(s=>s.completed).length}/${goal.stages.length}</summary><div>${stageItems}</div></details>` : ""}<div class="card-actions"><button data-action="edit">编辑</button>${goal.status !== "completed" ? `<button data-action="complete">完成</button><button data-action="delay">延期</button>` : `<button data-action="reopen">重新开始</button>`}<button data-action="delete" class="danger-text">删除</button></div>`;
    card.querySelector("h3").textContent = goal.name;
    card.querySelector(".goal-description").textContent = goal.description || "没有额外描述";
    list.append(card);
  });
}

document.querySelector("#long-goal-list").addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-stage-id]"); if (!checkbox) return;
  const goal = longGoals.find((item) => item.id === checkbox.closest("[data-long-id]").dataset.longId);
  const stage = goal?.stages.find((item) => item.id === checkbox.dataset.stageId); if (!stage) return;
  stage.completed = checkbox.checked;
  if (goal.stages.length) goal.progress = Math.round(goal.stages.filter((item) => item.completed).length / goal.stages.length * 100);
  goal.updatedAt = new Date().toISOString(); saveLongGoals(longGoals); renderAll();
});

document.querySelector("#long-goal-list").addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]"); if (!action) return;
  const goal = longGoals.find((item) => item.id === action.closest("[data-long-id]").dataset.longId); if (!goal) return;
  if (action.dataset.action === "edit") openLongDialog(goal);
  if (action.dataset.action === "delay") { openLongDialog(goal); setTimeout(() => document.querySelector("#long-end").focus(), 0); }
  if (action.dataset.action === "complete") { goal.status = "completed"; goal.progress = 100; goal.actualCompletedAt = new Date().toISOString(); saveLongGoals(longGoals); renderAll(); toast(new Date() < new Date(`${goal.endDate}T23:59:59`) ? "目标提前完成，已记录时间" : "目标已完成，已记录时间"); }
  if (action.dataset.action === "reopen") { goal.status = "active"; goal.actualCompletedAt = null; saveLongGoals(longGoals); renderAll(); }
  if (action.dataset.action === "delete" && confirm(`删除长期目标“${goal.name}”？`)) { longGoals = longGoals.filter((item) => item.id !== goal.id); saveLongGoals(longGoals); renderAll(); }
});

const dailyForm = document.querySelector("#goal-form");
const dailyInput = document.querySelector("#goal-input");
const dailyLink = document.querySelector("#goal-link");
dailyForm.addEventListener("submit", (event) => {
  event.preventDefault(); const text = dailyInput.value.trim(); if (!text) return dailyInput.focus();
  const editId = dailyForm.dataset.editId;
  if (editId) { const goal = daily.goals.find((item) => item.id === editId); goal.text = text; goal.longGoalId = dailyLink.value || null; delete dailyForm.dataset.editId; dailyForm.querySelector("button").textContent = "添加"; }
  else daily.goals.push({ id: uid(), text, longGoalId: dailyLink.value || null, completed: false, createdAt: new Date().toISOString() });
  saveDailyState(daily, todayKey); dailyInput.value = ""; dailyLink.value = ""; renderDailyGoals();
});

function renderDailyGoals() {
  dailyLink.innerHTML = `<option value="">不关联长期目标</option>`;
  longGoals.filter((goal) => goal.status !== "completed").forEach((goal) => { const option = document.createElement("option"); option.value = goal.id; option.textContent = goal.name; dailyLink.append(option); });
  const list = document.querySelector("#goal-list"); list.replaceChildren();
  document.querySelector("#goal-empty").hidden = daily.goals.length > 0; document.querySelector("#goal-count").textContent = `${daily.goals.length} 项`;
  daily.goals.forEach((goal) => { const item = document.createElement("li"); item.className = `goal-item${goal.completed ? " is-complete" : ""}`; item.dataset.goalId = goal.id; const linked = longGoals.find((long) => long.id === goal.longGoalId); item.innerHTML = `<button class="goal-toggle" data-daily-action="toggle" aria-label="切换完成状态">✓</button><span class="goal-text"></span><span class="goal-relation"></span><button class="mini-button" data-daily-action="edit">编辑</button><button class="goal-delete" data-daily-action="delete">×</button>`; item.querySelector(".goal-text").textContent = goal.text; item.querySelector(".goal-relation").textContent = linked ? `↗ ${linked.name}` : ""; list.append(item); });
}

document.querySelector("#goal-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-daily-action]"); if (!button) return; const item = button.closest("[data-goal-id]"); const goal = daily.goals.find((entry) => entry.id === item.dataset.goalId); if (!goal) return;
  if (button.dataset.dailyAction === "toggle") goal.completed = !goal.completed;
  if (button.dataset.dailyAction === "delete") daily.goals = daily.goals.filter((entry) => entry.id !== goal.id);
  if (button.dataset.dailyAction === "edit") { dailyInput.value = goal.text; dailyLink.value = goal.longGoalId || ""; dailyForm.dataset.editId = goal.id; dailyForm.querySelector("button").textContent = "保存"; dailyInput.focus(); return; }
  saveDailyState(daily, todayKey); renderDailyGoals();
});

function renderHabits() { let count = 0; const buttons = document.querySelectorAll("[data-habit]"); buttons.forEach((button) => { const done = Boolean(daily.habits[button.dataset.habit]); button.classList.toggle("is-complete", done); button.setAttribute("aria-pressed", String(done)); if (done) count++; }); document.querySelector("#habit-count").textContent = `${count} / ${buttons.length}`; }
document.querySelector("#habit-grid").addEventListener("click", (event) => { const button = event.target.closest("[data-habit]"); if (!button) return; daily.habits[button.dataset.habit] = !daily.habits[button.dataset.habit]; saveDailyState(daily, todayKey); renderHabits(); });

function openTimedDialog(goal = null) { timedForm.reset(); document.querySelector("#timed-dialog-title").textContent = goal ? "编辑定时目标" : "新增定时目标"; document.querySelector("#timed-id").value = goal?.id || ""; document.querySelector("#timed-name").value = goal?.name || ""; document.querySelector("#timed-date").value = goal?.dueDate || todayKey; document.querySelector("#timed-time").value = goal?.dueTime || ""; document.querySelector("#timed-reminder-enabled").checked = goal?.reminderEnabled ?? true; document.querySelector("#timed-reminder").value = String(goal?.reminderMinutes ?? 60); document.querySelector("#timed-reminder-wrap").hidden = !(goal?.reminderEnabled ?? true); openDialog(timedDialog); }
timedForm.addEventListener("submit", (event) => { event.preventDefault(); const id = document.querySelector("#timed-id").value; const old = timedGoals.find((item) => item.id === id); const goal = { id: id || uid(), name: document.querySelector("#timed-name").value.trim(), dueDate: document.querySelector("#timed-date").value, dueTime: document.querySelector("#timed-time").value, reminderEnabled: document.querySelector("#timed-reminder-enabled").checked, reminderMinutes: Number(document.querySelector("#timed-reminder").value), completed: old?.completed || false, completedAt: old?.completedAt || null, createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() }; timedGoals = id ? timedGoals.map((item) => item.id === id ? goal : item) : [goal, ...timedGoals]; saveTimedGoals(timedGoals); closeDialog(timedDialog); renderAll(); toast(id ? "定时目标已更新" : "定时目标已创建"); });

function renderTimedGoals() { const list = document.querySelector("#timed-goal-list"); list.replaceChildren(); document.querySelector("#timed-goal-empty").hidden = timedGoals.length > 0; timedGoals.forEach((goal) => { const card = document.createElement("article"); card.className = `timed-card${goal.completed ? " is-complete" : ""}`; card.dataset.timedId = goal.id; card.innerHTML = `<div><span class="status-label">${goal.completed ? "已完成" : goal.reminderEnabled ? `提醒：提前 ${goal.reminderMinutes >= 1440 ? goal.reminderMinutes / 1440 + " 天" : goal.reminderMinutes / 60 + " 小时"}` : "未开启提醒"}</span><h3></h3><p>${goal.dueDate}${goal.dueTime ? ` · ${goal.dueTime}` : ""}</p></div><div class="card-actions"><button data-timed-action="edit">编辑</button><button data-timed-action="complete">${goal.completed ? "恢复" : "完成"}</button><button data-timed-action="delete" class="danger-text">删除</button></div>`; card.querySelector("h3").textContent = goal.name; list.append(card); }); }
document.querySelector("#timed-goal-list").addEventListener("click", (event) => { const button = event.target.closest("[data-timed-action]"); if (!button) return; const goal = timedGoals.find((item) => item.id === button.closest("[data-timed-id]").dataset.timedId); if (button.dataset.timedAction === "edit") return openTimedDialog(goal); if (button.dataset.timedAction === "complete") { goal.completed = !goal.completed; goal.completedAt = goal.completed ? new Date().toISOString() : null; } if (button.dataset.timedAction === "delete" && confirm(`删除定时目标“${goal.name}”？`)) timedGoals = timedGoals.filter((item) => item.id !== goal.id); saveTimedGoals(timedGoals); renderAll(); });

function renderReminders() { const list = document.querySelector("#reminder-list"); list.replaceChildren(); const dueLong = longGoals.filter((goal) => goal.status !== "completed" && goal.reminderDays > 0 && daysUntil(goal.endDate) <= goal.reminderDays); const dueTimed = timedGoals.filter((goal) => !goal.completed && goal.reminderEnabled && new Date(`${goal.dueDate}T${goal.dueTime || "23:59"}`) - new Date() <= goal.reminderMinutes * 60000); const reminders = [...dueLong.map((goal) => ({ type:"long", goal })), ...dueTimed.map((goal) => ({ type:"timed", goal }))]; document.querySelector("#reminders").hidden = reminders.length === 0; reminders.forEach(({type,goal}) => { const card = document.createElement("article"); card.className = "reminder-card"; const remaining = type === "long" ? daysUntil(goal.endDate) : null; card.innerHTML = `<div><strong></strong><p></p></div><div class="card-actions"><button data-reminder-action="complete">已完成</button><button data-reminder-action="update">${type === "long" ? "更新进度" : "修改时间"}</button>${type === "long" ? '<button data-reminder-action="delay">延期目标</button>' : ""}</div>`; card.dataset.type = type; card.dataset.id = goal.id; card.querySelector("strong").textContent = goal.name; card.querySelector("p").textContent = type === "long" ? `距离截止还有 ${Math.max(0, remaining)} 天，现在完成情况怎么样？` : "这个定时目标已经接近提醒时间。"; list.append(card); }); }
document.querySelector("#reminder-list").addEventListener("click", (event) => { const button = event.target.closest("[data-reminder-action]"); if (!button) return; const card = button.closest("[data-id]"); if (card.dataset.type === "long") { const goal = longGoals.find((item) => item.id === card.dataset.id); if (button.dataset.reminderAction === "complete") { goal.status = "completed"; goal.progress = 100; goal.actualCompletedAt = new Date().toISOString(); saveLongGoals(longGoals); renderAll(); } else openLongDialog(goal); } else { const goal = timedGoals.find((item) => item.id === card.dataset.id); if (button.dataset.reminderAction === "complete") { goal.completed = true; goal.completedAt = new Date().toISOString(); saveTimedGoals(timedGoals); renderAll(); } else openTimedDialog(goal); } });

function renderAll() { renderLongGoals(); renderDailyGoals(); renderHabits(); renderTimedGoals(); renderReminders(); }
renderAll();
