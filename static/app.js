(() => {
  "use strict";

  const state = {
    areas: null, // { provinces: [...] }
    watchShopsList: [],
    watchSelectedShops: new Map(), // id -> shop
    watchSelectedProducts: new Map(), // id -> { id, name }
    tasks: new Map(), // id -> task
    events: [],
    scanState: null,
    scanSelectedDistricts: new Set(),
    scanSelectedProducts: new Map(), // id -> { id, name }
    scanResultFilter: "available",
    drawerShop: null,
    drawerMenu: null,
    drawerFilter: "all",
    eventSource: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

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
    el.className = "toast";
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      ...opts,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { detail: text };
    }
    if (!res.ok) {
      throw new Error((data && (data.detail || data.message)) || `请求失败 (${res.status})`);
    }
    return data;
  }

  /* ==================== 暗黑模式切换 ==================== */
  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#1b1a18" : "#ffffff");
    const btn = $("#btn-theme-toggle");
    if (btn) btn.title = isDark ? "切换到浅色模式" : "切换到暗黑模式";
    try {
      localStorage.setItem("heytea_theme", isDark ? "dark" : "light");
    } catch {}
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem("heytea_theme") || "light";
    } catch {}
    applyTheme(saved === "dark" ? "dark" : "light");
    const btn = $("#btn-theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        applyTheme(cur === "dark" ? "light" : "dark");
      });
    }
  }

  /* ==================== Tab 切换 ==================== */
  function switchTab(tab) {
    $$(".tab-btn").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    $("#view-watch").classList.toggle("active", tab === "watch");
    $("#view-scan").classList.toggle("active", tab === "scan");
  }

  $$(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  /* ==================== 省市数据初始化 ==================== */
  function fillProvinces(selectEl, defaultProv) {
    selectEl.innerHTML = "";
    for (const p of state.areas.provinces) {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = `${p.name} (${p.cities.length})`;
      selectEl.appendChild(opt);
    }
    if (defaultProv && state.areas.provinces.some((p) => p.name === defaultProv)) {
      selectEl.value = defaultProv;
    }
  }

  function fillCities(selectEl, provinceName, defaultCityCode) {
    const prov = state.areas.provinces.find((p) => p.name === provinceName) || state.areas.provinces[0];
    selectEl.innerHTML = "";
    if (!prov) return null;
    for (const c of prov.cities) {
      const opt = document.createElement("option");
      opt.value = c.city_code;
      opt.textContent = c.name;
      selectEl.appendChild(opt);
    }
    if (defaultCityCode && prov.cities.some((c) => c.city_code === defaultCityCode)) {
      selectEl.value = defaultCityCode;
    }
    return prov.cities.find((c) => c.city_code === selectEl.value) || prov.cities[0] || null;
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

  function saveLastRegion(prefix, prov, cityCode) {
    try {
      localStorage.setItem(`heytea_${prefix}_prov`, prov);
      localStorage.setItem(`heytea_${prefix}_city`, cityCode);
    } catch {}
  }

  function getLastRegion(prefix) {
    try {
      return {
        prov: localStorage.getItem(`heytea_${prefix}_prov`) || "广东省",
        city: localStorage.getItem(`heytea_${prefix}_city`) || "156440300",
      };
    } catch {
      return { prov: "广东省", city: "156440300" };
    }
  }

  /* ==================== 视图一：特定门店蹲守 ==================== */
  async function loadWatchCityShops(refresh = false) {
    const cityCode = $("#w-city").value;
    if (!cityCode) return;
    const listEl = $("#w-shop-list");
    listEl.innerHTML = '<div class="empty-hint">加载门店中...</div>';
    try {
      const data = await api(`/api/shops?city_code=${encodeURIComponent(cityCode)}&refresh=${refresh}`);
      state.watchShopsList = data.shops || [];
      renderWatchShopPicker();
    } catch (err) {
      listEl.innerHTML = `<div class="empty-hint">${esc(err.message)}</div>`;
    }
  }

  function renderWatchShopPicker() {
    const listEl = $("#w-shop-list");
    const q = ($("#w-shop-search").value || "").trim().toLowerCase();
    const filtered = state.watchShopsList.filter((s) => {
      if (!q) return true;
      return `${s.name} ${s.district} ${s.address} ${s.id}`.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-hint">未找到匹配门店</div>';
      return;
    }

    const html = filtered
      .slice(0, 120)
      .map((s) => {
        const checked = state.watchSelectedShops.has(s.id) ? "checked" : "";
        const openTag = s.is_open
          ? `<span style="color:var(--ok-ink)">营业中</span>`
          : `<span>已打烊</span>`;
        const waitText = s.is_open && s.expect_time != null ? `· 约${s.expect_time}分` : "";
        return `
          <div class="shop-pick-row">
            <label class="shop-pick-left">
              <input type="checkbox" data-pick-shop="${s.id}" ${checked} />
              <div class="shop-pick-info">
                <div class="shop-pick-name" title="${esc(s.name)}">${esc(s.name)}</div>
                <div class="shop-pick-sub">${esc(s.district || "")} ${openTag} ${waitText}</div>
              </div>
            </label>
            <button type="button" class="btn-ghost btn-xs" data-open-menu="${s.id}">看菜单</button>
          </div>
        `;
      })
      .join("");
    listEl.innerHTML = html;
  }

  function renderWatchSelectedChips() {
    const shopsWrap = $("#w-selected-shops-wrap");
    const shopsEl = $("#w-selected-shops");
    $("#w-selected-shops-count").textContent = String(state.watchSelectedShops.size);
    if (state.watchSelectedShops.size === 0) {
      shopsWrap.hidden = true;
    } else {
      shopsWrap.hidden = false;
      shopsEl.innerHTML = Array.from(state.watchSelectedShops.values())
        .map(
          (s) => `
          <span class="chip">
            <span>${esc(s.name)}</span>
            <button type="button" class="chip-remove" data-rm-shop="${s.id}" aria-label="移除">&times;</button>
          </span>`
        )
        .join("");
    }

    const prodsWrap = $("#w-selected-products-wrap");
    const prodsEl = $("#w-selected-products");
    if (state.watchSelectedProducts.size === 0) {
      prodsWrap.hidden = true;
    } else {
      prodsWrap.hidden = false;
      prodsEl.innerHTML = Array.from(state.watchSelectedProducts.values())
        .map(
          (p) => `
          <span class="chip">
            <span>${esc(p.name)}</span>
            <button type="button" class="chip-remove" data-rm-prod="${p.id}" aria-label="移除">&times;</button>
          </span>`
        )
        .join("");
    }
  }

  function syncIntervalPresets(val) {
    const num = Math.max(1, Math.min(3600, Number(val) || 30));
    $$("#w-interval-presets .chip-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.sec) === num);
    });
    $("#w-freq-hint").hidden = num > 3;
  }

  $("#w-interval-presets").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip-btn");
    if (!btn) return;
    const sec = Number(btn.dataset.sec);
    $("#w-interval").value = String(sec);
    syncIntervalPresets(sec);
  });

  $("#w-interval").addEventListener("input", (e) => syncIntervalPresets(e.target.value));

  $("#w-shop-list").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-pick-shop]");
    if (!cb) return;
    const id = Number(cb.dataset.pickShop);
    const shop = state.watchShopsList.find((s) => s.id === id);
    if (!shop) return;
    if (cb.checked) state.watchSelectedShops.set(id, shop);
    else state.watchSelectedShops.delete(id);
    renderWatchSelectedChips();
  });

  $("#w-shop-list").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-open-menu]");
    if (!btn) return;
    const id = Number(btn.dataset.openMenu);
    const shop = state.watchShopsList.find((s) => s.id === id);
    if (shop) openMenuDrawer(shop);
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

  $("#w-shop-search").addEventListener("input", renderWatchShopPicker);
  $("#w-refresh-shops").addEventListener("click", () => loadWatchCityShops(true));

  $("#btn-create-task").addEventListener("click", async () => {
    const shops = Array.from(state.watchSelectedShops.values());
    if (!shops.length) {
      toast("请先勾选至少一家目标门店");
      return;
    }
    const product_ids = Array.from(state.watchSelectedProducts.keys());
    const product_names = {};
    state.watchSelectedProducts.forEach((p, id) => {
      product_names[String(id)] = p.name;
    });
    const keywords = ($("#w-keywords").value || "").trim();
    if (!product_ids.length && !keywords) {
      toast("请点选至少一个商品，或输入关键词");
      return;
    }

    const interval_sec = Math.max(1, Math.min(3600, Number($("#w-interval").value) || 30));
    const btn = $("#btn-create-task");
    btn.disabled = true;
    try {
      const res = await api("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          name: ($("#w-task-name").value || "").trim(),
          enabled: true,
          interval_sec,
          shops,
          product_ids,
          product_names,
          keywords,
          exclude_keywords: ($("#w-exclude").value || "").trim(),
          match_all: $("#w-match-all").checked,
        }),
      });
      state.tasks.set(res.task.id, res.task);
      renderTasks();
      $("#w-task-name").value = "";
      toast("已创建并开始监控");
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  function renderTasks() {
    const list = Array.from(state.tasks.values()).sort((a, b) =>
      String(b.created_at || "").localeCompare(String(a.created_at || ""))
    );
    const runningCount = list.filter((t) => t.enabled).length;
    const badge = $("#running-count-badge");
    badge.textContent = String(runningCount);
    badge.hidden = runningCount === 0;
    $("#tasks-summary").textContent = list.length ? `共 ${list.length} 个任务 · ${runningCount} 个运行中` : "暂无任务";

    const container = $("#tasks-container");
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-title">暂无特定门店蹲守任务</div>
          <div class="empty-desc">在左侧选择 1 家或多家门店，点选商品或输入关键词即可开始按秒级/分钟级轮询。</div>
        </div>`;
      return;
    }

    container.innerHTML = list
      .map((t) => {
        const states = t.shop_states || {};
        const anyAvail = Object.values(states).some((st) => st && st.status === "available");
        const dotCls = t.backoff_sec > 0 ? "backoff" : t.enabled ? "running" : "";
        const targetBadges = [];
        for (const pid of t.product_ids || []) {
          const pname = (t.product_names && t.product_names[String(pid)]) || `#${pid}`;
          targetBadges.push(`商品:${pname}`);
        }
        for (const kw of t.keywords || []) {
          targetBadges.push(`词:${kw}`);
        }

        const shopsHtml = (t.shops || [])
          .map((s) => {
            const st = states[String(s.id)];
            let statusBadge = '<span class="badge badge-unlisted">等待首次检查</span>';
            let rowCls = "";
            let itemsHtml = "";
            let metaText = "";
            if (st) {
              if (st.status === "available") {
                statusBadge = `<span class="badge badge-available">有货可买 (${st.available_count || 1})</span>`;
                rowCls = "state-available";
              } else if (st.status === "sold_out") {
                statusBadge = '<span class="badge badge-sold">已售罄</span>';
              } else if (st.status === "unlisted") {
                statusBadge = '<span class="badge badge-unlisted">未上架</span>';
              } else {
                statusBadge = '<span class="badge badge-warn">请求异常</span>';
              }
              if (st.matched_items && st.matched_items.length) {
                itemsHtml = `<div class="task-shop-items">${st.matched_items
                  .map(
                    (it) => `
                      <span class="item-pill ${it.is_enable ? "ok" : "sold"}">
                        <span>${esc(it.name)}</span>
                        ${it.price ? `<span class="price">¥${esc(it.price)}</span>` : ""}
                        <span>${it.is_enable ? "有货" : "售罄"}</span>
                      </span>`
                  )
                  .join("")}</div>`;
              }
              metaText = st.error
                ? `<span style="color:var(--warn-ink)">${esc(st.error)}</span>`
                : `<span class="muted-meta mono-num">${esc(st.updated_at || "")}${st.latency_ms ? ` · ${st.latency_ms}ms` : ""}</span>`;
            }

            return `
              <div class="task-shop-row ${rowCls}">
                <div class="task-shop-left">
                  <div class="task-shop-head">
                    <span class="task-shop-name">${esc(s.name)}</span>
                    ${statusBadge}
                  </div>
                  ${itemsHtml}
                </div>
                <div class="task-shop-right">
                  ${metaText}
                  <button class="btn-ghost btn-xs" data-task-shop-menu="${s.id}" data-task-id="${t.id}">看菜单</button>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <article class="task-card ${anyAvail ? "has-available" : ""}" data-task-card="${t.id}">
            <div class="task-top">
              <div class="task-title-wrap">
                <span class="status-dot ${dotCls}"></span>
                <span class="task-name">${esc(t.name)}</span>
              </div>
              <div class="task-actions">
                <label class="inline-freq" title="修改后回车或失焦立即生效（1-3600秒）">
                  <span>每</span>
                  <input type="number" min="1" max="3600" step="1" value="${Math.round(t.interval_sec || 30)}" data-freq-task="${t.id}" />
                  <span>秒</span>
                </label>
                <button class="btn-secondary btn-sm" data-check-task="${t.id}">立即查</button>
                <button class="btn-secondary btn-sm" data-toggle-task="${t.id}">${t.enabled ? "暂停" : "开始"}</button>
                <button class="btn-ghost btn-sm btn-danger-text" data-del-task="${t.id}">删除</button>
              </div>
            </div>

            <div class="task-meta">
              <span>条件：${esc(targetBadges.join(" · "))}</span>
              <span class="mono-num">已查 ${t.check_count || 0} 次</span>
              ${t.last_check_at ? `<span class="mono-num">最近 ${esc(t.last_check_at)}</span>` : ""}
            </div>

            ${
              t.backoff_sec > 0
                ? `<div class="task-backoff-note">已触发限流保护：自动降速至每 ${Math.round(t.backoff_sec)} 秒问询一次，恢复正常后自动还原。</div>`
                : ""
            }

            <div class="task-shops">${shopsHtml}</div>
          </article>
        `;
      })
      .join("");
  }

  $("#tasks-container").addEventListener("click", async (e) => {
    const toggleBtn = e.target.closest("button[data-toggle-task]");
    if (toggleBtn) {
      const id = toggleBtn.dataset.toggleTask;
      const t = state.tasks.get(id);
      if (!t) return;
      try {
        const res = await api(`/api/tasks/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ enabled: !t.enabled }),
        });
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
        const res = await api(`/api/tasks/${id}/check`, { method: "POST" });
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
        await api(`/api/tasks/${id}`, { method: "DELETE" });
        state.tasks.delete(id);
        renderTasks();
        toast("任务已删除");
      } catch (err) {
        toast(err.message);
      }
      return;
    }

    const menuBtn = e.target.closest("button[data-task-shop-menu]");
    if (menuBtn) {
      const tid = menuBtn.dataset.taskId;
      const sid = Number(menuBtn.dataset.taskShopMenu);
      const t = state.tasks.get(tid);
      const shop = t && (t.shops || []).find((s) => s.id === sid);
      if (shop) openMenuDrawer(shop);
    }
  });

  $("#tasks-container").addEventListener("change", async (e) => {
    const input = e.target.closest("input[data-freq-task]");
    if (!input) return;
    const id = input.dataset.freqTask;
    const sec = Math.max(1, Math.min(3600, Number(input.value) || 30));
    input.value = String(sec);
    try {
      const res = await api(`/api/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ interval_sec: sec }),
      });
      state.tasks.set(id, res.task);
      renderTasks();
      toast(`已调整为每 ${sec} 秒问询一次`);
    } catch (err) {
      toast(err.message);
    }
  });

  function renderEvents() {
    const el = $("#events-container");
    if (!state.events.length) {
      el.innerHTML = '<div class="empty-hint">监控期间检测到“售罄/未上架 → 重新上架”或“有货 → 售罄”时将记录于此。</div>';
      return;
    }
    el.innerHTML = state.events
      .slice(0, 80)
      .map(
        (ev) => `
        <div class="event-row kind-${esc(ev.kind)}">
          <span class="event-time mono-num">${esc(ev.short_time || ev.time)}</span>
          <span class="event-shop">${esc(ev.shop_name)}</span>
          <span class="event-summary">${esc(ev.summary)}</span>
        </div>`
      )
      .join("");
  }

  $("#btn-clear-events").addEventListener("click", async () => {
    await api("/api/events", { method: "DELETE" });
    state.events = [];
    renderEvents();
  });

  /* ==================== 视图二：全城扫货 ==================== */
  function renderScanDistricts() {
    const cityObj = findCityObj($("#s-city").value);
    const wrap = $("#s-districts");
    state.scanSelectedDistricts.clear();
    if (!cityObj || !cityObj.districts || !cityObj.districts.length) {
      wrap.innerHTML = '<span class="muted-meta">全市门店</span>';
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
    const btn = e.target.closest("button[data-dist]");
    if (!btn) return;
    const dist = btn.dataset.dist;
    if (dist === "__ALL__") {
      state.scanSelectedDistricts.clear();
    } else if (state.scanSelectedDistricts.has(dist)) {
      state.scanSelectedDistricts.delete(dist);
    } else {
      state.scanSelectedDistricts.add(dist);
    }
    $$("#s-districts .district-chip").forEach((b) => {
      const d = b.dataset.dist;
      if (d === "__ALL__") b.classList.toggle("active", state.scanSelectedDistricts.size === 0);
      else b.classList.toggle("active", state.scanSelectedDistricts.has(d));
    });
  });

  function renderScanSelectedProducts() {
    const wrap = $("#s-selected-products-wrap");
    const el = $("#s-selected-products");
    if (!state.scanSelectedProducts.size) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    el.innerHTML = Array.from(state.scanSelectedProducts.values())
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
    const btn = e.target.closest("button[data-rm-scan-prod]");
    if (!btn) return;
    state.scanSelectedProducts.delete(Number(btn.dataset.rmScanProd));
    renderScanSelectedProducts();
  });

  $("#btn-sample-menu").addEventListener("click", async () => {
    const cityCode = $("#s-city").value;
    if (!cityCode) return;
    const btn = $("#btn-sample-menu");
    btn.disabled = true;
    try {
      const data = await api(`/api/shops?city_code=${encodeURIComponent(cityCode)}`);
      const shops = data.shops || [];
      const sample = shops.find((s) => s.is_open) || shops[0];
      if (!sample) {
        toast("该城市暂无门店");
        return;
      }
      openMenuDrawer(sample);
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
      toast("请输入商品关键词，或将分类设为“仅套餐 / 仅周边”");
      return;
    }

    try {
      const res = await api("/api/scan/start", {
        method: "POST",
        body: JSON.stringify({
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
        }),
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
      const res = await api("/api/scan/stop", { method: "POST" });
      state.scanState = res;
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
    $("#m-progress").textContent = `${st.scanned || 0} / ${st.total || 0}`;
    $("#m-avail").textContent = String(st.available_shops || 0);
    $("#m-sold").textContent = String(st.sold_out_shops || 0);
    $("#m-elapsed").textContent = `${Number(st.elapsed_sec || 0).toFixed(1)}s`;

    const pct = st.total > 0 ? Math.min(100, Math.round((st.scanned / st.total) * 100)) : 0;
    $("#scan-progress-fill").style.width = `${pct}%`;

    const hasRows = (st.results || []).length > 0;
    $("#btn-export-csv").disabled = !hasRows;
  }

  function renderScanResults() {
    const tbody = $("#scan-results-tbody");
    const st = state.scanState;
    const rows = (st && st.results) || [];
    const q = ($("#s-result-search").value || "").trim().toLowerCase();

    const filtered = rows.filter((r) => {
      if (state.scanResultFilter === "available" && r.status !== "available") return false;
      if (state.scanResultFilter === "sold_out" && r.status !== "sold_out") return false;
      if (q) {
        const itemsTxt = (r.matched_items || []).map((i) => i.name).join(" ");
        if (!`${r.shop_name} ${r.district} ${r.address} ${itemsTxt}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      const msg =
        st && st.status === "running"
          ? "正在扫描中，发现命中门店将实时显示..."
          : rows.length
            ? "当前筛选条件下无匹配门店（可切换“全部命中”查看售罄门店）"
            : "暂无命中门店";
      tbody.innerHTML = `<tr><td colspan="5" class="table-empty">${esc(msg)}</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((r) => {
        const statusBadge =
          r.status === "available"
            ? `<span class="badge badge-available">有货 (${r.available_count})</span>`
            : `<span class="badge badge-sold">已售罄</span>`;
        const waitInfo = r.is_open
          ? r.expect_time != null
            ? `营业中 · 约${r.expect_time}分`
            : "营业中"
          : "已打烊";
        const itemsHtml = (r.matched_items || [])
          .map(
            (it) => `
            <span class="item-pill ${it.is_enable ? "ok" : "sold"}">
              <span>${esc(it.name)}</span>
              ${it.price ? `<span class="price">¥${esc(it.price)}</span>` : ""}
              <span>${it.is_enable ? "有货" : "售罄"}</span>
            </span>`
          )
          .join("");

        return `
          <tr>
            <td>
              <div class="cell-shop-name">${esc(r.shop_name)}</div>
              <div class="cell-shop-addr">${esc(r.address || "")}</div>
            </td>
            <td>${esc(r.district || "-")}</td>
            <td>
              <div>${statusBadge}</div>
              <div class="cell-shop-addr">${esc(waitInfo)}</div>
            </td>
            <td>
              <div class="task-shop-items" style="margin-top:0">${itemsHtml}</div>
            </td>
            <td>
              <div class="cell-actions">
                <button class="btn-ghost btn-xs" data-scan-menu="${r.shop_id}">看菜单</button>
                <button class="btn-secondary btn-xs" data-scan-watch="${r.shop_id}">加入蹲守</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  $("#scan-result-filter").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.scanResultFilter = btn.dataset.filter;
    $$("#scan-result-filter .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderScanResults();
  });

  $("#s-result-search").addEventListener("input", renderScanResults);

  $("#btn-export-csv").addEventListener("click", () => {
    const onlyAvail = state.scanResultFilter === "available";
    window.open(`/api/scan/export.csv?only_available=${onlyAvail}`, "_blank");
  });

  $("#scan-results-tbody").addEventListener("click", async (e) => {
    const menuBtn = e.target.closest("button[data-scan-menu]");
    if (menuBtn) {
      const sid = Number(menuBtn.dataset.scanMenu);
      const row = (state.scanState.results || []).find((r) => r.shop_id === sid);
      if (row) {
        openMenuDrawer({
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
      const sid = Number(watchBtn.dataset.scanWatch);
      const row = (state.scanState.results || []).find((r) => r.shop_id === sid);
      if (!row) return;
      const cfg = (state.scanState && state.scanState.config) || {};
      const matchedPids = (row.matched_items || []).map((i) => i.id);
      const productNames = {};
      (row.matched_items || []).forEach((i) => {
        productNames[String(i.id)] = i.name;
      });
      try {
        const res = await api("/api/tasks", {
          method: "POST",
          body: JSON.stringify({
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
            product_names: productNames,
            keywords: cfg.keywords || [],
            match_all: Boolean(cfg.match_all),
          }),
        });
        state.tasks.set(res.task.id, res.task);
        renderTasks();
        toast(`已将「${row.shop_name}」加入蹲守列表（默认 30s）`);
      } catch (err) {
        toast(err.message);
      }
    }
  });

  /* ==================== 右侧门店实时菜单抽屉 ==================== */
  async function openMenuDrawer(shop) {
    state.drawerShop = shop;
    state.drawerMenu = null;
    $("#drawer-shop-name").textContent = shop.name || `门店 ${shop.id}`;
    $("#drawer-shop-meta").textContent = `${shop.district || ""} ${shop.address || ""} · ID ${shop.id}`.trim();
    $("#drawer-search").value = "";
    $("#drawer-body").innerHTML = '<div class="empty-hint">正在拉取该门店实时菜单...</div>';
    $("#menu-drawer-backdrop").hidden = false;
    $("#menu-drawer").classList.add("open");
    $("#menu-drawer").setAttribute("aria-hidden", "false");

    try {
      const data = await api(`/api/shops/${shop.id}/menu`);
      state.drawerMenu = data;
      renderDrawerMenu();
    } catch (err) {
      $("#drawer-body").innerHTML = `<div class="empty-hint">${esc(err.message)}</div>`;
    }
  }

  function closeMenuDrawer() {
    $("#menu-drawer").classList.remove("open");
    $("#menu-drawer").setAttribute("aria-hidden", "true");
    $("#menu-drawer-backdrop").hidden = true;
  }

  $("#btn-close-drawer").addEventListener("click", closeMenuDrawer);
  $("#menu-drawer-backdrop").addEventListener("click", closeMenuDrawer);
  $("#drawer-search").addEventListener("input", renderDrawerMenu);

  $("#drawer-filter").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.drawerFilter = btn.dataset.filter;
    $$("#drawer-filter .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderDrawerMenu();
  });

  function renderDrawerMenu() {
    const body = $("#drawer-body");
    if (!state.drawerMenu) return;
    const q = ($("#drawer-search").value || "").trim().toLowerCase();
    const filter = state.drawerFilter;

    const catsHtml = (state.drawerMenu.categories || [])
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
                  <div class="menu-item-main">
                    <div class="menu-item-head">
                      <span class="menu-item-name">${esc(it.name)}</span>
                      ${it.is_enable ? '<span class="badge badge-available">有货</span>' : '<span class="badge badge-sold">售罄</span>'}
                      ${it.label ? `<span class="badge badge-unlisted">${esc(it.label)}</span>` : ""}
                    </div>
                    <div class="menu-item-sub mono-num">
                      ${it.price ? `¥${esc(it.price)} · ` : ""}ID ${it.id}
                      <button type="button" class="btn-ghost btn-xs" style="height:20px;padding:0 5px;margin-left:4px" data-sku-detail="${it.id}">查限购/SKU</button>
                    </div>
                    <div class="sku-detail-line" id="sku-detail-${it.id}" hidden></div>
                  </div>
                  <div class="menu-item-actions">
                    <button type="button" class="btn-secondary btn-xs" data-pick-watch-prod="${it.id}" data-prod-name="${esc(it.name)}">选为蹲守</button>
                    <button type="button" class="btn-ghost btn-xs" data-pick-scan-prod="${it.id}" data-prod-name="${esc(it.name)}">全城搜</button>
                  </div>
                </div>`
              )
              .join("")}
          </div>`;
      })
      .filter(Boolean)
      .join("");

    body.innerHTML = catsHtml || '<div class="empty-hint">无匹配商品</div>';
  }

  $("#drawer-body").addEventListener("click", async (e) => {
    const watchBtn = e.target.closest("button[data-pick-watch-prod]");
    if (watchBtn) {
      const pid = Number(watchBtn.dataset.pickWatchProd);
      const pname = watchBtn.dataset.prodName;
      state.watchSelectedProducts.set(pid, { id: pid, name: pname });
      if (state.drawerShop && !state.watchSelectedShops.has(state.drawerShop.id)) {
        state.watchSelectedShops.set(state.drawerShop.id, state.drawerShop);
      }
      renderWatchSelectedChips();
      renderWatchShopPicker();
      toast(`已加入蹲守表单：${pname}`);
      return;
    }

    const scanBtn = e.target.closest("button[data-pick-scan-prod]");
    if (scanBtn) {
      const pid = Number(scanBtn.dataset.pickScanProd);
      const pname = scanBtn.dataset.prodName;
      state.scanSelectedProducts.clear();
      state.scanSelectedProducts.set(pid, { id: pid, name: pname });
      $("#s-keywords").value = "";
      $("#s-kind").value = "all";
      renderScanSelectedProducts();
      closeMenuDrawer();
      switchTab("scan");
      toast(`已锁定全城搜索商品：${pname}`);
      return;
    }

    const skuBtn = e.target.closest("button[data-sku-detail]");
    if (skuBtn && state.drawerShop) {
      const pid = Number(skuBtn.dataset.skuDetail);
      const line = $(`#sku-detail-${pid}`);
      line.hidden = false;
      line.textContent = "查询 SKU 状态中...";
      try {
        const d = await api(`/api/shops/${state.drawerShop.id}/products/${pid}`);
        const parts = (d.skus || []).map((sk) => {
          const lim = sk.limit != null ? `，限购 ${sk.limit}` : "";
          return `SKU ${sk.sku_id}: ${sk.is_enable ? "可售" : "售罄"}${lim}`;
        });
        line.textContent = parts.length ? `${parts.join("；")} (${d.latency_ms}ms)` : "无额外 SKU 限购信息";
      } catch (err) {
        line.textContent = err.message;
      }
    }
  });

  /* ==================== SSE 实时流 ==================== */
  function setConnState(online, text) {
    const pill = $("#conn-pill");
    pill.classList.toggle("online", online);
    pill.classList.toggle("offline", !online);
    $("#conn-text").textContent = text;
  }

  function connectSSE() {
    if (state.eventSource) {
      state.eventSource.close();
    }
    const es = new EventSource("/api/stream");
    state.eventSource = es;

    es.onopen = () => setConnState(true, "实时连接");
    es.onerror = () => setConnState(false, "重连中...");

    es.addEventListener("task_update", (e) => {
      const task = JSON.parse(e.data);
      state.tasks.set(task.id, task);
      renderTasks();
    });

    es.addEventListener("task_deleted", (e) => {
      const { id } = JSON.parse(e.data);
      state.tasks.delete(id);
      renderTasks();
    });

    es.addEventListener("watch_event", (e) => {
      const ev = JSON.parse(e.data);
      state.events.unshift(ev);
      if (state.events.length > 150) state.events.length = 150;
      renderEvents();
    });

    es.addEventListener("events_cleared", () => {
      state.events = [];
      renderEvents();
    });

    es.addEventListener("scan_progress", (e) => {
      const prog = JSON.parse(e.data);
      state.scanState = { ...(state.scanState || {}), ...prog };
      renderScanProgress();
    });

    es.addEventListener("scan_reset", (e) => {
      const prog = JSON.parse(e.data);
      state.scanState = { ...prog, results: [] };
      renderScanProgress();
      renderScanResults();
    });

    es.addEventListener("scan_result", (e) => {
      const { row, progress } = JSON.parse(e.data);
      if (!state.scanState) state.scanState = { results: [] };
      state.scanState = { ...state.scanState, ...progress };
      state.scanState.results = state.scanState.results || [];
      state.scanState.results.push(row);
      state.scanState.results.sort((a, b) => {
        if (a.status !== b.status) return a.status === "available" ? -1 : 1;
        return (a.expect_time ?? 999) - (b.expect_time ?? 999);
      });
      renderScanProgress();
      renderScanResults();
    });

    es.addEventListener("scan_done", async (e) => {
      const prog = JSON.parse(e.data);
      state.scanState = { ...(state.scanState || {}), ...prog };
      renderScanProgress();
      try {
        const full = await api("/api/scan/status");
        state.scanState = full;
        renderScanProgress();
        renderScanResults();
      } catch {}
    });
  }

  /* ==================== 退出后台服务 ==================== */
  $("#btn-shutdown").addEventListener("click", async () => {
    if (!confirm("确定关闭本地喜茶库存监控服务并退出？")) return;
    try {
      await api("/api/shutdown", { method: "POST" });
      if (state.eventSource) state.eventSource.close();
      setConnState(false, "已退出");
      document.body.innerHTML =
        '<div style="max-width:420px;margin:18vh auto;padding:28px;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:10px;text-align:center;">' +
        '<div style="font-size:16px;font-weight:600;margin-bottom:8px;">服务已安全关闭</div>' +
        '<div style="font-size:13px;color:var(--ink-secondary);">你可以直接关闭此窗口，下次双击桌面/目录快捷方式即可一键重启。</div>' +
        "</div>";
      setTimeout(() => {
        try {
          window.close();
        } catch {}
      }, 600);
    } catch (err) {
      toast(err.message);
    }
  });

  /* ==================== 省市联动事件 ==================== */
  $("#w-province").addEventListener("change", () => {
    const c = fillCities($("#w-city"), $("#w-province").value, null);
    if (c) saveLastRegion("watch", $("#w-province").value, c.city_code);
    loadWatchCityShops(false);
  });

  $("#w-city").addEventListener("change", () => {
    saveLastRegion("watch", $("#w-province").value, $("#w-city").value);
    loadWatchCityShops(false);
  });

  $("#s-province").addEventListener("change", () => {
    const c = fillCities($("#s-city"), $("#s-province").value, null);
    if (c) saveLastRegion("scan", $("#s-province").value, c.city_code);
    renderScanDistricts();
  });

  $("#s-city").addEventListener("change", () => {
    saveLastRegion("scan", $("#s-province").value, $("#s-city").value);
    renderScanDistricts();
  });

  /* ==================== 启动初始化 ==================== */
  async function boot() {
    try {
      const [areas, taskData, scanData, healthData] = await Promise.all([
        api("/api/areas"),
        api("/api/tasks"),
        api("/api/scan/status"),
        api("/api/health").catch(() => null),
      ]);

      if (healthData && healthData.lan_mode && healthData.mobile_url) {
        const lanBtn = $("#btn-lan-url");
        if (lanBtn) {
          lanBtn.hidden = false;
          lanBtn.title = `手机访问：${healthData.mobile_url}`;
          lanBtn.addEventListener("click", async () => {
            const url = healthData.mobile_url;
            try {
              if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(url);
                toast(`已复制手机访问地址：${url}`);
                return;
              }
            } catch {}
            window.prompt("复制此地址到 iPhone Safari 打开（可添加到主屏幕）：", url);
          });
        }
      }

      state.areas = areas;
      const wLast = getLastRegion("watch");
      fillProvinces($("#w-province"), wLast.prov);
      fillCities($("#w-city"), $("#w-province").value, wLast.city);

      const sLast = getLastRegion("scan");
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

      connectSSE();
      loadWatchCityShops(false);
    } catch (err) {
      toast(`初始化失败：${err.message}`);
    }
  }

  initTheme();
  boot();
})();
