"use strict";

const DAYS = [
  { date: "2027-02-16", label: "2/16", weekday: "火" },
  { date: "2027-02-17", label: "2/17", weekday: "水" },
  { date: "2027-02-18", label: "2/18", weekday: "木" },
  { date: "2027-02-19", label: "2/19", weekday: "金" },
];

const INITIAL_ITEMS = [
  {
    id: "flight-outbound",
    title: "往路フライト（時刻未定）",
    date: "2027-02-16",
    start: "",
    end: "",
    category: "移動",
    place: "",
    transport: "飛行機",
    memo: "便名と時刻が決まったら編集してください。",
  },
  {
    id: "hotel-arrival",
    title: "変なホテル舞浜 東京ベイへ到着",
    date: "2027-02-16",
    start: "17:00",
    end: "",
    category: "ホテル",
    place: "変なホテル舞浜 東京ベイ",
    transport: "",
    memo: "チェックイン予定",
  },
  {
    id: "hotel-checkout",
    title: "ホテルをチェックアウト",
    date: "2027-02-19",
    start: "11:00",
    end: "",
    category: "ホテル",
    place: "変なホテル舞浜 東京ベイ",
    transport: "",
    memo: "レイトチェックアウトできるか要確認",
  },
  {
    id: "flight-return",
    title: "復路フライト（時刻未定）",
    date: "2027-02-19",
    start: "",
    end: "",
    category: "移動",
    place: "",
    transport: "飛行機",
    memo: "便名と時刻が決まったら編集してください。",
  },
];

const STORAGE_KEY = "ryokou-schedule-v1";
let items = loadItems();
let selectedDate = "all";

const dayTabs = document.querySelector("#dayTabs");
const timeline = document.querySelector("#timeline");
const editor = document.querySelector("#editor");
const form = document.querySelector("#editorForm");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function encodeItems(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeItems(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function loadItems() {
  const shared = new URLSearchParams(location.hash.slice(1)).get("schedule");
  if (shared) {
    try {
      const parsed = decodeItems(shared);
      if (Array.isArray(parsed)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        history.replaceState(null, "", location.pathname + location.search);
        return parsed;
      }
    } catch (_) {
      // Fall through to local or initial data.
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch (_) {
    // Use the initial schedule below.
  }
  return clone(INITIAL_ITEMS);
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]));
}

function sortItems(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (!a.start && b.start) return 1;
    if (a.start && !b.start) return -1;
    return (a.start || "").localeCompare(b.start || "") || a.title.localeCompare(b.title, "ja");
  });
}

function dayLabel(date) {
  const day = DAYS.find((entry) => entry.date === date);
  return day ? `${day.label}（${day.weekday}）` : date;
}

function renderTabs() {
  const tabs = [{ date: "all", label: "全日程", weekday: "4日間" }, ...DAYS];
  dayTabs.innerHTML = tabs.map((day) => `
    <button type="button" data-date="${day.date}" class="${selectedDate === day.date ? "active" : ""}">
      ${day.label}<small>${day.weekday}</small>
    </button>`).join("");
  dayTabs.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      selectedDate = button.dataset.date;
      render();
    });
  });
}

function cardHtml(item) {
  const time = item.start
    ? `${escapeHtml(item.start)}${item.end ? `<small>〜 ${escapeHtml(item.end)}</small>` : ""}`
    : "時刻未定";
  const chips = [item.category, item.place, item.transport]
    .filter(Boolean)
    .map((value) => `<span class="chip">${escapeHtml(value)}</span>`)
    .join("");
  return `
    <article class="card">
      <div class="time">${time}</div>
      <div>
        <h3>${escapeHtml(item.title)}</h3>
        ${chips ? `<div class="meta">${chips}</div>` : ""}
        ${item.memo ? `<p class="memo">${escapeHtml(item.memo)}</p>` : ""}
      </div>
      <button class="edit-button" type="button" data-edit="${escapeHtml(item.id)}">編集</button>
    </article>`;
}

function render() {
  renderTabs();
  const visible = sortItems(items.filter((item) => selectedDate === "all" || item.date === selectedDate));
  document.querySelector("#summaryCount").textContent = `${visible.length}件`;
  document.querySelector("#summaryText").textContent = selectedDate === "all"
    ? "2027年2月16日〜19日の全予定"
    : `${dayLabel(selectedDate)}の予定`;

  if (!visible.length) {
    timeline.innerHTML = `<div class="empty">この日の予定はまだありません。<br>「予定を追加」から作成できます。</div>`;
    return;
  }

  let html = "";
  let currentDate = "";
  visible.forEach((item) => {
    if (selectedDate === "all" && item.date !== currentDate) {
      currentDate = item.date;
      html += `<h2 class="day-heading">${dayLabel(item.date)}</h2>`;
    }
    html += cardHtml(item);
  });
  timeline.innerHTML = html;
  timeline.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => openEditor(button.dataset.edit));
  });
}

function field(id) {
  return document.querySelector(id);
}

function openEditor(id = "") {
  const item = items.find((entry) => entry.id === id);
  field("#editorTitle").textContent = item ? "予定を編集" : "予定を追加";
  field("#fieldId").value = item?.id || "";
  field("#fieldTitle").value = item?.title || "";
  field("#fieldDate").value = item?.date || (selectedDate === "all" ? DAYS[0].date : selectedDate);
  field("#fieldCategory").value = item?.category || "観光";
  field("#fieldStart").value = item?.start || "";
  field("#fieldEnd").value = item?.end || "";
  field("#fieldPlace").value = item?.place || "";
  field("#fieldTransport").value = item?.transport || "";
  field("#fieldMemo").value = item?.memo || "";
  field("#deleteButton").hidden = !item;
  updateOverlapWarning();
  editor.showModal();
  field("#fieldTitle").focus();
}

function formItem() {
  return {
    id: field("#fieldId").value || `item-${Date.now()}`,
    title: field("#fieldTitle").value.trim(),
    date: field("#fieldDate").value,
    category: field("#fieldCategory").value,
    start: field("#fieldStart").value,
    end: field("#fieldEnd").value,
    place: field("#fieldPlace").value.trim(),
    transport: field("#fieldTransport").value.trim(),
    memo: field("#fieldMemo").value.trim(),
  };
}

function overlaps(candidate) {
  if (!candidate.start || !candidate.end) return [];
  return items.filter((item) =>
    item.id !== candidate.id &&
    item.date === candidate.date &&
    item.start && item.end &&
    candidate.start < item.end &&
    candidate.end > item.start
  );
}

function updateOverlapWarning() {
  const warning = field("#overlapWarning");
  const conflicts = overlaps(formItem());
  warning.hidden = conflicts.length === 0;
  warning.textContent = conflicts.length
    ? `時間が重なっています：${conflicts.map((item) => item.title).join("、")}`
    : "";
}

function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("show");
  setTimeout(() => element.classList.remove("show"), 2600);
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch (_) {
    window.prompt("コピーしてください", text);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const item = formItem();
  if (!item.title) return;
  if (item.start && item.end && item.end <= item.start) {
    toast("終了時刻は開始時刻より後にしてください");
    return;
  }
  const index = items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) items[index] = item;
  else items.push(item);
  saveItems();
  editor.close();
  render();
  toast("予定を保存しました");
});

["#fieldDate", "#fieldStart", "#fieldEnd"].forEach((selector) => {
  field(selector).addEventListener("change", updateOverlapWarning);
});

document.querySelector("#addButton").addEventListener("click", () => openEditor());
document.querySelector("#closeButton").addEventListener("click", () => editor.close());
document.querySelector("#cancelButton").addEventListener("click", () => editor.close());
document.querySelector("#deleteButton").addEventListener("click", () => {
  const id = field("#fieldId").value;
  const item = items.find((entry) => entry.id === id);
  if (!item || !window.confirm(`「${item.title}」を削除しますか？`)) return;
  items = items.filter((entry) => entry.id !== id);
  saveItems();
  editor.close();
  render();
  toast("予定を削除しました");
});

document.querySelector("#shareButton").addEventListener("click", () => {
  const url = `${location.origin}${location.pathname}#schedule=${encodeItems(items)}`;
  copyText(url, "共有リンクをコピーしました");
});

document.querySelector("#copyButton").addEventListener("click", () => {
  const lines = ["東京旅行スケジュール（2027年2月16日〜19日）"];
  sortItems(items).forEach((item) => {
    const time = item.start ? `${item.start}${item.end ? `〜${item.end}` : ""}` : "時刻未定";
    lines.push(`${dayLabel(item.date)} ${time} ${item.title}${item.place ? `（${item.place}）` : ""}`);
  });
  copyText(lines.join("\n"), "予定をコピーしました");
});

render();
