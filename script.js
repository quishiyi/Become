const today = new Date();
const dateKey = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");
const storageKey = `become:daily:${dateKey}`;

const defaultState = {
  goals: [],
  habits: {
    read: false,
    exercise: false,
    focus: false,
    sleep: false,
  },
};

const elements = {
  date: document.querySelector("#today-date"),
  greeting: document.querySelector("#greeting"),
  goalForm: document.querySelector("#goal-form"),
  goalInput: document.querySelector("#goal-input"),
  goalList: document.querySelector("#goal-list"),
  goalEmpty: document.querySelector("#goal-empty"),
  goalCount: document.querySelector("#goal-count"),
  habitGrid: document.querySelector("#habit-grid"),
  habitCount: document.querySelector("#habit-count"),
  progressLabel: document.querySelector("#progress-label"),
  progressPercent: document.querySelector("#progress-percent"),
  progressTrack: document.querySelector("#progress-track"),
  progressBar: document.querySelector("#progress-bar"),
  toast: document.querySelector("#toast"),
};

let state = loadState();
let toastTimer;

function loadState() {
  try {
    const savedState = localStorage.getItem(storageKey);
    if (!savedState) return structuredClone(defaultState);

    const parsedState = JSON.parse(savedState);
    return {
      goals: Array.isArray(parsedState.goals) ? parsedState.goals : [],
      habits: { ...defaultState.habits, ...parsedState.habits },
    };
  } catch (error) {
    console.warn("无法读取本地数据，将使用空白状态。", error);
    return structuredClone(defaultState);
  }
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch (error) {
    showToast("浏览器未能保存数据，请检查隐私设置");
    console.warn("无法保存本地数据。", error);
  }
}

function renderDate() {
  elements.date.textContent = new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(today);

  const hour = today.getHours();
  if (hour < 6) elements.greeting.textContent = "夜深了，也要照顾好自己";
  else if (hour < 12) elements.greeting.textContent = "早上好，今天也要向前一点";
  else if (hour < 18) elements.greeting.textContent = "下午好，记得看见自己的进步";
  else elements.greeting.textContent = "晚上好，为今天留下一个脚印";
}

function renderGoals() {
  elements.goalList.replaceChildren();
  elements.goalEmpty.hidden = state.goals.length > 0;
  elements.goalCount.textContent = `${state.goals.length} 项`;

  state.goals.forEach((goal) => {
    const item = document.createElement("li");
    item.className = `goal-item${goal.completed ? " is-complete" : ""}`;
    item.dataset.goalId = goal.id;

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "goal-toggle";
    toggleButton.setAttribute("aria-label", goal.completed ? "标记为未完成" : "标记为完成");
    toggleButton.setAttribute("aria-pressed", String(goal.completed));
    toggleButton.textContent = "✓";

    const text = document.createElement("span");
    text.className = "goal-text";
    text.textContent = goal.text;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "goal-delete";
    deleteButton.setAttribute("aria-label", `删除目标：${goal.text}`);
    deleteButton.textContent = "×";

    item.append(toggleButton, text, deleteButton);
    elements.goalList.append(item);
  });
}

function renderHabits() {
  const habitButtons = elements.habitGrid.querySelectorAll("[data-habit]");
  let completedCount = 0;

  habitButtons.forEach((button) => {
    const isComplete = Boolean(state.habits[button.dataset.habit]);
    button.classList.toggle("is-complete", isComplete);
    button.setAttribute("aria-pressed", String(isComplete));
    if (isComplete) completedCount += 1;
  });

  elements.habitCount.textContent = `${completedCount} / ${habitButtons.length}`;
}

function renderProgress() {
  const completedGoals = state.goals.filter((goal) => goal.completed).length;
  const completedHabits = Object.values(state.habits).filter(Boolean).length;
  const totalItems = state.goals.length + Object.keys(state.habits).length;
  const completedItems = completedGoals + completedHabits;
  const percentage = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);

  elements.progressLabel.textContent = `${completedItems} / ${totalItems}`;
  elements.progressPercent.textContent = `${percentage}%`;
  elements.progressBar.style.width = `${percentage}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(percentage));
}

function render() {
  renderGoals();
  renderHabits();
  renderProgress();
}

function addGoal(text) {
  state.goals.push({
    id: crypto.randomUUID(),
    text,
    completed: false,
  });
  saveState();
  render();
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("is-visible");
  }, 2200);
}

elements.goalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const goalText = elements.goalInput.value.trim();
  if (!goalText) {
    elements.goalInput.focus();
    return;
  }

  addGoal(goalText);
  elements.goalInput.value = "";
  elements.goalInput.focus();
});

elements.goalList.addEventListener("click", (event) => {
  const item = event.target.closest("[data-goal-id]");
  if (!item) return;

  const goal = state.goals.find((entry) => entry.id === item.dataset.goalId);
  if (!goal) return;

  if (event.target.closest(".goal-toggle")) {
    goal.completed = !goal.completed;
  } else if (event.target.closest(".goal-delete")) {
    state.goals = state.goals.filter((entry) => entry.id !== goal.id);
  } else {
    return;
  }

  saveState();
  render();
});

elements.habitGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-habit]");
  if (!button) return;

  const habitName = button.dataset.habit;
  state.habits[habitName] = !state.habits[habitName];
  saveState();
  render();
});

document.querySelectorAll("[data-module]").forEach((button) => {
  button.addEventListener("click", () => {
    showToast(`${button.dataset.module}将在下一阶段开放`);
  });
});

renderDate();
render();
