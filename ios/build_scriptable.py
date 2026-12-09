from __future__ import annotations

import json
from pathlib import Path

IOS_DIR = Path(__file__).resolve().parent
ROOT_DIR = IOS_DIR.parent
WWW_DIR = ROOT_DIR / "android" / "assets" / "www"
OUT_FILE = IOS_DIR / "HeyTeaMonitor-Scriptable.js"


def build_inline_html() -> str:
    html = (WWW_DIR / "index.html").read_text(encoding="utf-8")
    css = (WWW_DIR / "styles.css").read_text(encoding="utf-8")
    js = (WWW_DIR / "app.js").read_text(encoding="utf-8")

    # Remove external manifest/icon links that aren't needed in inlined WebView HTML
    html = html.replace('<link rel="apple-touch-icon" href="apple-touch-icon.png" />\n', "")
    html = html.replace('<link rel="manifest" href="manifest.webmanifest" />\n', "")

    # Explicit light/dark CSS variables prevent unstyled iOS Dark Mode blackouts while supporting theme toggle
    ios_head_patch = (
        '<meta name="color-scheme" content="light dark" />\n'
        "  <script>\n"
        "    window.__IOS_SCRIPTABLE__ = true;\n"
        "    window.__bridgeOutbox = [];\n"
        "    window.addEventListener('error', function(e) {\n"
        "      var d = document.createElement('div');\n"
        "      d.style.cssText = 'position:fixed;left:8px;right:8px;top:60px;z-index:9999;background:#faf2e3;color:#82530d;border:1px solid #ead6b0;padding:8px 10px;border-radius:8px;font-size:12px;';\n"
        "      d.textContent = '页面脚本错误: ' + (e.message || e);\n"
        "      if (document.body) document.body.appendChild(d);\n"
        "    });\n"
        "  </script>"
    )

    safe_css = css.replace("</style>", "<\\/style>") + "\nhtml, body { background: var(--bg); color: var(--ink); min-height: 100vh; }\n"
    safe_js = js.replace("</script>", "<\\/script>")

    html = html.replace(
        '<link rel="stylesheet" href="styles.css" />',
        f"{ios_head_patch}\n  <style>\n{safe_css}\n  </style>",
    )
    html = html.replace(
        "<body>",
        '<body style="background:var(--bg);color:var(--ink);margin:0;min-height:100vh;">',
        1,
    )
    html = html.replace(
        '<script src="app.js"></script>',
        f"<script>\n{safe_js}\n  </script>",
    )
    return html


SCRIPTABLE_RUNTIME = r'''// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: mug-hot;

/*
 * HeyTeaMonitor for iPhone (Scriptable Standalone Edition)
 * --------------------------------------------------------
 * 导入 iOS 免费应用「Scriptable」即可独立运行，无需电脑。
 * 支持：特定门店状态关注（1s-3600s可调）、地区门店在售查询、门店实时菜单与本地提醒。
 */

const INLINE_HTML = __INLINE_HTML_JSON__;

const GO_BASE_URL = "https://go.heytea.com";

const APP_HEADERS = {
  Accept: "application/prs.heytea.v1+json",
  "Content-Type": "application/json",
  Client: "2",
  "X-client": "app",
  "X-version": "3.7.6",
  version: "3.7.6",
  "GTM-Zone": "Asia/Shanghai",
  "Accept-Language": "zh-CN",
  "User-Agent": "okhttp/4.12.0",
};

const WEAPP_HEADERS = {
  Accept: "application/prs.heytea.v1+json",
  "Content-Type": "application/json",
  client: "1",
  "gmt-zone": "+08:00",
  "x-client": "weapp",
  "x-version": "5.1.51",
  version: "5.1.51",
  "x-region-id": "10",
  region: "1",
  "User-Agent": "Mozilla/5.0",
};

const PROVINCE_PREFIX_MAP = {
  "11": "北京市", "12": "天津市", "13": "河北省", "14": "山西省", "15": "内蒙古自治区",
  "21": "辽宁省", "22": "吉林省", "23": "黑龙江省",
  "31": "上海市", "32": "江苏省", "33": "浙江省", "34": "安徽省", "35": "福建省", "36": "江西省", "37": "山东省",
  "41": "河南省", "42": "湖北省", "43": "湖南省", "44": "广东省", "45": "广西壮族自治区", "46": "海南省",
  "50": "重庆市", "51": "四川省", "52": "贵州省", "53": "云南省", "54": "西藏自治区",
  "61": "陕西省", "62": "甘肃省", "63": "青海省", "64": "宁夏回族自治区", "65": "新疆维吾尔自治区",
  "71": "台湾省", "81": "香港特别行政区", "82": "澳门特别行政区",
};
const PROVINCE_ORDER = Object.values(PROVINCE_PREFIX_MAP).concat(["其他地区"]);

function scheduleAfter(ms, fn) {
  const delayMs = Math.max(10, Math.round(Number(ms) || 10));
  if (typeof Timer !== "undefined") {
    const t = new Timer();
    t.timeInterval = delayMs;
    t.repeats = false;
    t.schedule(fn);
    return () => {
      try { t.invalidate(); } catch (_) {}
    };
  }
  const id = setTimeout(fn, delayMs);
  return () => clearTimeout(id);
}

function sleep(ms) {
  return new Promise((resolve) => scheduleAfter(ms, resolve));
}

function nowTime() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function nowFull() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${nowTime()}`;
}

function shortId(len = 8) {
  return Math.random().toString(16).slice(2, 2 + len).padEnd(len, "0");
}

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function provinceFromCityCode(cityCode) {
  const s = String(cityCode || "");
  if (s.startsWith("156") && s.length >= 5) {
    return PROVINCE_PREFIX_MAP[s.slice(3, 5)] || "其他地区";
  }
  return "其他地区";
}

function classifyProductKind(item) {
  const ptype = Number(item.type || 0);
  const label = String(item.label || "").trim();
  const cat = String(item.category_name || "").trim();
  const name = String(item.name || "").trim();
  if (ptype === 201) return "notice";
  if (ptype === 6 || label.includes("套餐") || name.includes("套餐")) return "combo";
  if (ptype === 1 || label === "加料") return "topping";
  if (["周边", "小卡", "活动", "礼盒", "联名"].some((k) => label.includes(k) || cat.includes(k))) {
    return "merch";
  }
  return "drink";
}

function normalizeKeywords(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((x) => String(x || "").trim()).filter(Boolean)));
  }
  const parts = String(raw).replace(/，/g, ",").replace(/；/g, ",").replace(/;/g, ",").split(",");
  const out = [];
  for (const p of parts) {
    for (const sub of p.trim().split(/\s+/)) {
      if (sub.trim()) out.push(sub.trim());
    }
  }
  return Array.from(new Set(out));
}

function matchMenuItems(items, opts) {
  const pidSet = new Set((opts.productIds || []).map((x) => Number(x)));
  const kws = (opts.keywords || []).map((k) => k.toLowerCase()).filter(Boolean);
  const exKws = (opts.excludeKeywords || []).map((k) => k.toLowerCase()).filter(Boolean);
  const matchAll = Boolean(opts.matchAll);
  const kindFilter = opts.kindFilter || "all";

  const matched = [];
  for (const item of items || []) {
    const pid = Number(item.id);
    const kind = item.kind || "drink";
    if (pidSet.has(pid)) {
      matched.push(item);
      continue;
    }
    if (kind === "notice") continue;
    if (kindFilter !== "all" && kind !== kindFilter) continue;

    const hay = `${item.name || ""} ${item.label || ""} ${item.category_name || ""}`.toLowerCase();
    if (exKws.length && exKws.some((ex) => hay.includes(ex))) continue;

    if (kws.length) {
      const hit = matchAll ? kws.every((k) => hay.includes(k)) : kws.some((k) => hay.includes(k));
      if (hit) matched.push(item);
    } else if (kindFilter !== "all" && pidSet.size === 0) {
      matched.push(item);
    }
  }
  matched.sort((a, b) => {
    if (Boolean(a.is_enable) !== Boolean(b.is_enable)) return a.is_enable ? -1 : 1;
    const cmp = String(a.name || "").localeCompare(String(b.name || ""));
    return cmp !== 0 ? cmp : Number(a.id) - Number(b.id);
  });
  return matched;
}

class RateLimitError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function createStorage() {
  if (typeof FileManager !== "undefined") {
    try {
      const fm = FileManager.local();
      const root = fm.joinPath(fm.documentsDirectory(), "HeyTeaMonitor");
      const cacheDir = fm.joinPath(root, "static_menu_cache");
      if (!fm.fileExists(root)) fm.createDirectory(root, true);
      if (!fm.fileExists(cacheDir)) fm.createDirectory(cacheDir, true);
      return {
        readJson(name, fallback) {
          const p = fm.joinPath(root, name);
          if (!fm.fileExists(p)) return fallback;
          try { return JSON.parse(fm.readString(p)); } catch (_) { return fallback; }
        },
        writeJson(name, obj) {
          try { fm.writeString(fm.joinPath(root, name), JSON.stringify(obj)); } catch (_) {}
        },
        readCache(key) {
          const p = fm.joinPath(cacheDir, key + ".json");
          if (!fm.fileExists(p)) return null;
          try { return JSON.parse(fm.readString(p)); } catch (_) { return null; }
        },
        writeCache(key, obj) {
          try { fm.writeString(fm.joinPath(cacheDir, key + ".json"), JSON.stringify(obj)); } catch (_) {}
        },
      };
    } catch (_) {}
  }
  const mem = new Map();
  return {
    readJson(name, fallback) { return mem.has(name) ? mem.get(name) : fallback; },
    writeJson(name, obj) { mem.set(name, obj); },
    readCache(key) { return mem.get("cache:" + key) || null; },
    writeCache(key, obj) { mem.set("cache:" + key, obj); },
  };
}

const IS_SCRIPTABLE_HOST = typeof Script !== "undefined" && typeof WebView !== "undefined";

function withTimeout(promise, ms) {
  let cancel = null;
  const timeoutPromise = new Promise((_, reject) => {
    cancel = scheduleAfter(ms, () => reject(new Error("请求超时")));
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (cancel) cancel();
  });
}

async function httpRequestJson(method, url, headers, bodyObj) {
  const t0 = Date.now();
  if (IS_SCRIPTABLE_HOST && typeof Request !== "undefined") {
    const req = new Request(url);
    req.method = method;
    req.headers = headers || {};
    if (bodyObj !== undefined && bodyObj !== null && method === "POST") {
      req.body = typeof bodyObj === "string" ? bodyObj : JSON.stringify(bodyObj);
    }
    const text = await withTimeout(req.loadString(), 15000);
    const latencyMs = Date.now() - t0;
    const status = (req.response && req.response.statusCode) || 200;
    if (status === 403 || status === 429) {
      throw new RateLimitError(status, `触发接口限流 (HTTP ${status})`);
    }
    if (status >= 400) throw new Error(`接口返回 HTTP ${status}`);
    return { json: JSON.parse(text), latencyMs };
  }
  const resp = await withTimeout(
    fetch(url, {
      method,
      headers: headers || {},
      body: bodyObj !== undefined && bodyObj !== null && method === "POST" ? JSON.stringify(bodyObj) : undefined,
    }),
    15000
  );
  const latencyMs = Date.now() - t0;
  if (resp.status === 403 || resp.status === 429) {
    throw new RateLimitError(resp.status, `触发接口限流 (HTTP ${resp.status})`);
  }
  if (!resp.ok) throw new Error(`接口返回 HTTP ${resp.status}`);
  return { json: await resp.json(), latencyMs };
}

function createEngine(onEvent) {
  const storage = createStorage();
  let areasCache = null;
  let areasCachedAt = 0;
  const shopsCache = new Map();
  const staticMenus = new Map();
  const staticInflight = new Map();

  const settings = storage.readJson("settings.json", { notify_enabled: true, theme: "light" });
  const persisted = storage.readJson("tasks.json", { tasks: [], events: [] });
  const tasks = new Map();
  for (const t of persisted.tasks || []) {
    const copy = Object.assign({}, t, { enabled: false, backoff_sec: 0, last_error: null });
    copy.shop_states = copy.shop_states || {};
    tasks.set(copy.id, copy);
  }
  let events = (persisted.events || []).slice(0, 150);

  const taskStopFns = new Map();
  let scanStopFlag = false;
  let scanRepeatCancel = null;

  function makeIdleScan() {
    return {
      scan_id: null,
      status: "idle",
      config: null,
      total: 0,
      scanned: 0,
      available_shops: 0,
      sold_out_shops: 0,
      error_count: 0,
      rate_limited: false,
      elapsed_sec: 0,
      next_run_at: null,
      message: "选择城市与关键词后开始扫描",
      results: [],
    };
  }
  let scanState = makeIdleScan();

  function emit(type, data) {
    if (onEvent) {
      try { onEvent(type, data); } catch (_) {}
    }
  }

  function persistTasks() {
    storage.writeJson("tasks.json", {
      tasks: Array.from(tasks.values()),
      events: events.slice(0, 150),
    });
  }

  async function postNotification(title, body) {
    if (!settings.notify_enabled) return;
    if (typeof Notification !== "undefined") {
      try {
        const n = new Notification();
        n.title = title;
        n.body = body;
        n.sound = "default";
        await n.schedule();
      } catch (_) {}
    }
  }

  async function getAreas(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && areasCache && now - areasCachedAt < 3600000) return areasCache;
    const url = `${GO_BASE_URL}/api/service-sale/vip/openapi/area/include-country?include_country=1`;
    const { json } = await httpRequestJson("GET", url, APP_HEADERS);
    if (json.code !== 0) throw new Error(`获取地区列表失败: ${json.message}`);
    const cn = (json.data || []).find((c) => String(c.code) === "156");
    if (!cn) throw new Error("未找到中国区城市列表");

    const provMap = new Map();
    let totalCities = 0;
    for (const c of cn.city || []) {
      const cityCode = String(c.city_code || "").trim();
      const cityName = String(c.name || "").trim();
      if (!cityCode || !cityName) continue;
      const prov = provinceFromCityCode(cityCode);
      const districts = (c.district || [])
        .filter((d) => d && d.name)
        .map((d) => ({ code: String(d.code || ""), name: String(d.name).trim() }));
      const obj = { city_code: cityCode, name: cityName, province: prov, districts };
      if (!provMap.has(prov)) provMap.set(prov, []);
      provMap.get(prov).push(obj);
      totalCities++;
    }
    const provinces = [];
    for (const p of PROVINCE_ORDER) {
      if (provMap.has(p)) provinces.push({ name: p, cities: provMap.get(p) });
    }
    areasCache = { total_cities: totalCities, provinces, fetched_at: Math.floor(now / 1000) };
    areasCachedAt = now;
    return areasCache;
  }

  async function getShops(cityCode, forceRefresh = false) {
    const now = Date.now();
    const cached = shopsCache.get(cityCode);
    if (!forceRefresh && cached && now - cached.ts < 60000) {
      return { city_code: cityCode, shops: cached.shops };
    }
    const url = `${GO_BASE_URL}/api/service-smc/grayapi/shop-list`;
    const { json } = await httpRequestJson("POST", url, APP_HEADERS, {
      country_code: "156",
      city_code: cityCode,
      district_code: "",
      user_location: "",
    });
    if (json.code !== 0) throw new Error(`获取门店失败: ${json.message}`);
    const shops = (json.data || [])
      .filter((s) => s && s.id != null)
      .map((s) => ({
        id: Number(s.id),
        name: String(s.name || `门店 ${s.id}`).trim(),
        province: String(s.province || provinceFromCityCode(cityCode)).trim(),
        city: String(s.city || "").trim(),
        city_code: String(s.city_code || cityCode),
        district: String(s.district || "").trim(),
        address: String(s.address || "").trim(),
        is_open: Boolean(s.is_open),
        can_buy: Boolean(s.can_buy),
        expect_time: s.expect_time != null ? Number(s.expect_time) : null,
        making_cups: s.making_cups_count != null ? Number(s.making_cups_count) : null,
      }));
    shopsCache.set(cityCode, { ts: now, shops });
    return { city_code: cityCode, shops };
  }

  async function getStaticMenu(url) {
    if (!url) return { url: "", categories: [], products: {} };
    if (staticMenus.has(url)) return staticMenus.get(url);
    if (staticInflight.has(url)) return staticInflight.get(url);

    const p = (async () => {
      const key = simpleHash(url);
      const disk = storage.readCache(key);
      if (disk && disk.url === url && disk.products) {
        staticMenus.set(url, disk);
        return disk;
      }
      const { json } = await httpRequestJson("GET", url, { "User-Agent": "okhttp/4.12.0" });
      const categories = [];
      const products = {};
      for (const cat of json.categories || []) {
        const catId = Number(cat.id || 0);
        const catName = String(cat.name || "").trim();
        const pids = [];
        for (const prod of cat.products || []) {
          if (prod.id == null) continue;
          const pid = Number(prod.id);
          pids.push(pid);
          if (!products[pid]) {
            const item = {
              id: pid,
              name: String(prod.name || `商品 ${pid}`).trim(),
              category_id: catId,
              category_name: catName,
              label: String(prod.label || "").trim(),
              type: Number(prod.type || 0),
              price: prod.price != null ? String(prod.price) : "",
            };
            item.kind = classifyProductKind(item);
            products[pid] = item;
          }
        }
        categories.push({ id: catId, name: catName, product_ids: pids });
      }
      const data = { url, categories, products };
      staticMenus.set(url, data);
      storage.writeCache(key, data);
      return data;
    })();

    staticInflight.set(url, p);
    try {
      return await p;
    } finally {
      staticInflight.delete(url);
    }
  }

  async function getShopMenu(shopId) {
    const sid = Number(shopId);
    const url = `${GO_BASE_URL}/api/service-menu/grayapi/dynamic/menu/shop?shopId=${sid}`;
    const { json, latencyMs } = await httpRequestJson("POST", url, APP_HEADERS, { shopId: sid });
    if (json.code !== 0) throw new Error(`获取门店 ${sid} 菜单失败: ${json.message}`);
    const data = json.data || {};
    const dynProds = (data.dynamic_menu && data.dynamic_menu.products) || {};
    const staticUrl = data.static_menu || "";
    const stData = await getStaticMenu(staticUrl);

    const mergedById = {};
    for (const [k, v] of Object.entries(dynProds)) {
      const pid = Number(k);
      if (!Number.isFinite(pid) || !v) continue;
      const base = stData.products[pid];
      const enabled = Boolean(v.is_enable);
      mergedById[pid] = base
        ? Object.assign({}, base, { is_enable: enabled, status: enabled ? "available" : "sold_out" })
        : {
            id: pid,
            name: `未命名商品 #${pid}`,
            category_id: 0,
            category_name: "其他",
            label: "",
            type: 0,
            price: "",
            kind: "drink",
            is_enable: enabled,
            status: enabled ? "available" : "sold_out",
          };
    }

    const categoriesOut = [];
    const placed = new Set();
    for (const cat of stData.categories || []) {
      const items = [];
      for (const pid of cat.product_ids || []) {
        const it = mergedById[pid];
        if (it && it.kind !== "notice") {
          items.push(it);
          placed.add(pid);
        }
      }
      if (items.length) categoriesOut.push({ id: cat.id, name: cat.name, items });
    }

    const extra = [];
    const flatItems = [];
    for (const [pidStr, it] of Object.entries(mergedById)) {
      if (it.kind === "notice") continue;
      flatItems.push(it);
      if (!placed.has(Number(pidStr))) extra.push(it);
    }
    if (extra.length) categoriesOut.push({ id: 0, name: "其他", items: extra });

    return {
      shop_id: sid,
      timestamp: data.timestamp || 0,
      version: (data.dynamic_menu && data.dynamic_menu.version) || 0,
      latency_ms: latencyMs,
      categories: categoriesOut,
      items: flatItems,
      total_items: flatItems.length,
    };
  }

  async function getProductDetail(shopId, productId) {
    const sid = Number(shopId);
    const pid = Number(productId);
    const url = `${GO_BASE_URL}/api/service-product-bff/grayapi/bff/mini/dynamic/product-info`;
    const { json, latencyMs } = await httpRequestJson("POST", url, WEAPP_HEADERS, {
      shopId: sid,
      productId: pid,
      productDetailActivity: {
        freightAmount: 0,
        shopBusinessIs: 0,
        shopId: String(sid),
        takeawayIs: 0,
        spellOrderIs: 0,
        isStudentMember: false,
        level: 0,
        productId: String(pid),
        scene: "1027",
      },
    });
    if (json.code !== 0) throw new Error(`获取商品详情失败: ${json.message}`);
    const p0 = (((json.data || {}).productInfo || {}).products || [])[0] || {};
    const skus = [];
    for (const [skuId, sv] of Object.entries(p0.skus || {})) {
      if (!sv) continue;
      const item = { sku_id: skuId, is_enable: sv.is_enable === 1 || sv.is_enable === true };
      if (sv.limit != null) item.limit = sv.limit;
      skus.push(item);
    }
    return { shop_id: sid, product_id: pid, latency_ms: latencyMs, skus };
  }

  function recordEvent(task, shop, kind, summary) {
    const ev = {
      id: shortId(10),
      time: nowFull(),
      short_time: nowTime(),
      task_id: task.id,
      task_name: task.name,
      shop_id: shop.id,
      shop_name: shop.name,
      kind,
      summary,
    };
    events.unshift(ev);
    if (events.length > 150) events.length = 150;
    emit("watch_event", ev);
    if (kind === "restocked") {
      postNotification(`喜茶有货：${shop.name}`, summary);
    }
  }

  async function pollTaskOnce(task) {
    const shops = task.shops || [];
    if (!shops.length) return;
    let rateLimited = false;
    let lastErr = null;
    let eventsAdded = false;

    await Promise.all(
      shops.map(async (shop) => {
        const sidKey = String(shop.id);
        const prev = task.shop_states[sidKey];
        try {
          const full = await getShopMenu(shop.id);
          const matched = matchMenuItems(full.items, {
            productIds: task.product_ids,
            keywords: task.keywords,
            excludeKeywords: task.exclude_keywords,
            matchAll: task.match_all,
            kindFilter: "all",
          });
          const avail = matched.filter((m) => m.is_enable);
          const sold = matched.filter((m) => !m.is_enable);
          const newStatus = avail.length ? "available" : sold.length ? "sold_out" : "unlisted";
          const newAvailIds = avail.map((m) => m.id);
          const prevStatus = prev ? prev.status : null;
          const prevAvailSet = new Set((prev && prev.available_ids) || []);

          task.shop_states[sidKey] = {
            shop_id: shop.id,
            shop_name: shop.name,
            status: newStatus,
            available_count: avail.length,
            sold_out_count: sold.length,
            available_ids: newAvailIds,
            matched_items: matched.map((m) => ({
              id: m.id,
              name: m.name,
              price: m.price || "",
              label: m.label || "",
              is_enable: Boolean(m.is_enable),
            })),
            latency_ms: full.latency_ms,
            updated_at: nowTime(),
            error: null,
          };

          if (prev && prevStatus && prevStatus !== "error") {
            const newly = avail.filter((m) => !prevAvailSet.has(m.id));
            if (newly.length) {
              const origin = prevStatus === "unlisted" ? "未上架" : "已售罄";
              const names = newly.slice(0, 4).map((m) => m.name).join("、");
              recordEvent(task, shop, "restocked", `重新上架/补货：${names}（原状态：${origin}）`);
              eventsAdded = true;
            } else if (prevStatus === "available" && (newStatus === "sold_out" || newStatus === "unlisted")) {
              recordEvent(task, shop, "sold_out", `目标商品变为${newStatus === "sold_out" ? "已售罄" : "已下架"}`);
              eventsAdded = true;
            } else if (prevStatus === "unlisted" && newStatus === "sold_out") {
              const names = sold.slice(0, 4).map((m) => m.name).join("、");
              recordEvent(task, shop, "listed_sold_out", `商品已上架但暂为售罄：${names}`);
              eventsAdded = true;
            }
          }
        } catch (err) {
          if (err instanceof RateLimitError) rateLimited = true;
          lastErr = err.message || String(err);
          task.shop_states[sidKey] = Object.assign({}, prev || {}, {
            shop_id: shop.id,
            shop_name: shop.name,
            status: (prev && prev.status) || "error",
            error: lastErr,
            updated_at: nowTime(),
          });
        }
      })
    );

    task.check_count = Number(task.check_count || 0) + 1;
    task.last_check_at = nowTime();
    if (rateLimited) {
      const base = Math.max(10, Number(task.interval_sec || 30) * 2);
      task.backoff_sec = Math.min(300, task.backoff_sec > 0 ? task.backoff_sec * 2 : base);
      task.error_count = Number(task.error_count || 0) + 1;
      task.last_error = lastErr;
      recordEvent(task, shops[0], "error", `${lastErr}，已降速至 ${Math.round(task.backoff_sec)} 秒/次`);
      eventsAdded = true;
    } else if (lastErr) {
      task.error_count = Number(task.error_count || 0) + 1;
      task.last_error = lastErr;
    } else {
      task.backoff_sec = 0;
      task.last_error = null;
    }

    if (eventsAdded || task.check_count % 10 === 1) persistTasks();
    emit("task_update", task);
  }

  function stopTaskRunner(tid) {
    const cancel = taskStopFns.get(tid);
    if (cancel) {
      taskStopFns.delete(tid);
      cancel();
    }
  }

  function startTaskRunner(tid) {
    stopTaskRunner(tid);
    let stopped = false;
    let cancelSleep = null;
    taskStopFns.set(tid, () => {
      stopped = true;
      if (cancelSleep) cancelSleep();
    });

    (async () => {
      while (!stopped) {
        const task = tasks.get(tid);
        if (!task || !task.enabled) break;
        await pollTaskOnce(task);
        if (stopped) break;
        const t2 = tasks.get(tid);
        if (!t2 || !t2.enabled) break;
        const waitSec = Math.max(1, Number(t2.backoff_sec || 0) || Number(t2.interval_sec || 30));
        await new Promise((resolve) => {
          cancelSleep = scheduleAfter(waitSec * 1000, () => {
            cancelSleep = null;
            resolve();
          });
        });
      }
    })();
  }

  function progressOnly() {
    const out = Object.assign({}, scanState);
    delete out.results;
    return out;
  }

  async function stopScan() {
    scanStopFlag = true;
    if (scanRepeatCancel) {
      scanRepeatCancel();
      scanRepeatCancel = null;
    }
    if (scanState.status === "running" || scanState.next_run_at) {
      scanState.status = "stopped";
      scanState.next_run_at = null;
      scanState.message = `已手动停止（已扫 ${scanState.scanned}/${scanState.total} 家）`;
      emit("scan_done", progressOnly());
    }
    return scanState;
  }

  async function startScan(req) {
    const cityCode = String(req.city_code || "").trim();
    if (!cityCode) throw new Error("请选择目标城市");
    const keywords = normalizeKeywords(req.keywords);
    const excludeKeywords = normalizeKeywords(req.exclude_keywords);
    const productIds = (req.product_ids || []).map((x) => Number(x));
    const kindFilter = String(req.kind_filter || "all");
    if (!keywords.length && !productIds.length && kindFilter === "all") {
      throw new Error("请输入关键词或选择“套餐/周边”分类");
    }

    await stopScan();
    scanStopFlag = false;

    const concurrency = Math.max(1, Math.min(8, Number(req.concurrency || 4)));
    let autoRepeat = Math.max(0, Number(req.auto_repeat_sec || 0));
    if (autoRepeat > 0 && autoRepeat < 60) autoRepeat = 60;
    const districts = new Set((req.districts || []).map((d) => String(d).trim()).filter(Boolean));
    const onlyOpen = req.only_open !== false;
    const matchAll = Boolean(req.match_all);
    const cityName = String(req.city_name || cityCode);

    const cfg = {
      province: String(req.province || ""),
      city_code: cityCode,
      city_name: cityName,
      only_open: onlyOpen,
      keywords,
      exclude_keywords: excludeKeywords,
      product_ids: productIds,
      match_all: matchAll,
      kind_filter: kindFilter,
      concurrency,
      auto_repeat_sec: autoRepeat,
    };

    scanState = Object.assign(makeIdleScan(), {
      scan_id: shortId(8),
      status: "running",
      config: cfg,
      message: "正在拉取城市最新门店列表...",
    });
    emit("scan_progress", progressOnly());

    const runSingle = async () => {
      const t0 = Date.now();
      let allShops = [];
      try {
        allShops = (await getShops(cityCode, true)).shops || [];
      } catch (err) {
        scanState.status = "error";
        scanState.message = `获取门店失败: ${err.message}`;
        emit("scan_done", progressOnly());
        return;
      }

      const targets = allShops.filter((s) => {
        if (districts.size && !districts.has(s.district)) return false;
        if (onlyOpen && !s.is_open) return false;
        return true;
      });

      scanState.total = targets.length;
      scanState.message = `共 ${targets.length} 家目标门店（全市 ${allShops.length} 家），扫描中...`;
      emit("scan_progress", progressOnly());

      if (!targets.length) {
        scanState.status = "completed";
        scanState.message = "所选范围内暂无营业门店";
        emit("scan_done", progressOnly());
        return;
      }

      let cursor = 0;
      let consecutiveRl = 0;
      let abortRl = false;

      const worker = async () => {
        while (!scanStopFlag && !abortRl) {
          const idx = cursor++;
          if (idx >= targets.length) break;
          const shop = targets[idx];
          await sleep(30 + Math.floor(Math.random() * 60));
          if (scanStopFlag || abortRl) break;

          let full = null;
          try {
            full = await getShopMenu(shop.id);
            consecutiveRl = 0;
          } catch (err) {
            if (err instanceof RateLimitError) {
              consecutiveRl++;
              scanState.rate_limited = true;
              await sleep(2500);
              try {
                full = await getShopMenu(shop.id);
                consecutiveRl = 0;
              } catch (_) {
                if (consecutiveRl >= 4) abortRl = true;
              }
            }
          }
          if (scanStopFlag) break;
          const elapsed = Math.round((Date.now() - t0) / 100) / 10;
          scanState.scanned++;
          scanState.elapsed_sec = elapsed;

          if (!full) {
            scanState.error_count++;
            emit("scan_progress", progressOnly());
            continue;
          }

          const matched = matchMenuItems(full.items, {
            productIds,
            keywords,
            excludeKeywords,
            matchAll,
            kindFilter,
          });
          if (matched.length) {
            const availCnt = matched.filter((m) => m.is_enable).length;
            const soldCnt = matched.length - availCnt;
            const hasAvail = availCnt > 0;
            if (hasAvail) scanState.available_shops++;
            else scanState.sold_out_shops++;

            const row = {
              shop_id: shop.id,
              shop_name: shop.name,
              city: shop.city || cityName,
              city_code: shop.city_code || cityCode,
              district: shop.district || "",
              address: shop.address || "",
              is_open: shop.is_open,
              expect_time: shop.expect_time,
              status: hasAvail ? "available" : "sold_out",
              available_count: availCnt,
              sold_out_count: soldCnt,
              matched_items: matched.map((m) => ({
                id: m.id,
                name: m.name,
                price: m.price || "",
                label: m.label || "",
                is_enable: Boolean(m.is_enable),
              })),
            };
            scanState.results.push(row);
            emit("scan_result", { row, progress: progressOnly() });
          } else if (scanState.scanned % 3 === 0 || scanState.scanned === scanState.total) {
            emit("scan_progress", progressOnly());
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));
      if (scanStopFlag) return;

      scanState.results.sort((a, b) => {
        if (a.status !== b.status) return a.status === "available" ? -1 : 1;
        const dc = String(a.district || "").localeCompare(String(b.district || ""));
        if (dc !== 0) return dc;
        return (a.expect_time ?? 999) - (b.expect_time ?? 999);
      });
      scanState.elapsed_sec = Math.round((Date.now() - t0) / 100) / 10;
      if (abortRl) {
        scanState.status = "error";
        scanState.message = "触发多次限流已自动中止（请稍后降低并发重试）";
      } else {
        scanState.status = "completed";
        scanState.message = `扫描完成，用时 ${scanState.elapsed_sec}s：${scanState.available_shops} 家有货，${scanState.sold_out_shops} 家售罄`;
      }
      emit("scan_done", progressOnly());
    };

    (async () => {
      while (!scanStopFlag) {
        await runSingle();
        if (scanStopFlag || autoRepeat <= 0 || scanState.status !== "completed") break;
        const nextD = new Date(Date.now() + autoRepeat * 1000);
        const p = (n) => String(n).padStart(2, "0");
        scanState.next_run_at = `${p(nextD.getHours())}:${p(nextD.getMinutes())}:${p(nextD.getSeconds())}`;
        scanState.message = `本轮完成，将于 ${scanState.next_run_at} 自动复扫`;
        emit("scan_done", progressOnly());
        await new Promise((resolve) => {
          scanRepeatCancel = scheduleAfter(autoRepeat * 1000, () => {
            scanRepeatCancel = null;
            resolve();
          });
        });
        if (scanStopFlag) break;
        scanState = Object.assign(makeIdleScan(), {
          scan_id: shortId(8),
          status: "running",
          config: cfg,
          message: "开始新一轮全城复扫...",
        });
        emit("scan_reset", progressOnly());
      }
    })();

    return scanState;
  }

  async function dispatch(action, params = {}) {
    switch (action) {
      case "getAreas":
        return getAreas(Boolean(params.refresh));
      case "getShops":
        return getShops(String(params.city_code || ""), Boolean(params.refresh));
      case "getShopMenu":
        return getShopMenu(params.shop_id);
      case "getProductDetail":
        return getProductDetail(params.shop_id, params.product_id);
      case "getTasks":
        return {
          tasks: Array.from(tasks.values()).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
          events: events.slice(0, 100),
        };
      case "createTask": {
        const shops = params.shops || [];
        if (!shops.length) throw new Error("请至少选择一家门店");
        const pids = (params.product_ids || []).map((x) => Number(x));
        const kws = normalizeKeywords(params.keywords);
        const exKws = normalizeKeywords(params.exclude_keywords);
        if (!pids.length && !kws.length) throw new Error("请至少选择一个商品或输入关键词");
        const pNames = params.product_names || {};
        let name = String(params.name || "").trim();
        if (!name) {
          const shopPart = shops.length === 1 ? shops[0].name : `${shops[0].name} 等${shops.length}家`;
          const targets = Object.values(pNames).slice(0, 2).concat(kws.slice(0, 2));
          name = `${shopPart} · ${targets.length ? targets.join(" / ") : "商品#" + pids[0]}`;
        }
        const task = {
          id: shortId(8),
          name,
          enabled: params.enabled !== false,
          interval_sec: Math.max(1, Math.min(3600, Number(params.interval_sec || 30))),
          shops,
          product_ids: pids,
          product_names: pNames,
          keywords: kws,
          exclude_keywords: exKws,
          match_all: Boolean(params.match_all),
          backoff_sec: 0,
          check_count: 0,
          error_count: 0,
          last_check_at: null,
          last_error: null,
          shop_states: {},
          created_at: nowFull(),
        };
        tasks.set(task.id, task);
        persistTasks();
        if (task.enabled) startTaskRunner(task.id);
        emit("task_update", task);
        return { task };
      }
      case "patchTask": {
        const task = tasks.get(params.id);
        if (!task) throw new Error("任务不存在");
        let restart = false;
        if (params.name != null && String(params.name).trim()) task.name = String(params.name).trim();
        if (params.interval_sec != null) {
          task.interval_sec = Math.max(1, Math.min(3600, Number(params.interval_sec)));
          if (task.enabled) restart = true;
        }
        if (params.enabled != null) {
          task.enabled = Boolean(params.enabled);
          if (task.enabled) {
            task.backoff_sec = 0;
            task.last_error = null;
            restart = true;
          } else {
            stopTaskRunner(task.id);
            restart = false;
          }
        }
        if (restart) startTaskRunner(task.id);
        persistTasks();
        emit("task_update", task);
        return { task };
      }
      case "checkTaskNow": {
        const task = tasks.get(params.id);
        if (!task) throw new Error("任务不存在");
        await pollTaskOnce(task);
        return { task };
      }
      case "deleteTask":
        stopTaskRunner(params.id);
        tasks.delete(params.id);
        persistTasks();
        emit("task_deleted", { id: params.id });
        return { ok: true };
      case "clearEvents":
        events = [];
        persistTasks();
        emit("events_cleared", {});
        return { ok: true };
      case "getScanStatus":
        return scanState;
      case "startScan":
        return startScan(params);
      case "stopScan":
        return stopScan();
      case "getSettings":
        return {
          notify_enabled: Boolean(settings.notify_enabled),
          theme: settings.theme === "dark" ? "dark" : "light",
        };
      case "setNotifyEnabled":
        settings.notify_enabled = Boolean(params.enabled);
        storage.writeJson("settings.json", settings);
        return { notify_enabled: settings.notify_enabled };
      case "setTheme":
        settings.theme = params.theme === "dark" ? "dark" : "light";
        storage.writeJson("settings.json", settings);
        return { theme: settings.theme };
      case "copyText":
        if (typeof Pasteboard !== "undefined") Pasteboard.copyString(String(params.text || ""));
        return { ok: true };
      default:
        throw new Error(`未知操作: ${action}`);
    }
  }

  function shutdown() {
    for (const tid of Array.from(taskStopFns.keys())) stopTaskRunner(tid);
    stopScan();
    persistTasks();
  }

  return { dispatch, shutdown };
}

function safeJsonForEval(obj) {
  return JSON.stringify(obj == null ? {} : obj)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function runScriptableApp() {
  const wv = new WebView();
  let alive = true;
  let evalChain = Promise.resolve();

  function safeEval(js) {
    if (!alive) return Promise.resolve(null);
    evalChain = evalChain
      .then(() => (alive ? wv.evaluateJavaScript(js, false) : null))
      .catch(() => null);
    return evalChain;
  }

  const engine = createEngine((type, data) => {
    if (!alive) return;
    const js = `if(window.__onNativeEvent){window.__onNativeEvent(${JSON.stringify(type)},${safeJsonForEval(data)});}"ok";`;
    safeEval(js);
  });

  let draining = false;
  let drainAgain = false;
  async function drainOutbox() {
    if (!alive) return;
    if (draining) {
      drainAgain = true;
      return;
    }
    draining = true;
    try {
      do {
        drainAgain = false;
        const raw = await safeEval(
          "(function(){var q=window.__bridgeOutbox||[];if(!q.length)return '';window.__bridgeOutbox=[];return JSON.stringify(q);})()"
        );
        if (!raw) break;
        let batch = [];
        try { batch = JSON.parse(raw); } catch (_) { batch = []; }
        if (!batch.length) break;
        for (const item of batch) {
          engine
            .dispatch(item.action, item.params || {})
            .then((res) => {
              if (!alive) return;
              return safeEval(
                `if(window.__onNativeResponse){window.__onNativeResponse(${item.id},true,${safeJsonForEval(res)});}"ok";`
              );
            })
            .catch((err) => {
              if (!alive) return;
              const payload = { error: (err && err.message) || String(err) };
              return safeEval(
                `if(window.__onNativeResponse){window.__onNativeResponse(${item.id},false,${safeJsonForEval(payload)});}"ok";`
              );
            });
        }
      } while (alive && drainAgain);
    } finally {
      draining = false;
    }
  }

  let pumpCancel = null;
  function schedulePump(delayMs) {
    if (!alive) return;
    pumpCancel = scheduleAfter(delayMs, async () => {
      if (!alive) return;
      await drainOutbox();
      if (alive) schedulePump(150);
    });
  }

  try {
    // Load clean HTML with zero navigation interception so WKWebView never cancels rendering
    await wv.loadHTML(INLINE_HTML);
    // Present standard sheet (avoids iOS 17/18 fullscreen modal black-screen bug) then start bridge pump
    const presentation = wv.present(false);
    schedulePump(150);
    await presentation;
  } catch (err) {
    if (typeof Alert !== "undefined") {
      const a = new Alert();
      a.title = "页面启动失败";
      a.message = String((err && err.message) || err);
      a.addAction("确定");
      await a.present();
    }
    throw err;
  } finally {
    alive = false;
    if (pumpCancel) pumpCancel();
    engine.shutdown();
    if (typeof Script !== "undefined" && typeof Script.complete === "function") {
      Script.complete();
    }
  }
}

if (IS_SCRIPTABLE_HOST) {
  await runScriptableApp();
} else if (typeof module !== "undefined" && module.exports) {
  module.exports = { createEngine, INLINE_HTML, runScriptableApp };
}
'''


def main() -> None:
    html = build_inline_html()
    out = SCRIPTABLE_RUNTIME.replace("__INLINE_HTML_JSON__", json.dumps(html, ensure_ascii=False))
    OUT_FILE.write_text(out, encoding="utf-8", newline="\n")
    print(f"Generated {OUT_FILE} ({OUT_FILE.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
