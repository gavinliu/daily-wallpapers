import { decode } from "./blurhash.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const config = $("#editions");
const editions = JSON.parse(config.textContent);
const viewer = $("#viewer");
const gallery = $("#gallery");
const hero = $("#hero");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`;
const dateOf = (s) => new Date(iso(s) + "T00:00:00Z");
const key = (date) => date.toISOString().slice(0, 10).replaceAll("-", "");
const monthText = (s) => `${s.slice(0, 4)}年${Number(s.slice(4, 6))}月`;
const dayText = (s) => `${Number(s.slice(4, 6))}月${Number(s.slice(6))}日`;
const weekday = (s) => "日一二三四五六"[dateOf(s).getUTCDay()];
const check = '<svg aria-hidden="true"><use href="#check"/></svg>';
let edition, selected, current, calendar, toastTimer;
let requestId = 0;
const cache = new Map();
const monthKey = (edition, day) => edition.market + "/" + day.slice(0, 6);

function moveMonth(month, by) {
  const date = dateOf(month + "01");
  date.setUTCMonth(date.getUTCMonth() + by);
  return key(date).slice(0, 6);
}

function notice(text) {
  clearTimeout(toastTimer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => {
    $("#toast").hidden = true;
  }, 2800);
}

function theme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#theme use").setAttribute("href", dark ? "#sun" : "#moon");
  $("#theme").title = dark ? "切换浅色模式" : "切换深色模式";
  $("#theme").setAttribute("aria-label", $("#theme").title);
}
try {
  theme(localStorage.getItem("theme") === "dark");
} catch {
  theme(false);
}
$("#theme").onclick = () => {
  theme(document.documentElement.dataset.theme !== "dark");
  try {
    localStorage.setItem("theme", document.documentElement.dataset.theme);
  } catch {}
};

// All comparisons use the publication day in the selected edition. UTC is
// only a calendar for day arithmetic, independent of the browser time zone.
function changeDay(by) {
  const day = dateOf(selected);
  day.setUTCDate(day.getUTCDate() + by);
  select(edition, key(day));
}

function chooseMonth(month) {
  const last = dateOf(moveMonth(month, 1) + "01");
  last.setUTCDate(0);
  select(
    edition,
    month === edition.last.slice(0, 6) ? edition.last : key(last)
  );
}

function calendarPage(month) {
  calendar = month;
  const year = month.slice(0, 4);
  const first = edition.first.slice(0, 6);
  const last = edition.last.slice(0, 6);
  $("#year").value = year;
  $("#month").value = month.slice(4);
  for (const item of $("#month").options) {
    item.disabled = year + item.value < first || year + item.value > last;
  }
  $("#cal-prev").disabled = month <= first;
  $("#cal-next").disabled = month >= last;
  const days = $("#days");
  days.replaceChildren();
  for (let n = 1; n <= 31; n++) {
    const day = month + pad(n);
    if (key(dateOf(day)) !== day) break;
    const cell = document.createElement("button");
    cell.textContent = n;
    cell.setAttribute("aria-label", iso(day));
    if (n === 1) cell.style.gridColumnStart = dateOf(day).getUTCDay() || 7;
    if (day === selected) cell.setAttribute("aria-current", "date");
    cell.disabled = day < edition.first || day > edition.last;
    cell.onclick = () => select(edition, day);
    days.append(cell);
  }
}

function renderFilters() {
  $("#region span").textContent = edition.name;
  $("#region").setAttribute("aria-label", "选择地区，当前为" + edition.name);
  $("#regions").replaceChildren();
  for (const entry of editions) {
    const button = document.createElement("button");
    button.textContent = entry.name;
    const code = document.createElement("small");
    code.textContent = entry.market.toUpperCase();
    button.append(code);
    if (entry === edition) {
      button.setAttribute("aria-current", "true");
      button.insertAdjacentHTML("afterbegin", check);
    }
    button.onclick = () => select(entry, selected);
    $("#regions").append(button);
  }
  $("#year").replaceChildren();
  for (
    let y = +edition.last.slice(0, 4);
    y >= +edition.first.slice(0, 4);
    y--
  ) {
    $("#year").add(new Option(y + "年", y));
  }
  $("#jump").replaceChildren();
  for (
    let m = edition.last.slice(0, 6);
    m >= edition.first.slice(0, 6);
    m = moveMonth(m, -1)
  ) {
    $("#jump").add(new Option(monthText(m), m));
  }
  $("#count").textContent = edition.count.toLocaleString("zh-CN") + " 张";
}

function closeMenus(restoreFocus = false) {
  for (const btn of $$('.filter[aria-expanded="true"]')) {
    btn.setAttribute("aria-expanded", "false");
    document.getElementById(btn.getAttribute("aria-controls")).hidden = true;
    if (restoreFocus) btn.focus();
  }
}
for (const btn of $$(".filter")) {
  btn.onclick = () => {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    const opening = panel.hidden;
    closeMenus();
    if (!opening) return;
    if (btn.id === "date") calendarPage(selected.slice(0, 6));
    btn.setAttribute("aria-expanded", "true");
    panel.hidden = false;
    const active = panel.querySelector("[aria-current]");
    if (active) {
      active.focus({ preventScroll: true });
      active.scrollIntoView({ block: "nearest" });
    }
  };
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".popup")) closeMenus();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".popup")) closeMenus();
});
for (let i = 1; i <= 12; i++) $("#month").add(new Option(i + "月", pad(i)));
$("#year").onchange = $("#month").onchange = () => {
  const m = $("#year").value + $("#month").value;
  const first = edition.first.slice(0, 6);
  const last = edition.last.slice(0, 6);
  calendarPage(m < first ? first : m > last ? last : m);
};
$("#cal-prev").onclick = () => calendarPage(moveMonth(calendar, -1));
$("#cal-next").onclick = () => calendarPage(moveMonth(calendar, 1));
$("#latest").onclick = () => select(edition, edition.last);
$("#jump").onchange = (e) => chooseMonth(e.target.value);
for (const btn of $$("[data-month]")) {
  btn.onclick = () =>
    chooseMonth(moveMonth(selected.slice(0, 6), +btn.dataset.month));
}
for (const btn of $$("[data-step]"))
  btn.onclick = () => changeDay(+btn.dataset.step);

function loadPhoto(container, item, width) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 18;
  const pixels = decode(item.blurhash, canvas.width, canvas.height);
  canvas
    .getContext("2d")
    .putImageData(new ImageData(pixels, canvas.width, canvas.height), 0, 0);
  const img = new Image();
  img.alt = width === 640 ? "" : item.copyright;
  img.decoding = "async";
  if (width === 640) img.loading = "lazy";
  else img.fetchPriority = "high";
  img.onload = () => img.classList.add("ready");
  img.onerror = () => {
    if (width && img.src !== item.url) {
      img.src = item.url;
    } else if (container.contains(img)) {
      img.hidden = true;
      container.classList.add("failed");
    }
  };
  container.classList.remove("failed");
  container.replaceChildren(canvas, img);
  img.src = width
    ? `${item.url}&pid=hp&w=${width}&h=${(width * 9) / 16}&rs=1&c=4`
    : item.url;
}

function describe(item) {
  const [subject, credit] = item.copyright.split(/\s*[(（]\s*(?=©)/);
  const title = item.title.trim();
  const heading = title === "Info" ? subject : title;
  return { heading, subject, credit: credit?.replace(/[)）]$/, "") || "" };
}

function renderGallery(images) {
  const tiles = document.createDocumentFragment();
  for (const item of images) {
    const tile = document.createElement("button");
    tile.className = "tile";
    tile.dataset.day = item.enddate;
    tile.innerHTML = `<span class="image"></span><span class="tick">${check}</span>
      <span class="info"><strong></strong><time></time></span>`;
    const { heading } = describe(item);
    tile.querySelector("strong").textContent = heading;
    tile.title = item.copyright;
    const time = tile.querySelector("time");
    time.dateTime = iso(item.enddate);
    time.textContent =
      dayText(item.enddate) + "  ·  周" + weekday(item.enddate);
    tile.onclick = () => {
      select(edition, item.enddate);
      hero.focus({ preventScroll: true });
      window.scrollTo({
        top: 0,
        behavior: reduced.matches ? "instant" : "smooth",
      });
    };
    loadPhoto(tile.querySelector(".image"), item, 640);
    tiles.append(tile);
  }
  gallery.replaceChildren(tiles);
}

function renderDay(item) {
  const { heading, subject, credit } = describe(item);
  document.title = `${heading} · ${edition.name} ${iso(selected)} | Daily Wallpapers`;
  $("#stamp").textContent =
    `${monthText(selected)}${+selected.slice(6)}日  ·  星期${weekday(selected)}`;
  $("#stamp").dateTime = iso(selected);
  $("h1").textContent = heading;
  $("h1").classList.toggle("long", heading.length > 36);
  $("#location").textContent = heading === subject ? "" : subject;
  $("#caption p svg").style.display = heading === subject ? "none" : "";
  $("#credit").textContent = credit;
  for (const a of $$(".original")) a.href = item.url;
  gallery.querySelector("[aria-current]")?.removeAttribute("aria-current");
  gallery
    .querySelector(`[data-day="${selected}"]`)
    .setAttribute("aria-current", "date");
  loadPhoto($("#photo"), item, innerWidth < 700 ? 1280 : 1920);
  if (viewer.open) renderViewer();
}

async function select(region, day, push = true) {
  closeMenus(true);
  const id = ++requestId;
  const previous = current && monthKey(edition, selected);
  const changed = edition !== region;
  edition = region;
  if (day > edition.last || day < edition.first) {
    day = day > edition.last ? edition.last : edition.first;
    notice(edition.name + "已切换至可用日期 " + iso(day));
  }
  selected = day;
  if (changed) renderFilters();
  const month = day.slice(0, 6);
  $("#month-label").textContent = monthText(month);
  $("#jump").value = month;
  for (const b of $$("[data-month]")) {
    b.disabled =
      month ===
      (b.dataset.month < 0 ? edition.first : edition.last).slice(0, 6);
  }
  for (const b of $$("[data-step]")) {
    b.disabled =
      selected === (b.dataset.step < 0 ? edition.first : edition.last);
  }

  const url = new URL(location.href);
  url.searchParams.set("market", edition.market);
  url.searchParams.set("date", iso(day));
  if (url.href !== location.href)
    history[push ? "pushState" : "replaceState"](null, "", url);

  const path = monthKey(edition, selected);
  $("#error").hidden = true;
  if (!cache.has(path)) {
    current = null;
    hero.setAttribute("aria-busy", "true");
    if (viewer.open) viewer.setAttribute("aria-busy", "true");
    gallery.replaceChildren();
    try {
      const res = await fetch(
        `./archives/${path}/wallpapers.json?v=${config.dataset.revision}`
      );
      if (!res.ok) throw new Error("HTTP " + res.status);
      const items = await res.json();
      if (!Array.isArray(items) || !items.some((item) => item.enddate === day))
        throw new Error("missing date");
      cache.set(path, items);
    } catch {
      if (id !== requestId) return;
      viewer.close();
      viewer.removeAttribute("aria-busy");
      hero.removeAttribute("aria-busy");
      $("#error p").textContent =
        `无法加载${edition.name} ${monthText(month)}的壁纸`;
      $("#error").hidden = false;
      return;
    }
  }
  if (id !== requestId) return;
  const images = cache.get(path);
  if (previous !== path) renderGallery(images);
  current = images.find((item) => item.enddate === selected);
  renderDay(current);
  hero.removeAttribute("aria-busy");
  viewer.removeAttribute("aria-busy");
}

$("#retry").onclick = () => select(edition, selected, false);
$("#share").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    notice("壁纸链接已复制");
  } catch {
    window.prompt("复制壁纸链接", location.href);
  }
};
function renderViewer() {
  loadPhoto($("#full"), current, 0);
  $(".viewer-foot span").textContent =
    iso(selected) + "   ·   " + current.copyright;
}
$("#zoom").onclick = () => {
  if (!current) return;
  renderViewer();
  viewer.showModal();
};
$(".exit").onclick = () => viewer.close();
viewer.onclose = () => $("#full").replaceChildren();
for (const surface of [hero, viewer]) {
  let start;
  surface.addEventListener(
    "touchstart",
    (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true }
  );
  surface.addEventListener(
    "touchend",
    (event) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) < Math.max(50, 2 * Math.abs(dy))) return;
      if (dx > 0 && selected > edition.first) changeDay(-1);
      if (dx < 0 && selected < edition.last) changeDay(1);
    },
    { passive: true }
  );
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenus(true);
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.target.matches("select") ||
    $(".panel:not([hidden])")
  )
    return;
  if (event.key === "ArrowLeft" && selected > edition.first) changeDay(-1);
  if (event.key === "ArrowRight" && selected < edition.last) changeDay(1);
});

function restore() {
  const query = new URLSearchParams(location.search);
  const region =
    editions.find((e) => e.market === query.get("market")?.toLowerCase()) ||
    editions[0];
  const day = query.get("date")?.replaceAll("-", "");
  const valid =
    /^\d{8}$/.test(day) && !isNaN(dateOf(day)) && key(dateOf(day)) === day;
  select(region, valid ? day : region.last, false);
}
window.addEventListener("popstate", restore);
restore();
