(() => {
  "use strict";

  const isAndroid = typeof window.AndroidBridge !== "undefined";
  const isScriptable = Boolean(window.__IOS_SCRIPTABLE__);
  const isNative = isAndroid || isScriptable;
  const pendingCalls = new Map();
  let nextReqId = 1;

  if (isScriptable && !Array.isArray(window.__bridgeOutbox)) {
    window.__bridgeOutbox = [];
  }

  window.__onNativeResponse = (reqId, ok, payload) => {
    const entry = pendingCalls.get(reqId);
    if (!entry) return;
    pendingCalls.delete(reqId);
    if (ok) entry.resolve(payload);
    else entry.reject(new Error((payload && payload.error) || String(payload || "请求失败")));
  };

  function nativeCall(action, params = {}) {
    return new Promise((resolve, reject) => {
      const id = nextReqId++;
      pendingCalls.set(id, { resolve, reject });
      try {
        if (isAndroid) {
          window.AndroidBridge.invoke(id, action, JSON.stringify(params));
        } else if (isScriptable) {
          window.__bridgeOutbox.push({ id, action, params });
        }
      } catch (err) {
        pendingCalls.delete(id);
        reject(err);
      }
    });
  }

  async function webFetch(url, opts = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      ...opts,
    });
    const txt = await res.text();
    let data = null;
    try {
      data = txt ? JSON.parse(txt) : null;
    } catch {
      data = { detail: txt };
    }
    if (!res.ok) throw new Error((data && (data.detail || data.message)) || `HTTP ${res.status}`);
    return data;
  }

  const backend = {
    getAreas: (refresh = false) =>
      isNative ? nativeCall("getAreas", { refresh }) : webFetch(`/api/areas?refresh=${refresh}`),
    getShops: (cityCode, refresh = false) =>
      isNative
        ? nativeCall("getShops", { city_code: cityCode, refresh })
        : webFetch(`/api/shops?city_code=${encodeURIComponent(cityCode)}&refresh=${refresh}`),
    getShopMenu: (shopId) =>
      isNative ? nativeCall("getShopMenu", { shop_id: shopId }) : webFetch(`/api/shops/${shopId}/menu`),
    getProductDetail: (shopId, productId) =>
      isNative
        ? nativeCall("getProductDetail", { shop_id: shopId, product_id: productId })
        : webFetch(`/api/shops/${shopId}/products/${productId}`),
    getTasks: () => (isNative ? nativeCall("getTasks") : webFetch("/api/tasks")),
    createTask: (body) =>
      isNative ? nativeCall("createTask", body) : webFetch("/api/tasks", { method: "POST", body: JSON.stringify(body) }),
    patchTask: (id, patch) =>
      isNative
        ? nativeCall("patchTask", { id, ...patch })
        : webFetch(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    checkTaskNow: (id) =>
      isNative ? nativeCall("checkTaskNow", { id }) : webFetch(`/api/tasks/${id}/check`, { method: "POST" }),
    deleteTask: (id) =>
      isNative ? nativeCall("deleteTask", { id }) : webFetch(`/api/tasks/${id}`, { method: "DELETE" }),
    clearEvents: () => (isNative ? nativeCall("clearEvents") : webFetch("/api/events", { method: "DELETE" })),
    getScanStatus: () => (isNative ? nativeCall("getScanStatus") : webFetch("/api/scan/status")),
    startScan: (cfg) =>
      isNative
        ? nativeCall("startScan", cfg)
        : webFetch("/api/scan/start", { method: "POST", body: JSON.stringify(cfg) }),
    stopScan: () => (isNative ? nativeCall("stopScan") : webFetch("/api/scan/stop", { method: "POST" })),
    getSettings: () => (isNative ? nativeCall("getSettings") : Promise.resolve({ notify_enabled: false, theme: null })),
    setNotifyEnabled: (enabled) =>
      isNative ? nativeCall("setNotifyEnabled", { enabled }) : Promise.resolve({ notify_enabled: enabled }),
    setTheme: (theme) =>
      isNative ? nativeCall("setTheme", { theme }) : Promise.resolve({ theme }),
    copyText: (text) => {
      if (isNative) return nativeCall("copyText", { text });
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      }
      return new Promise((resolve, reject) => {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          const ok = document.execCommand("copy");
          ta.remove();
          if (ok) resolve();
          else reject(new Error("copy failed"));
        } catch (err) {
          reject(err);
        }
      });
    },
  };

  const state = {
    currentTab: "watch",
    areas: null,
    watchShopsList: [],
    watchSelectedShops: new Map(),
    watchSelectedProducts: new Map(),
    tasks: new Map(),
    events: [],
    scanState: null,
    scanSelectedDistricts: new Set(),
    scanSelectedProducts: new Map(),
    scanResultFilter: "available",
    drawerShop: null,
    drawerMenu: null,
    drawerFilter: "all",
    notifyEnabled: true,
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    const host = $("#toast-host");
    const el = document.createElement("div");
    el.className = "m-toast";
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  /* ==================== 返回键处理（供 Android MainActivity 调用） ==================== */
  window.__handleBackPress = () => {
    if (!$("#menu-sheet").hidden) {
      closeMenuSheet();
      return true;
    }
    if (!$("#create-sheet").hidden) {
      closeCreateSheet();
      return true;
    }
    return false;
  };

  /* ==================== 暗黑模式切换 ==================== */
  function applyTheme(theme, persistNative = false) {
    const isDark = theme === "dark";
    const val = isDark ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", val);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#1b1a18" : "#ffffff");
    const btn = $("#btn-theme-toggle");
    if (btn) btn.title = isDark ? "切换到浅色模式" : "切换到暗黑模式";
    try {
      localStorage.setItem("heytea_theme", val);
    } catch {}
    if (persistNative && isNative) {
      backend.setTheme(val).catch(() => {});
    }
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem("heytea_theme") || "light";
    } catch {}
    applyTheme(saved === "dark" ? "dark" : "light", false);
    const btn = $("#btn-theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        applyTheme(cur === "dark" ? "light" : "dark", true);
      });
    }
  }

  /* ==================== Tab 切换 ==================== */
  const TAB_TITLES = { watch: "特定门店蹲守", scan: "全城扫货", events: "状态变更记录" };

  function switchTab(tab) {
    state.currentTab = tab;
    $("#header-title").textContent = TAB_TITLES[tab] || "喜茶库存监控";
    $("#btn-open-create").hidden = tab !== "watch";
    $$(".m-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $("#tab-watch").classList.toggle("active", tab === "watch");
    $("#tab-scan").classList.toggle("active", tab === "scan");
    $("#tab-events").classList.toggle("active", tab === "events");
  }

  $$(".m-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  /* ==================== 系统通知开关（Android 端可见） ==================== */
  function renderNotifyToggle() {
    if (!isNative) return;
    const btn = $("#btn-notify-toggle");
    btn.hidden = false;
    btn.classList.toggle("active", state.notifyEnabled);
    $("#notify-label").textContent = state.notifyEnabled ? "补货提醒开" : "补货提醒关";
  }

  $("#btn-notify-toggle").addEventListener("click", async () => {
    try {
      const res = await backend.setNotifyEnabled(!state.notifyEnabled);
      state.notifyEnabled = Boolean(res.notify_enabled);
      renderNotifyToggle();
      toast(state.notifyEnabled ? "已开启补货系统通知" : "已关闭系统通知（仅记录日志）");
    } catch (err) {
      toast(err.message);
    }
  });

  /* ==================== 省市联动 ==================== */
  function fillProvinces(el, defaultProv) {
    el.innerHTML = "";
    for (const p of state.areas.provinces) {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = `${p.name} (${p.cities.length})`;
      el.appendChild(opt);
    }
    if (defaultProv && state.areas.provinces.some((p) => p.name === defaultProv)) el.value = defaultProv;
  }

  function fillCities(el, provName, defaultCityCode) {
    const prov = state.areas.provinces.find((p) => p.name === provName) || state.areas.provinces[0];
    el.innerHTML = "";
    if (!prov) return null;
    for (const c of prov.cities) {
      const opt = document.createElement("option");
      opt.value = c.city_code;
      opt.textContent = c.name;
      el.appendChild(opt);
    }
    if (defaultCityCode && prov.cities.some((c) => c.city_code === defaultCityCode)) el.value = defaultCityCode;
    return prov.cities.find((c) => c.city_code === el.value) || prov.cities[0] || null;
  }

  function findCityObj(cityCode) {
    if (!state.areas) return null;
    for (const p of state.areas.provinces) {
      for (const c of p.cities) {
        if (c.city_code === cityCode) return c;
      }
    }
    return null;
  }

  function saveRegion(key, prov, city) {
    try {
      localStorage.setItem(`heytea_m_${key}_p`, prov);
      localStorage.setItem(`heytea_m_${key}_c`, city);
    } catch {}
  }

  function loadRegion(key) {
    try {
      return {
        prov: localStorage.getItem(`heytea_m_${key}_p`) || "广东省",
        city: localStorage.getItem(`heytea_m_${key}_c`) || "156440300",
      };
    } catch {
      return { prov: "广东省", city: "156440300" };
    }
  }

  /* ==================== 新建蹲守弹层 ==================== */
  function openCreateSheet() {
    $("#create-sheet").hidden = false;
    if (!state.watchShopsList.length) loadWatchCityShops(false);
  }

  function closeCreateSheet() {
    $("#create-sheet").hidden = true;
  }

  $("#btn-open-create").addEventListener("click", openCreateSheet);
  $("#btn-empty-create").addEventListener("click", openCreateSheet);
  $("#btn-close-create").addEventListener("click", closeCreateSheet);

  async function loadWatchCityShops(refresh = false) {
    const cityCode = $("#w-city").value;
    if (!cityCode) return;
    $("#w-shop-list").innerHTML = '<div class="m-empty-compact">加载门店中...</div>';
    try {
      const data = await backend.getShops(cityCode, refresh);
      state.watchShopsList = data.shops || [];
      renderWatchShopPicker();
    } catch (err) {
      $("#w-shop-list").innerHTML = `<div class="m-empty-compact">${esc(err.message)}</div>`;
    }
  }

  function renderWatchShopPicker() {
    const q = ($("#w-shop-search").value || "").trim().toLowerCase();
    const list = state.watchShopsList.filter((s) =>
      !q ? true : `${s.name} ${s.district} ${s.address} ${s.id}`.toLowerCase().includes(q)
    );
    if (!list.length) {
      $("#w-shop-list").innerHTML = '<div class="m-empty-compact">无匹配门店</div>';
      return;
    }
    $("#w-shop-list").innerHTML = list
      .slice(0, 120)
      .map((s) => {
        const checked = state.watchSelectedShops.has(s.id) ? "checked" : "";
        const openTxt = s.is_open ? `<span style="color:var(--ok-ink)">营业中</span>` : "已打烊";
        const waitTxt = s.is_open && s.expect_time != null ? ` · 约${s.expect_time}分` : "";
        return `
          <div class="shop-pick-row">
            <label class="shop-pick-left">
              <input type="checkbox" data-pick-shop="${s.id}" ${checked} />
              <div style="min-width:0">
                <div class="shop-pick-name">${esc(s.name)}</div>
                <div class="shop-pick-sub">${esc(s.district || "")} ${openTxt}${waitTxt}</div>
              </div>
            </label>
            <button type="button" class="btn-ghost btn-xs" data-open-menu="${s.id}">看菜单</button>
          </div>`;
      })
      .join("");
  }

  function renderWatchSelectedChips() {
    $("#w-selected-shops-count").textContent = String(state.watchSelectedShops.size);
    $("#w-selected-shops-wrap").hidden = state.watchSelectedShops.size === 0;
    $("#w-selected-shops").innerHTML = Array.from(state.watchSelectedShops.values())
      .map(
        (s) => `
        <span class="chip">
          <span>${esc(s.name)}</span>
          <button type="button" class="chip-remove" data-rm-shop="${s.id}">&times;</button>
        </span>`
      )
      .join("");

    $("#w-selected-products-wrap").hidden = state.watchSelectedProducts.size === 0;
    $("#w-selected-products").innerHTML = Array.from(state.watchSelectedProducts.values())
      .map(
        (p) => `
        <span class="chip">
          <span>${esc(p.name)}</span>
          <button type="button" class="chip-remove" data-rm-prod="${p.id}">&times;</button>
        </span>`
      )
      .join("");
  }

  function syncFreqUI(val) {
    const n = Math.max(1, Math.min(3600, Number(val) || 30));
    $$("#w-interval-presets .m-chip-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.sec) === n));
    $("#w-freq-hint").hidden = n > 3;
  }

  $("#w-interval-presets").addEventListener("click", (e) => {
    const b = e.target.closest(".m-chip-btn");
    if (!b) return;
    $("#w-interval").value = b.dataset.sec;
    syncFreqUI(b.dataset.sec);
  });
  $("#w-interval").addEventListener("input", (e) => syncFreqUI(e.target.value));
  $("#w-shop-search").addEventListener("input", renderWatchShopPicker);
  $("#w-refresh-shops").addEventListener("click", () => loadWatchCityShops(true));

  $("#w-shop-list").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-pick-shop]");
    if (!cb) return;
    const id = Number(cb.dataset.pickShop);
    const s = state.watchShopsList.find((x) => x.id === id);
    if (!s) return;
    if (cb.checked) state.watchSelectedShops.set(id, s);
    else state.watchSelectedShops.delete(id);
    renderWatchSelectedChips();
  });

  $("#w-shop-list").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-open-menu]");
    if (!btn) return;
    const s = state.watchShopsList.find((x) => x.id === Number(btn.dataset.openMenu));
    if (s) openMenuSheet(s);
  });

  $("#w-selected-shops").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-rm-shop]");
    if (!btn) return;
    state.watchSelectedShops.delete(Number(btn.dataset.rmShop));
    renderWatchSelectedChips();
    renderWatchShopPicker();
  });

  $("#w-selected-products").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-rm-prod]");
    if (!btn) return;
    state.watchSelectedProducts.delete(Number(btn.dataset.rmProd));
    renderWatchSelectedChips();
  });

  $("#btn-create-task").addEventListener("click", async () => {
    const shops = Array.from(state.watchSelectedShops.values());
    if (!shops.length) return toast("请至少勾选一家目标门店");
    const product_ids = Array.from(state.watchSelectedProducts.keys());
    const product_names = {};
    state.watchSelectedProducts.forEach((p, id) => {
      product_names[String(id)] = p.name;
    });
    const keywords = ($("#w-keywords").value || "").trim();
    if (!product_ids.length && !keywords) return toast("请点选商品或输入关键词");
    const interval_sec = Math.max(1, Math.min(3600, Number($("#w-interval").value) || 30));

    const btn = $("#btn-create-task");
    btn.disabled = true;
    try {
      const res = await backend.createTask({
        name: ($("#w-task-name").value || "").trim(),
        enabled: true,
        interval_sec,
        shops,
        product_ids,
        product_names,
        keywords,
        exclude_keywords: ($("#w-exclude").value || "").trim(),
        match_all: $("#w-match-all").checked,
      });
      state.tasks.set(res.task.id, res.task);
      renderTasks();
      $("#w-task-name").value = "";
      closeCreateSheet();
      toast("已创建并开始监控");
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  /* ==================== 渲染蹲守任务列表 ==================== */
  function renderTasks() {
    const list = Array.from(state.tasks.values()).sort((a, b) =>
      String(b.created_at || "").localeCompare(String(a.created_at || ""))
    );
    const running = list.filter((t) => t.enabled).length;
    const badge = $("#running-count-badge");
    badge.textContent = String(running);
    badge.hidden = running === 0;
    $("#service-state-tag").hidden = running === 0;
    $("#tasks-summary-text").textContent = list.length ? `共 ${list.length} 个任务 · ${running} 个运行中` : "暂无监控任务";

    const container = $("#tasks-list");
    if (!list.length) {
      container.innerHTML = `
        <div class="m-empty">
          <div class="m-empty-title">暂无门店蹲守任务</div>
          <div class="m-empty-desc">点击右上角「+ 新建」，选择 1 家或多家特定门店及商品/关键词，支持 1s–3600s 自由调频。</div>
          <button class="btn-primary" id="btn-empty-create-dyn" style="margin-top:14px">新建蹲守任务</button>
        </div>`;
      const b = $("#btn-empty-create-dyn");
      if (b) b.addEventListener("click", openCreateSheet);
      return;
    }

    container.innerHTML = list
      .map((t) => {
        const states = t.shop_states || {};
        const anyAvail = Object.values(states).some((st) => st && st.status === "available");
        const dotCls = t.backoff_sec > 0 ? "backoff" : t.enabled ? "running" : "";
        const cond = [
          ...(t.product_ids || []).map((pid) => (t.product_names && t.product_names[String(pid)]) || `#${pid}`),
          ...(t.keywords || []).map((k) => `词:${k}`),
        ].join(" · ");

        const shopsHtml = (t.shops || [])
          .map((s) => {
            const st = states[String(s.id)];
            let badgeHtml = '<span class="badge badge-unlisted">等待首次检查</span>';
            let cls = "";
            let itemsHtml = "";
            let subLeft = s.district || "";
            if (st) {
              if (st.status === "available") {
                badgeHtml = `<span class="badge badge-available">有货 (${st.available_count || 1})</span>`;
                cls = "state-available";
              } else if (st.status === "sold_out") {
                badgeHtml = '<span class="badge badge-sold">已售罄</span>';
              } else if (st.status === "unlisted") {
                badgeHtml = '<span class="badge badge-unlisted">未上架</span>';
              } else {
                badgeHtml = '<span class="badge badge-warn">异常</span>';
              }
              if (st.matched_items && st.matched_items.length) {
                itemsHtml = `<div class="items-wrap">${st.matched_items
                  .map(
                    (it) => `
                    <span class="item-pill ${it.is_enable ? "ok" : "sold"}">
                      <span>${esc(it.name)}</span>
                      ${it.price ? `<span>¥${esc(it.price)}</span>` : ""}
                      <span>${it.is_enable ? "有货" : "售罄"}</span>
                    </span>`
                  )
                  .join("")}</div>`;
              }
              subLeft = st.error
                ? `<span style="color:var(--warn-ink)">${esc(st.error)}</span>`
                : `<span class="mono-num">${esc(st.updated_at || "")}${st.latency_ms ? ` · ${st.latency_ms}ms` : ""}</span>`;
            }

            return `
              <div class="shop-state-box ${cls}">
                <div class="shop-state-top">
                  <span class="shop-state-name">${esc(s.name)}</span>
                  ${badgeHtml}
                </div>
                ${itemsHtml}
                <div class="shop-state-sub">
                  <span>${subLeft}</span>
                  <button type="button" class="btn-ghost btn-xs" data-task-menu="${s.id}" data-task-id="${t.id}">看菜单</button>
                </div>
              </div>`;
          })
          .join("");

        return `
          <article class="m-card ${anyAvail ? "has-available" : ""}">
            <div class="task-head">
              <div class="task-title-row">
                <span class="status-dot ${dotCls}"></span>
                <span class="task-name">${esc(t.name)}</span>
              </div>
              <button class="btn-ghost btn-xs btn-danger-text" data-del-task="${t.id}">删除</button>
            </div>
            <div class="task-meta">
              <span>${esc(cond)}</span>
              <span class="mono-num">已查 ${t.check_count || 0} 次</span>
              ${t.last_check_at ? `<span class="mono-num">${esc(t.last_check_at)}</span>` : ""}
            </div>
            ${
              t.backoff_sec > 0
                ? `<div class="task-backoff-note">触发限流保护，暂缓至每 ${Math.round(t.backoff_sec)} 秒查一次</div>`
                : ""
            }
            <div class="task-shops">${shopsHtml}</div>
            <div class="task-toolbar">
              <label class="inline-freq">
                <span>每</span>
                <input type="number" inputmode="numeric" min="1" max="3600" value="${Math.round(t.interval_sec || 30)}" data-freq-task="${t.id}" />
                <span>秒</span>
              </label>
              <div class="task-btn-group">
                <button class="btn-secondary btn-xs" data-check-task="${t.id}">立即查</button>
                <button class="btn-primary btn-xs" data-toggle-task="${t.id}">${t.enabled ? "暂停" : "开始"}</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  $("#tasks-list").addEventListener("click", async (e) => {
    const toggleBtn = e.target.closest("button[data-toggle-task]");
    if (toggleBtn) {
      const id = toggleBtn.dataset.toggleTask;
      const t = state.tasks.get(id);
      if (!t) return;
      try {
        const res = await backend.patchTask(id, { enabled: !t.enabled });
        state.tasks.set(id, res.task);
        renderTasks();
      } catch (err) {
        toast(err.message);
      }
      return;
    }

    const checkBtn = e.target.closest("button[data-check-task]");
    if (checkBtn) {
      const id = checkBtn.dataset.checkTask;
      checkBtn.disabled = true;
      try {
        const res = await backend.checkTaskNow(id);
        state.tasks.set(id, res.task);
        renderTasks();
      } catch (err) {
        toast(err.message);
      } finally {
        checkBtn.disabled = false;
      }
      return;
    }

    const delBtn = e.target.closest("button[data-del-task]");
    if (delBtn) {
      const id = delBtn.dataset.delTask;
      try {
        await backend.deleteTask(id);
        state.tasks.delete(id);
        renderTasks();
        toast("任务已删除");
      } catch (err) {
        toast(err.message);
      }
      return;
    }

    const menuBtn = e.target.closest("button[data-task-menu]");
    if (menuBtn) {
      const t = state.tasks.get(menuBtn.dataset.taskId);
      const s = t && (t.shops || []).find((x) => x.id === Number(menuBtn.dataset.taskMenu));
      if (s) openMenuSheet(s);
    }
  });

  $("#tasks-list").addEventListener("change", async (e) => {
    const inp = e.target.closest("input[data-freq-task]");
    if (!inp) return;
    const id = inp.dataset.freqTask;
    const sec = Math.max(1, Math.min(3600, Number(inp.value) || 30));
    inp.value = String(sec);
    try {
      const res = await backend.patchTask(id, { interval_sec: sec });
      state.tasks.set(id, res.task);
      renderTasks();
      toast(`已调整为每 ${sec} 秒查一次`);
    } catch (err) {
      toast(err.message);
    }
  });

  /* ==================== Tab 2: 全城扫货 ==================== */
  function renderScanDistricts() {
    const cityObj = findCityObj($("#s-city").value);
    const wrap = $("#s-districts");
    state.scanSelectedDistricts.clear();
    if (!cityObj || !cityObj.districts || !cityObj.districts.length) {
      wrap.innerHTML = '<span style="font-size:12px;color:var(--ink-muted)">全市门店</span>';
      return;
    }
    wrap.innerHTML = [
      `<button type="button" class="district-chip active" data-dist="__ALL__">全市</button>`,
      ...cityObj.districts.map(
        (d) => `<button type="button" class="district-chip" data-dist="${esc(d.name)}">${esc(d.name)}</button>`
      ),
    ].join("");
  }

  $("#s-districts").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-dist]");
    if (!b) return;
    const dist = b.dataset.dist;
    if (dist === "__ALL__") state.scanSelectedDistricts.clear();
    else if (state.scanSelectedDistricts.has(dist)) state.scanSelectedDistricts.delete(dist);
    else state.scanSelectedDistricts.add(dist);

    $$("#s-districts .district-chip").forEach((chip) => {
      const d = chip.dataset.dist;
      chip.classList.toggle("active", d === "__ALL__" ? state.scanSelectedDistricts.size === 0 : state.scanSelectedDistricts.has(d));
    });
  });

  function renderScanSelectedProducts() {
    $("#s-selected-products-wrap").hidden = state.scanSelectedProducts.size === 0;
    $("#s-selected-products").innerHTML = Array.from(state.scanSelectedProducts.values())
      .map(
        (p) => `
        <span class="chip">
          <span>${esc(p.name)} (#${p.id})</span>
          <button type="button" class="chip-remove" data-rm-scan-prod="${p.id}">&times;</button>
        </span>`
      )
      .join("");
  }

  $("#s-selected-products").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-rm-scan-prod]");
    if (!b) return;
    state.scanSelectedProducts.delete(Number(b.dataset.rmScanProd));
    renderScanSelectedProducts();
  });

  $("#btn-sample-menu").addEventListener("click", async () => {
    const cityCode = $("#s-city").value;
    if (!cityCode) return;
    const btn = $("#btn-sample-menu");
    btn.disabled = true;
    try {
      const data = await backend.getShops(cityCode, false);
      const shops = data.shops || [];
      const sample = shops.find((s) => s.is_open) || shops[0];
      if (!sample) return toast("该城市暂无门店");
      openMenuSheet(sample);
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  $("#btn-start-scan").addEventListener("click", async () => {
    const cityCode = $("#s-city").value;
    const cityObj = findCityObj(cityCode);
    const keywords = ($("#s-keywords").value || "").trim();
    const kind_filter = $("#s-kind").value;
    const product_ids = Array.from(state.scanSelectedProducts.keys());
    if (!keywords && !product_ids.length && kind_filter === "all") {
      return toast("请输入关键词，或选择“仅套餐 / 仅周边”分类");
    }
    try {
      const res = await backend.startScan({
        province: $("#s-province").value,
        city_code: cityCode,
        city_name: cityObj ? cityObj.name : cityCode,
        districts: Array.from(state.scanSelectedDistricts),
        only_open: $("#s-only-open").checked,
        keywords,
        product_ids,
        match_all: $("#s-match-all").checked,
        kind_filter,
        concurrency: Number($("#s-concurrency").value) || 4,
        auto_repeat_sec: Number($("#s-repeat").value) || 0,
      });
      state.scanState = res;
      renderScanProgress();
      renderScanResults();
    } catch (err) {
      toast(err.message);
    }
  });

  $("#btn-stop-scan").addEventListener("click", async () => {
    try {
      state.scanState = await backend.stopScan();
      renderScanProgress();
    } catch (err) {
      toast(err.message);
    }
  });

  function renderScanProgress() {
    const st = state.scanState;
    if (!st) return;
    const isRunning = st.status === "running";
    const hasRepeat = Boolean(st.next_run_at);
    $("#scan-running-dot").hidden = !isRunning && !hasRepeat;
    $("#btn-stop-scan").hidden = !isRunning && !hasRepeat;
    $("#btn-start-scan").disabled = isRunning;

    $("#scan-message").textContent = st.message || "就绪";
    $("#m-progress").textContent = `${st.scanned || 0}/${st.total || 0}`;
    $("#m-avail").textContent = String(st.available_shops || 0);
    $("#m-sold").textContent = String(st.sold_out_shops || 0);
    $("#m-elapsed").textContent = `${Number(st.elapsed_sec || 0).toFixed(1)}s`;
    const pct = st.total > 0 ? Math.min(100, Math.round((st.scanned / st.total) * 100)) : 0;
    $("#scan-progress-fill").style.width = `${pct}%`;
    $("#btn-copy-results").disabled = !(st.results && st.results.length);
  }

  function getFilteredScanRows() {
    const rows = (state.scanState && state.scanState.results) || [];
    const q = ($("#s-result-search").value || "").trim().toLowerCase();
    return rows.filter((r) => {
      if (state.scanResultFilter === "available" && r.status !== "available") return false;
      if (state.scanResultFilter === "sold_out" && r.status !== "sold_out") return false;
      if (q) {
        const itemsTxt = (r.matched_items || []).map((i) => i.name).join(" ");
        if (!`${r.shop_name} ${r.district} ${r.address} ${itemsTxt}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }

  function renderScanResults() {
    const listEl = $("#scan-results-list");
    const st = state.scanState;
    const rows = getFilteredScanRows();

    if (!rows.length) {
      const msg =
        st && st.status === "running"
          ? "正在扫描中，命中门店将实时显示..."
          : st && st.results && st.results.length
            ? "当前筛选下无门店，可切换“全部命中”查看"
            : "尚未发现命中门店";
      listEl.innerHTML = `<div class="m-empty-compact">${esc(msg)}</div>`;
      return;
    }

    listEl.innerHTML = rows
      .map((r) => {
        const badge =
          r.status === "available"
            ? `<span class="badge badge-available">有货 (${r.available_count})</span>`
            : '<span class="badge badge-sold">已售罄</span>';
        const wait = r.is_open ? (r.expect_time != null ? `营业中 · 约${r.expect_time}分` : "营业中") : "已打烊";
        const itemsHtml = (r.matched_items || [])
          .map(
            (it) => `
            <span class="item-pill ${it.is_enable ? "ok" : "sold"}">
              <span>${esc(it.name)}</span>
              ${it.price ? `<span>¥${esc(it.price)}</span>` : ""}
              <span>${it.is_enable ? "有货" : "售罄"}</span>
            </span>`
          )
          .join("");

        return `
          <article class="m-card scan-res-card ${r.status === "available" ? "has-available" : ""}">
            <div class="scan-res-top">
              <div class="scan-res-name">${esc(r.shop_name)}</div>
              ${badge}
            </div>
            <div class="scan-res-meta">${esc(r.district || "")} · ${esc(wait)}</div>
            <div class="scan-res-meta">${esc(r.address || "")}</div>
            <div class="items-wrap" style="margin-top:2px">${itemsHtml}</div>
            <div class="scan-res-actions">
              <button class="btn-ghost btn-xs" data-scan-menu="${r.shop_id}">看菜单</button>
              <button class="btn-secondary btn-xs" data-scan-watch="${r.shop_id}">加入蹲守</button>
            </div>
          </article>`;
      })
      .join("");
  }

  $("#scan-result-filter").addEventListener("click", (e) => {
    const b = e.target.closest(".m-seg-btn");
    if (!b) return;
    state.scanResultFilter = b.dataset.filter;
    $$("#scan-result-filter .m-seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    renderScanResults();
  });
  $("#s-result-search").addEventListener("input", renderScanResults);

  $("#btn-copy-results").addEventListener("click", async () => {
    const rows = getFilteredScanRows();
    if (!rows.length) return toast("当前列表为空");
    const cityName = (state.scanState.config && state.scanState.config.city_name) || "";
    const lines = [`【喜茶库存扫描 · ${cityName}】（共 ${rows.length} 家）`];
    for (const r of rows) {
      const items = (r.matched_items || [])
        .filter((i) => state.scanResultFilter !== "available" || i.is_enable)
        .map((i) => `${i.name}(${i.is_enable ? "有货" : "售罄"})`)
        .join("、");
      lines.push(`- ${r.shop_name} [${r.district}]：${items}`);
    }
    try {
      await backend.copyText(lines.join("\n"));
      toast(`已复制 ${rows.length} 家门店清单到剪贴板`);
    } catch {
      toast("复制失败");
    }
  });

  $("#scan-results-list").addEventListener("click", async (e) => {
    const menuBtn = e.target.closest("button[data-scan-menu]");
    if (menuBtn) {
      const row = (state.scanState.results || []).find((r) => r.shop_id === Number(menuBtn.dataset.scanMenu));
      if (row) {
        openMenuSheet({
          id: row.shop_id,
          name: row.shop_name,
          city: row.city,
          city_code: row.city_code,
          district: row.district,
          address: row.address,
        });
      }
      return;
    }

    const watchBtn = e.target.closest("button[data-scan-watch]");
    if (watchBtn) {
      const row = (state.scanState.results || []).find((r) => r.shop_id === Number(watchBtn.dataset.scanWatch));
      if (!row) return;
      const cfg = (state.scanState && state.scanState.config) || {};
      const matchedPids = (row.matched_items || []).map((i) => i.id);
      const product_names = {};
      (row.matched_items || []).forEach((i) => {
        product_names[String(i.id)] = i.name;
      });
      try {
        const res = await backend.createTask({
          enabled: true,
          interval_sec: 30,
          shops: [
            {
              id: row.shop_id,
              name: row.shop_name,
              city: row.city,
              city_code: row.city_code,
              district: row.district,
              address: row.address,
            },
          ],
          product_ids: cfg.product_ids && cfg.product_ids.length ? cfg.product_ids : matchedPids.slice(0, 5),
          product_names,
          keywords: cfg.keywords || [],
          match_all: Boolean(cfg.match_all),
        });
        state.tasks.set(res.task.id, res.task);
        renderTasks();
        toast(`已加入蹲守：${row.shop_name}`);
      } catch (err) {
        toast(err.message);
      }
    }
  });

  /* ==================== Tab 3: 变更记录 ==================== */
  function renderEvents() {
    const badge = $("#events-count-badge");
    const restockedCnt = state.events.filter((e) => e.kind === "restocked").length;
    badge.textContent = String(restockedCnt);
    badge.hidden = restockedCnt === 0;
    $("#events-summary-text").textContent = state.events.length ? `共 ${state.events.length} 条变更记录` : "最近状态变更";

    const listEl = $("#events-list");
    if (!state.events.length) {
      listEl.innerHTML = '<div class="m-empty-compact">检测到“售罄/未上架 → 重新上架”或“有货 → 售罄”时将记录于此。</div>';
      return;
    }
    listEl.innerHTML = state.events
      .slice(0, 100)
      .map(
        (ev) => `
        <article class="m-card event-card kind-${esc(ev.kind)}">
          <div class="event-top">
            <span class="event-shop">${esc(ev.shop_name)}</span>
            <span class="event-time mono-num">${esc(ev.time || ev.short_time)}</span>
          </div>
          <div class="event-summary">${esc(ev.summary)}</div>
        </article>`
      )
      .join("");
  }

  $("#btn-clear-events").addEventListener("click", async () => {
    await backend.clearEvents();
    state.events = [];
    renderEvents();
  });

  /* ==================== 全屏门店实时菜单弹层 ==================== */
  async function openMenuSheet(shop) {
    state.drawerShop = shop;
    state.drawerMenu = null;
    $("#drawer-shop-name").textContent = shop.name || `门店 ${shop.id}`;
    $("#drawer-shop-meta").textContent = `${shop.district || ""} ${shop.address || ""} · ID ${shop.id}`.trim();
    $("#drawer-search").value = "";
    $("#drawer-body").innerHTML = '<div class="m-empty-compact">正在拉取实时菜单...</div>';
    $("#menu-sheet").hidden = false;

    try {
      state.drawerMenu = await backend.getShopMenu(shop.id);
      renderMenuSheet();
    } catch (err) {
      $("#drawer-body").innerHTML = `<div class="m-empty-compact">${esc(err.message)}</div>`;
    }
  }

  function closeMenuSheet() {
    $("#menu-sheet").hidden = true;
  }

  $("#btn-close-menu").addEventListener("click", closeMenuSheet);
  $("#drawer-search").addEventListener("input", renderMenuSheet);
  $("#drawer-filter").addEventListener("click", (e) => {
    const b = e.target.closest(".m-seg-btn");
    if (!b) return;
    state.drawerFilter = b.dataset.filter;
    $$("#drawer-filter .m-seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    renderMenuSheet();
  });

  function renderMenuSheet() {
    if (!state.drawerMenu) return;
    const q = ($("#drawer-search").value || "").trim().toLowerCase();
    const filter = state.drawerFilter;
    const html = (state.drawerMenu.categories || [])
      .map((cat) => {
        const items = (cat.items || []).filter((it) => {
          if (filter === "available" && !it.is_enable) return false;
          if (filter === "sold_out" && it.is_enable) return false;
          if (filter === "special" && !["combo", "merch"].includes(it.kind)) return false;
          if (q && !`${it.name} ${it.label} ${cat.name} ${it.id}`.toLowerCase().includes(q)) return false;
          return true;
        });
        if (!items.length) return "";
        return `
          <div class="menu-cat">
            <div class="menu-cat-title">${esc(cat.name)} (${items.length})</div>
            ${items
              .map(
                (it) => `
                <div class="menu-item-row">
                  <div class="menu-item-top">
                    <div class="menu-item-head">
                      <span class="menu-item-name">${esc(it.name)}</span>
                      ${it.label ? `<span class="badge badge-unlisted">${esc(it.label)}</span>` : ""}
                    </div>
                    ${it.is_enable ? '<span class="badge badge-available">有货</span>' : '<span class="badge badge-sold">售罄</span>'}
                  </div>
                  <div class="menu-item-bottom">
                    <div class="menu-item-sub mono-num">
                      ${it.price ? `¥${esc(it.price)} · ` : ""}#${it.id}
                      <button type="button" class="btn-ghost btn-xs" style="height:22px;padding:0 5px" data-sku-detail="${it.id}">查限购</button>
                    </div>
                    <div class="menu-item-actions">
                      <button type="button" class="btn-secondary btn-xs" data-pick-watch="${it.id}" data-prod-name="${esc(it.name)}">选为蹲守</button>
                      <button type="button" class="btn-ghost btn-xs" data-pick-scan="${it.id}" data-prod-name="${esc(it.name)}">全城搜</button>
                    </div>
                  </div>
                  <div class="sku-detail-line" id="sku-detail-${it.id}" hidden></div>
                </div>`
              )
              .join("")}
          </div>`;
      })
      .filter(Boolean)
      .join("");
    $("#drawer-body").innerHTML = html || '<div class="m-empty-compact">无匹配商品</div>';
  }

  $("#drawer-body").addEventListener("click", async (e) => {
    const wBtn = e.target.closest("button[data-pick-watch]");
    if (wBtn) {
      const pid = Number(wBtn.dataset.pickWatch);
      const pname = wBtn.dataset.prodName;
      state.watchSelectedProducts.set(pid, { id: pid, name: pname });
      if (state.drawerShop && !state.watchSelectedShops.has(state.drawerShop.id)) {
        state.watchSelectedShops.set(state.drawerShop.id, state.drawerShop);
      }
      renderWatchSelectedChips();
      renderWatchShopPicker();
      closeMenuSheet();
      openCreateSheet();
      toast(`已选商品：${pname}`);
      return;
    }

    const sBtn = e.target.closest("button[data-pick-scan]");
    if (sBtn) {
      const pid = Number(sBtn.dataset.pickScan);
      const pname = sBtn.dataset.prodName;
      state.scanSelectedProducts.clear();
      state.scanSelectedProducts.set(pid, { id: pid, name: pname });
      $("#s-keywords").value = "";
      $("#s-kind").value = "all";
      renderScanSelectedProducts();
      closeMenuSheet();
      closeCreateSheet();
      switchTab("scan");
      toast(`已锁定全城搜索：${pname}`);
      return;
    }

    const skuBtn = e.target.closest("button[data-sku-detail]");
    if (skuBtn && state.drawerShop) {
      const pid = Number(skuBtn.dataset.skuDetail);
      const line = $(`#sku-detail-${pid}`);
      line.hidden = false;
      line.textContent = "查询中...";
      try {
        const d = await backend.getProductDetail(state.drawerShop.id, pid);
        const parts = (d.skus || []).map((sk) => `SKU ${sk.sku_id}: ${sk.is_enable ? "可售" : "售罄"}${sk.limit != null ? `，限购${sk.limit}` : ""}`);
        line.textContent = parts.length ? `${parts.join("；")} (${d.latency_ms}ms)` : "无额外限购信息";
      } catch (err) {
        line.textContent = err.message;
      }
    }
  });

  /* ==================== 实时事件接收（原生推流 / Web SSE） ==================== */
  function handleIncomingEvent(type, data) {
    if (type === "task_update") {
      state.tasks.set(data.id, data);
      renderTasks();
    } else if (type === "task_deleted") {
      state.tasks.delete(data.id);
      renderTasks();
    } else if (type === "watch_event") {
      state.events.unshift(data);
      if (state.events.length > 150) state.events.length = 150;
      renderEvents();
    } else if (type === "events_cleared") {
      state.events = [];
      renderEvents();
    } else if (type === "scan_progress") {
      state.scanState = { ...(state.scanState || {}), ...data };
      renderScanProgress();
    } else if (type === "scan_reset") {
      state.scanState = { ...data, results: [] };
      renderScanProgress();
      renderScanResults();
    } else if (type === "scan_result") {
      if (!state.scanState) state.scanState = { results: [] };
      state.scanState = { ...state.scanState, ...data.progress };
      state.scanState.results = state.scanState.results || [];
      state.scanState.results.push(data.row);
      state.scanState.results.sort((a, b) => {
        if (a.status !== b.status) return a.status === "available" ? -1 : 1;
        return (a.expect_time ?? 999) - (b.expect_time ?? 999);
      });
      renderScanProgress();
      renderScanResults();
    } else if (type === "scan_done") {
      state.scanState = { ...(state.scanState || {}), ...data };
      renderScanProgress();
      backend.getScanStatus().then((full) => {
        state.scanState = full;
        renderScanProgress();
        renderScanResults();
      }).catch(() => {});
    }
  }

  window.__onNativeEvent = (type, payload) => handleIncomingEvent(type, payload);

  function connectWebSSE() {
    const es = new EventSource("/api/stream");
    ["task_update", "task_deleted", "watch_event", "events_cleared", "scan_progress", "scan_reset", "scan_result", "scan_done"].forEach((ev) => {
      es.addEventListener(ev, (e) => handleIncomingEvent(ev, JSON.parse(e.data)));
    });
  }

  /* ==================== 省市下拉联动 ==================== */
  $("#w-province").addEventListener("change", () => {
    const c = fillCities($("#w-city"), $("#w-province").value, null);
    if (c) saveRegion("w", $("#w-province").value, c.city_code);
    loadWatchCityShops(false);
  });
  $("#w-city").addEventListener("change", () => {
    saveRegion("w", $("#w-province").value, $("#w-city").value);
    loadWatchCityShops(false);
  });
  $("#s-province").addEventListener("change", () => {
    const c = fillCities($("#s-city"), $("#s-province").value, null);
    if (c) saveRegion("s", $("#s-province").value, c.city_code);
    renderScanDistricts();
  });
  $("#s-city").addEventListener("change", () => {
    saveRegion("s", $("#s-province").value, $("#s-city").value);
    renderScanDistricts();
  });

  /* ==================== 启动初始化 ==================== */
  async function boot() {
    try {
      const [areas, taskData, scanData, settings] = await Promise.all([
        backend.getAreas(false),
        backend.getTasks(),
        backend.getScanStatus(),
        backend.getSettings(),
      ]);

      state.areas = areas;
      state.notifyEnabled = Boolean(settings && settings.notify_enabled);
      if (settings && (settings.theme === "dark" || settings.theme === "light")) {
        applyTheme(settings.theme, false);
      }
      renderNotifyToggle();

      const wLast = loadRegion("w");
      fillProvinces($("#w-province"), wLast.prov);
      fillCities($("#w-city"), $("#w-province").value, wLast.city);

      const sLast = loadRegion("s");
      fillProvinces($("#s-province"), sLast.prov);
      fillCities($("#s-city"), $("#s-province").value, sLast.city);
      renderScanDistricts();

      (taskData.tasks || []).forEach((t) => state.tasks.set(t.id, t));
      state.events = taskData.events || [];
      renderTasks();
      renderEvents();

      state.scanState = scanData;
      renderScanProgress();
      renderScanResults();

      if (!isNative) connectWebSSE();
    } catch (err) {
      toast(`初始化失败：${err.message}`);
    }
  }

  initTheme();
  boot();
})();
