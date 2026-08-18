import { dateKey, getEntries, saveEntries, uid } from "./storage.js";
import { closeDialog, formatDate, formatTime, initNavigation, openDialog, toast } from "./shared.js";
import { compressImage } from "./images.js";

initNavigation();
let entries = getEntries();
let activeFilter = "all";
let pendingPhotos = [];
const dialog = document.querySelector("#record-dialog");
const form = document.querySelector("#record-form");
const categoryConfig = {
  study: { icon:"📚", name:"学习记录", title:"学习主题", content:"学习内容", detail:"今天的收获", next:"接下来想继续了解" },
  project: { icon:"💻", name:"项目记录", title:"项目或任务", content:"本次完成内容", detail:"当前进度与思考", next:"下一步计划" },
  life: { icon:"☁️", name:"生活日记", title:"今天的一句话标题", content:"今天发生的事情", detail:"此刻的想法", next:"想留给明天的话" },
  quick: { icon:"○", name:"随手记录", title:"标题（可选）", content:"记录内容", detail:"补充想法（可选）", next:"给明天的话（可选）" },
};

document.querySelectorAll("[data-create-record]").forEach((button) => button.addEventListener("click", () => openRecordDialog(button.dataset.createRecord)));
document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => closeDialog(dialog)));

function localDateTimeValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date - offset).toISOString().slice(0, 19);
}

function openRecordDialog(category, entry = null) {
  const config = categoryConfig[category]; form.reset(); pendingPhotos = [...(entry?.photos || [])];
  document.querySelector("#record-id").value = entry?.id || ""; document.querySelector("#record-category").value = category;
  document.querySelector("#record-dialog-title").textContent = entry ? `编辑${config.name}` : `新建${config.name}`;
  document.querySelector("#record-kicker").textContent = config.name;
  document.querySelector("#record-title-label").firstChild.textContent = config.title; document.querySelector("#record-content-label").firstChild.textContent = config.content; document.querySelector("#record-detail-label").firstChild.textContent = config.detail; document.querySelector("#record-next-label").firstChild.textContent = config.next;
  document.querySelector("#record-mood-label").hidden = category !== "life";
  document.querySelector("#record-title").required = category !== "quick";
  document.querySelector("#record-title").value = entry?.title || ""; document.querySelector("#record-content").value = entry?.content || ""; document.querySelector("#record-detail").value = entry?.detail || ""; document.querySelector("#record-next").value = entry?.nextStep || ""; document.querySelector("#record-mood").value = entry?.mood || "😊"; document.querySelector("#record-time").value = localDateTimeValue(entry ? new Date(entry.createdAt) : new Date());
  renderPhotoPreview(); openDialog(dialog);
}

document.querySelector("#record-photos").addEventListener("change", async (event) => {
  const files = [...event.target.files].slice(0, Math.max(0, 3 - pendingPhotos.length));
  if (!files.length) return;
  toast("正在处理照片…");
  try { for (const file of files) pendingPhotos.push(await compressImage(file)); renderPhotoPreview(); toast("照片已准备好"); }
  catch (error) { console.warn(error); toast("这张照片无法读取"); }
  event.target.value = "";
});

function renderPhotoPreview() { const preview = document.querySelector("#photo-preview"); preview.replaceChildren(); pendingPhotos.forEach((source, index) => { const item = document.createElement("div"); item.innerHTML = `<img alt="待保存的照片 ${index + 1}" /><button type="button" aria-label="移除照片">×</button>`; item.querySelector("img").src = source; item.querySelector("button").addEventListener("click", () => { pendingPhotos.splice(index, 1); renderPhotoPreview(); }); preview.append(item); }); }

form.addEventListener("submit", (event) => {
  event.preventDefault(); const id = document.querySelector("#record-id").value; const category = document.querySelector("#record-category").value; const old = entries.find((entry) => entry.id === id); const createdAt = new Date(document.querySelector("#record-time").value);
  const entry = { id: id || uid(), category, title: document.querySelector("#record-title").value.trim(), content: document.querySelector("#record-content").value.trim(), detail: document.querySelector("#record-detail").value.trim(), nextStep: document.querySelector("#record-next").value.trim(), mood: category === "life" ? document.querySelector("#record-mood").value : "", status: old?.status || { icon: categoryConfig[category].icon, label: categoryConfig[category].name }, photos: pendingPhotos, dateKey: dateKey(createdAt), createdAt: createdAt.toISOString(), updatedAt: new Date().toISOString() };
  entries = id ? entries.map((item) => item.id === id ? entry : item) : [entry, ...entries];
  if (!saveEntries(entries)) { toast("保存失败：照片可能占用了过多浏览器空间"); return; }
  closeDialog(dialog); renderTimeline(); toast(id ? "记录已更新" : "记录已保存");
});

document.querySelector("#record-filters").addEventListener("click", (event) => { const button = event.target.closest("[data-filter]"); if (!button) return; activeFilter = button.dataset.filter; document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("is-active", item === button)); renderTimeline(); });

function groupByDate(items) { return items.reduce((map, entry) => { const key = entry.dateKey || dateKey(new Date(entry.createdAt)); map.set(key, [...(map.get(key) || []), entry]); return map; }, new Map()); }
function normalizeCategory(entry) { return entry.category || "quick"; }

function renderTimeline() {
  const container = document.querySelector("#timeline-groups"); container.replaceChildren();
  const filtered = [...entries].filter((entry) => activeFilter === "all" || normalizeCategory(entry) === activeFilter).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  document.querySelector("#timeline-count").textContent = `${filtered.length} 条`; document.querySelector("#timeline-empty").hidden = filtered.length > 0;
  groupByDate(filtered).forEach((items, key) => { const section = document.createElement("section"); section.className = "timeline-group"; const heading = document.createElement("h3"); heading.className = "timeline-date"; heading.textContent = key === dateKey() ? "今天" : formatDate(key); const list = document.createElement("ol"); list.className = "timeline"; items.forEach((entry) => list.append(createEntryCard(entry))); section.append(heading, list); container.append(section); });
}

function createEntryCard(entry) {
  const category = normalizeCategory(entry); const config = categoryConfig[category] || categoryConfig.quick; const item = document.createElement("li"); item.className = "timeline-entry timeline-entry--rich"; item.dataset.entryId = entry.id;
  const icon = document.createElement("span"); icon.className = "entry-icon"; icon.textContent = entry.status?.icon || config.icon;
  const body = document.createElement("div"); body.className = "entry-body"; const title = entry.title ? `<h3 class="entry-title"></h3>` : ""; const extra = [entry.detail ? `<p class="entry-extra"><strong>${category === "study" ? "收获" : category === "project" ? "进度与思考" : "想法"}</strong><span></span></p>` : "", entry.nextStep ? `<p class="entry-extra entry-next"><strong>下一步</strong><span></span></p>` : ""].join(""); body.innerHTML = `<div class="entry-meta"><span class="entry-status">${entry.mood || ""} ${config.name}</span><time class="entry-time">${formatTime(entry.createdAt)}</time></div>${title}<p class="entry-text"></p>${extra}<div class="entry-photos"></div><div class="card-actions"><button data-entry-action="edit">编辑</button><button data-entry-action="delete" class="danger-text">删除</button></div>`;
  if (entry.title) body.querySelector(".entry-title").textContent = entry.title; body.querySelector(".entry-text").textContent = entry.content || ""; const extras = body.querySelectorAll(".entry-extra span"); let idx=0; if(entry.detail) extras[idx++].textContent=entry.detail; if(entry.nextStep) extras[idx].textContent=entry.nextStep; const photos = body.querySelector(".entry-photos"); (entry.photos || []).forEach((src, index) => { const image = document.createElement("img"); image.src=src; image.alt=`${config.name}照片 ${index+1}`; image.loading="lazy"; photos.append(image); }); item.append(icon, body); return item;
}

document.querySelector("#timeline-groups").addEventListener("click", (event) => { const button = event.target.closest("[data-entry-action]"); if (!button) return; const entry = entries.find((item) => item.id === button.closest("[data-entry-id]").dataset.entryId); if (!entry) return; if (button.dataset.entryAction === "edit") openRecordDialog(normalizeCategory(entry), entry); if (button.dataset.entryAction === "delete" && confirm("删除这条记录？")) { entries = entries.filter((item) => item.id !== entry.id); saveEntries(entries); renderTimeline(); } });
renderTimeline();
