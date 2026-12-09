package com.heytea.monitor;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

public class MonitorEngine {

    public interface EventListener {
        void onEvent(String type, JSONObject payload);
    }

    private static volatile MonitorEngine instance;

    public static MonitorEngine getInstance(Context ctx) {
        if (instance == null) {
            synchronized (MonitorEngine.class) {
                if (instance == null) {
                    instance = new MonitorEngine(ctx.getApplicationContext());
                }
            }
        }
        return instance;
    }

    private final Context appContext;
    private final HeyteaApiClient apiClient;
    private final File storeFile;
    private final SharedPreferences prefs;

    private final CopyOnWriteArrayList<EventListener> listeners = new CopyOnWriteArrayList<>();
    private final ConcurrentHashMap<String, JSONObject> tasks = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Thread> taskThreads = new ConcurrentHashMap<>();
    private final Object eventsLock = new Object();
    private final List<JSONObject> events = new ArrayList<>();

    private final Object scanLock = new Object();
    private volatile JSONObject scanState;
    private volatile Thread scanThread;
    private final AtomicBoolean scanCancelled = new AtomicBoolean(false);

    private volatile boolean notifyEnabled;
    private volatile String theme;
    private final ExecutorService pollWorkers = Executors.newCachedThreadPool();

    private MonitorEngine(Context appContext) {
        this.appContext = appContext;
        this.apiClient = new HeyteaApiClient(appContext.getCacheDir());
        this.storeFile = new File(appContext.getFilesDir(), "tasks.json");
        this.prefs = appContext.getSharedPreferences("heytea_prefs", Context.MODE_PRIVATE);
        this.notifyEnabled = prefs.getBoolean("notify_enabled", true);
        this.theme = prefs.getString("theme", "light");
        this.scanState = createIdleScanState();
        loadPersisted();
    }

    public HeyteaApiClient getApiClient() {
        return apiClient;
    }

    public void addListener(EventListener l) {
        listeners.addIfAbsent(l);
    }

    public void removeListener(EventListener l) {
        listeners.remove(l);
    }

    private void emit(String type, JSONObject data) {
        for (EventListener l : listeners) {
            try {
                l.onEvent(type, data);
            } catch (Exception ignored) {
            }
        }
    }

    public boolean isNotifyEnabled() {
        return notifyEnabled;
    }

    public void setNotifyEnabled(boolean enabled) {
        this.notifyEnabled = enabled;
        prefs.edit().putBoolean("notify_enabled", enabled).apply();
    }

    public String getTheme() {
        return "dark".equals(theme) ? "dark" : "light";
    }

    public void setTheme(String value) {
        String clean = "dark".equals(value) ? "dark" : "light";
        this.theme = clean;
        prefs.edit().putString("theme", clean).apply();
    }

    public int getActiveWorkCount() {
        int count = 0;
        for (JSONObject t : tasks.values()) {
            if (t.optBoolean("enabled", false)) count++;
        }
        JSONObject st = scanState;
        if (st != null && ("running".equals(st.optString("status")) || !st.isNull("next_run_at"))) {
            count++;
        }
        return count;
    }

    public void syncForegroundService() {
        int active = getActiveWorkCount();
        if (active > 0) {
            MonitorService.ensureRunning(appContext);
        } else {
            MonitorService.stopIfIdle(appContext);
        }
    }

    private static String nowTime() {
        return new SimpleDateFormat("HH:mm:ss", Locale.CHINA).format(new Date());
    }

    private static String nowFull() {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.CHINA).format(new Date());
    }

    private static List<String> normalizeKeywords(Object raw) {
        Set<String> set = new LinkedHashSet<>();
        if (raw instanceof JSONArray) {
            JSONArray arr = (JSONArray) raw;
            for (int i = 0; i < arr.length(); i++) {
                String s = arr.optString(i, "").trim();
                if (!s.isEmpty()) set.add(s);
            }
        } else if (raw != null) {
            String s = String.valueOf(raw).replace("，", ",").replace("；", ",").replace(";", ",");
            for (String part : s.split(",")) {
                for (String sub : part.trim().split("\\s+")) {
                    if (!sub.trim().isEmpty()) set.add(sub.trim());
                }
            }
        }
        return new ArrayList<>(set);
    }

    private static JSONArray toJsonArray(List<String> list) {
        JSONArray a = new JSONArray();
        for (String s : list) a.put(s);
        return a;
    }

    private static List<JSONObject> matchMenuItems(
            JSONArray items,
            Set<Integer> productIds,
            List<String> keywords,
            List<String> excludeKeywords,
            boolean matchAll,
            String kindFilter
    ) {
        List<String> kws = new ArrayList<>();
        for (String k : keywords) {
            if (!k.trim().isEmpty()) kws.add(k.trim().toLowerCase(Locale.ROOT));
        }
        List<String> exs = new ArrayList<>();
        for (String k : excludeKeywords) {
            if (!k.trim().isEmpty()) exs.add(k.trim().toLowerCase(Locale.ROOT));
        }

        List<JSONObject> matched = new ArrayList<>();
        if (items == null) return matched;

        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            int pid = item.optInt("id", -1);
            String kind = item.optString("kind", "drink");

            if (productIds.contains(pid)) {
                matched.add(item);
                continue;
            }
            if ("notice".equals(kind)) continue;
            if (!"all".equals(kindFilter) && !kindFilter.equals(kind)) continue;

            String hay = (item.optString("name", "") + " " +
                    item.optString("label", "") + " " +
                    item.optString("category_name", "")).toLowerCase(Locale.ROOT);

            boolean excluded = false;
            for (String ex : exs) {
                if (hay.contains(ex)) {
                    excluded = true;
                    break;
                }
            }
            if (excluded) continue;

            if (!kws.isEmpty()) {
                boolean hit;
                if (matchAll) {
                    hit = true;
                    for (String kw : kws) {
                        if (!hay.contains(kw)) {
                            hit = false;
                            break;
                        }
                    }
                } else {
                    hit = false;
                    for (String kw : kws) {
                        if (hay.contains(kw)) {
                            hit = true;
                            break;
                        }
                    }
                }
                if (hit) matched.add(item);
            } else if (!"all".equals(kindFilter) && productIds.isEmpty()) {
                matched.add(item);
            }
        }

        matched.sort(Comparator
                .comparingInt((JSONObject o) -> o.optBoolean("is_enable", false) ? 0 : 1)
                .thenComparing(o -> o.optString("name", ""))
                .thenComparingInt(o -> o.optInt("id", 0)));
        return matched;
    }

    private void loadPersisted() {
        if (!storeFile.exists()) return;
        try (FileInputStream fis = new FileInputStream(storeFile); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = fis.read(buf)) != -1) bos.write(buf, 0, n);
            JSONObject root = new JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
            JSONArray savedTasks = root.optJSONArray("tasks");
            if (savedTasks != null) {
                for (int i = 0; i < savedTasks.length(); i++) {
                    JSONObject t = savedTasks.optJSONObject(i);
                    if (t == null) continue;
                    String tid = t.optString("id", UUID.randomUUID().toString().substring(0, 8));
                    t.put("id", tid);
                    t.put("enabled", false); // Cold start paused for safety
                    t.put("backoff_sec", 0);
                    t.put("last_error", JSONObject.NULL);
                    if (!t.has("shop_states")) t.put("shop_states", new JSONObject());
                    tasks.put(tid, t);
                }
            }
            JSONArray savedEvents = root.optJSONArray("events");
            if (savedEvents != null) {
                synchronized (eventsLock) {
                    for (int i = 0; i < Math.min(150, savedEvents.length()); i++) {
                        JSONObject ev = savedEvents.optJSONObject(i);
                        if (ev != null) events.add(ev);
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    private synchronized void persist() {
        try {
            JSONObject root = new JSONObject();
            JSONArray tArr = new JSONArray();
            for (JSONObject t : tasks.values()) {
                synchronized (t) {
                    tArr.put(new JSONObject(t.toString()));
                }
            }
            JSONArray eArr = new JSONArray();
            synchronized (eventsLock) {
                for (int i = 0; i < Math.min(150, events.size()); i++) {
                    eArr.put(events.get(i));
                }
            }
            root.put("tasks", tArr);
            root.put("events", eArr);
            try (FileOutputStream fos = new FileOutputStream(storeFile)) {
                fos.write(root.toString().getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {
        }
    }

    /* ==================== Tasks API ==================== */

    public JSONObject getTasksAndEvents() throws JSONException {
        List<JSONObject> tList = new ArrayList<>();
        for (JSONObject t : tasks.values()) {
            synchronized (t) {
                tList.add(new JSONObject(t.toString()));
            }
        }
        tList.sort((a, b) -> b.optString("created_at", "").compareTo(a.optString("created_at", "")));

        JSONArray tArr = new JSONArray();
        for (JSONObject t : tList) tArr.put(t);

        JSONArray eArr = new JSONArray();
        synchronized (eventsLock) {
            for (int i = 0; i < Math.min(100, events.size()); i++) {
                eArr.put(events.get(i));
            }
        }

        JSONObject out = new JSONObject();
        out.put("tasks", tArr);
        out.put("events", eArr);
        return out;
    }

    public JSONObject createTask(JSONObject req) throws JSONException {
        JSONArray shops = req.optJSONArray("shops");
        if (shops == null || shops.length() == 0) {
            throw new IllegalArgumentException("请至少选择一家门店");
        }
        JSONArray rawPids = req.optJSONArray("product_ids");
        JSONArray pids = new JSONArray();
        if (rawPids != null) {
            for (int i = 0; i < rawPids.length(); i++) pids.put(rawPids.optInt(i));
        }
        List<String> kws = normalizeKeywords(req.opt("keywords"));
        List<String> exKws = normalizeKeywords(req.opt("exclude_keywords"));
        if (pids.length() == 0 && kws.isEmpty()) {
            throw new IllegalArgumentException("请至少选择一个商品或输入关键词");
        }

        double interval = Math.max(1.0, Math.min(3600.0, req.optDouble("interval_sec", 30.0)));
        JSONObject pNames = req.optJSONObject("product_names");
        if (pNames == null) pNames = new JSONObject();

        String name = req.optString("name", "").trim();
        if (name.isEmpty()) {
            String firstShop = shops.getJSONObject(0).optString("name", "门店");
            String shopPart = shops.length() == 1 ? firstShop : firstShop + " 等" + shops.length() + "家";
            List<String> targets = new ArrayList<>();
            Iterator<String> it = pNames.keys();
            while (it.hasNext() && targets.size() < 2) {
                targets.add(pNames.optString(it.next()));
            }
            for (int i = 0; i < kws.size() && targets.size() < 2; i++) {
                targets.add(kws.get(i));
            }
            String targetPart = targets.isEmpty() ? ("商品#" + pids.optInt(0)) : String.join(" / ", targets);
            name = shopPart + " · " + targetPart;
        }

        String tid = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        JSONObject task = new JSONObject();
        task.put("id", tid);
        task.put("name", name);
        task.put("enabled", req.optBoolean("enabled", true));
        task.put("interval_sec", interval);
        task.put("shops", shops);
        task.put("product_ids", pids);
        task.put("product_names", pNames);
        task.put("keywords", toJsonArray(kws));
        task.put("exclude_keywords", toJsonArray(exKws));
        task.put("match_all", req.optBoolean("match_all", false));
        task.put("backoff_sec", 0);
        task.put("check_count", 0);
        task.put("error_count", 0);
        task.put("last_check_at", JSONObject.NULL);
        task.put("last_error", JSONObject.NULL);
        task.put("shop_states", new JSONObject());
        task.put("created_at", nowFull());

        tasks.put(tid, task);
        persist();
        if (task.optBoolean("enabled", true)) {
            startTaskRunner(tid);
        }
        syncForegroundService();

        JSONObject copy = new JSONObject(task.toString());
        emit("task_update", copy);
        JSONObject wrap = new JSONObject();
        wrap.put("task", copy);
        return wrap;
    }

    public JSONObject patchTask(JSONObject req) throws JSONException {
        String tid = req.optString("id", "");
        JSONObject task = tasks.get(tid);
        if (task == null) throw new IllegalArgumentException("任务不存在");

        boolean shouldStart = false;
        boolean shouldStop = false;
        boolean wake = false;

        synchronized (task) {
            if (req.has("name") && !req.isNull("name")) {
                String nm = req.optString("name", "").trim();
                if (!nm.isEmpty()) task.put("name", nm);
            }
            if (req.has("interval_sec") && !req.isNull("interval_sec")) {
                double sec = Math.max(1.0, Math.min(3600.0, req.optDouble("interval_sec", 30.0)));
                task.put("interval_sec", sec);
                wake = true;
            }
            if (req.has("enabled") && !req.isNull("enabled")) {
                boolean en = req.optBoolean("enabled");
                task.put("enabled", en);
                if (en) {
                    task.put("backoff_sec", 0);
                    task.put("last_error", JSONObject.NULL);
                    shouldStart = true;
                } else {
                    shouldStop = true;
                }
            }
        }

        if (shouldStop) {
            stopTaskRunner(tid);
        } else if (shouldStart) {
            startTaskRunner(tid);
        } else if (wake && task.optBoolean("enabled", false)) {
            Thread th = taskThreads.get(tid);
            if (th != null) th.interrupt();
        }

        persist();
        syncForegroundService();

        JSONObject copy;
        synchronized (task) {
            copy = new JSONObject(task.toString());
        }
        emit("task_update", copy);
        JSONObject wrap = new JSONObject();
        wrap.put("task", copy);
        return wrap;
    }

    public JSONObject checkTaskNow(String tid) throws JSONException {
        JSONObject task = tasks.get(tid);
        if (task == null) throw new IllegalArgumentException("任务不存在");
        pollTaskOnce(task);
        JSONObject copy;
        synchronized (task) {
            copy = new JSONObject(task.toString());
        }
        JSONObject wrap = new JSONObject();
        wrap.put("task", copy);
        return wrap;
    }

    public void deleteTask(String tid) {
        stopTaskRunner(tid);
        tasks.remove(tid);
        persist();
        syncForegroundService();
        try {
            JSONObject p = new JSONObject();
            p.put("id", tid);
            emit("task_deleted", p);
        } catch (JSONException ignored) {
        }
    }

    public void clearEvents() {
        synchronized (eventsLock) {
            events.clear();
        }
        persist();
        emit("events_cleared", new JSONObject());
    }

    private void startTaskRunner(String tid) {
        stopTaskRunner(tid);
        Thread th = new Thread(() -> {
            while (true) {
                JSONObject task = tasks.get(tid);
                if (task == null || !task.optBoolean("enabled", false)) break;

                pollTaskOnce(task);

                task = tasks.get(tid);
                if (task == null || !task.optBoolean("enabled", false)) break;

                double backoff = task.optDouble("backoff_sec", 0.0);
                double waitSec = backoff > 0 ? backoff : task.optDouble("interval_sec", 30.0);
                long sleepMs = (long) (Math.max(1.0, waitSec) * 1000.0);
                try {
                    Thread.sleep(sleepMs);
                } catch (InterruptedException ignored) {
                    // Either woke up for interval update or stopped
                    if (tasks.get(tid) == null || !tasks.get(tid).optBoolean("enabled", false)) break;
                }
            }
        }, "heytea-watch-" + tid);
        th.setDaemon(true);
        taskThreads.put(tid, th);
        th.start();
    }

    private void stopTaskRunner(String tid) {
        Thread th = taskThreads.remove(tid);
        if (th != null) th.interrupt();
    }

    private void recordEvent(JSONObject task, JSONObject shop, String kind, String summary) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("id", UUID.randomUUID().toString().replace("-", "").substring(0, 10));
            ev.put("time", nowFull());
            ev.put("short_time", nowTime());
            ev.put("task_id", task.optString("id"));
            ev.put("task_name", task.optString("name"));
            ev.put("shop_id", shop.optInt("id"));
            ev.put("shop_name", shop.optString("name"));
            ev.put("kind", kind);
            ev.put("summary", summary);

            synchronized (eventsLock) {
                events.add(0, ev);
                while (events.size() > 150) events.remove(events.size() - 1);
            }
            emit("watch_event", ev);

            if ("restocked".equals(kind) && notifyEnabled) {
                MonitorService.postRestockNotification(
                        appContext,
                        shop.optString("name", "喜茶门店"),
                        summary
                );
            }
        } catch (JSONException ignored) {
        }
    }

    private void pollTaskOnce(JSONObject task) {
        JSONArray shopsArr;
        Set<Integer> pids = new HashSet<>();
        List<String> kws;
        List<String> exKws;
        boolean matchAll;

        synchronized (task) {
            shopsArr = task.optJSONArray("shops");
            if (shopsArr == null || shopsArr.length() == 0) return;
            JSONArray pArr = task.optJSONArray("product_ids");
            if (pArr != null) {
                for (int i = 0; i < pArr.length(); i++) pids.add(pArr.optInt(i));
            }
            kws = normalizeKeywords(task.optJSONArray("keywords"));
            exKws = normalizeKeywords(task.optJSONArray("exclude_keywords"));
            matchAll = task.optBoolean("match_all", false);
        }

        final AtomicBoolean rateLimited = new AtomicBoolean(false);
        final String[] lastErr = new String[]{null};
        final AtomicBoolean eventsAdded = new AtomicBoolean(false);

        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < shopsArr.length(); i++) {
            JSONObject shop = shopsArr.optJSONObject(i);
            if (shop == null) continue;
            final int sid = shop.optInt("id");
            final String sidKey = String.valueOf(sid);

            futures.add(pollWorkers.submit(() -> {
                JSONObject prev;
                synchronized (task) {
                    JSONObject states = task.optJSONObject("shop_states");
                    prev = states != null ? states.optJSONObject(sidKey) : null;
                }
                try {
                    JSONObject full = apiClient.getShopFullMenu(sid);
                    List<JSONObject> matched = matchMenuItems(
                            full.optJSONArray("items"), pids, kws, exKws, matchAll, "all"
                    );

                    List<JSONObject> avail = new ArrayList<>();
                    List<JSONObject> sold = new ArrayList<>();
                    Set<Integer> newAvailIds = new HashSet<>();
                    JSONArray compact = new JSONArray();

                    for (JSONObject m : matched) {
                        boolean en = m.optBoolean("is_enable", false);
                        if (en) {
                            avail.add(m);
                            newAvailIds.add(m.optInt("id"));
                        } else {
                            sold.add(m);
                        }
                        JSONObject cm = new JSONObject();
                        cm.put("id", m.optInt("id"));
                        cm.put("name", m.optString("name"));
                        cm.put("price", m.optString("price", ""));
                        cm.put("label", m.optString("label", ""));
                        cm.put("is_enable", en);
                        compact.put(cm);
                    }

                    String newStatus = !avail.isEmpty() ? "available" : (!sold.isEmpty() ? "sold_out" : "unlisted");
                    String prevStatus = prev != null ? prev.optString("status", "") : "";
                    Set<Integer> prevAvailIds = new HashSet<>();
                    if (prev != null && prev.has("available_ids")) {
                        JSONArray pa = prev.optJSONArray("available_ids");
                        if (pa != null) {
                            for (int j = 0; j < pa.length(); j++) prevAvailIds.add(pa.optInt(j));
                        }
                    }

                    JSONObject st = new JSONObject();
                    st.put("shop_id", sid);
                    st.put("shop_name", shop.optString("name"));
                    st.put("status", newStatus);
                    st.put("available_count", avail.size());
                    st.put("sold_out_count", sold.size());
                    JSONArray availIdArr = new JSONArray();
                    for (Integer aid : newAvailIds) availIdArr.put(aid);
                    st.put("available_ids", availIdArr);
                    st.put("matched_items", compact);
                    st.put("latency_ms", full.optInt("latency_ms", 0));
                    st.put("updated_at", nowTime());
                    st.put("error", JSONObject.NULL);

                    synchronized (task) {
                        task.optJSONObject("shop_states").put(sidKey, st);
                    }

                    if (prev != null && !prevStatus.isEmpty() && !"error".equals(prevStatus)) {
                        List<String> newlyNames = new ArrayList<>();
                        for (JSONObject m : avail) {
                            if (!prevAvailIds.contains(m.optInt("id"))) {
                                newlyNames.add(m.optString("name"));
                            }
                        }
                        if (!newlyNames.isEmpty()) {
                            String origin = "unlisted".equals(prevStatus) ? "未上架" : "已售罄";
                            String joined = String.join("、", newlyNames.subList(0, Math.min(4, newlyNames.size())));
                            recordEvent(task, shop, "restocked", "重新上架/补货：" + joined + "（原状态：" + origin + "）");
                            eventsAdded.set(true);
                        } else if ("available".equals(prevStatus) && ("sold_out".equals(newStatus) || "unlisted".equals(newStatus))) {
                            recordEvent(task, shop, "sold_out", "目标商品变为" + ("sold_out".equals(newStatus) ? "已售罄" : "已下架"));
                            eventsAdded.set(true);
                        } else if ("unlisted".equals(prevStatus) && "sold_out".equals(newStatus)) {
                            List<String> sn = new ArrayList<>();
                            for (int j = 0; j < Math.min(4, sold.size()); j++) sn.add(sold.get(j).optString("name"));
                            recordEvent(task, shop, "listed_sold_out", "商品已上架但暂为售罄：" + String.join("、", sn));
                            eventsAdded.set(true);
                        }
                    }
                } catch (HeyteaApiClient.RateLimitException rle) {
                    rateLimited.set(true);
                    lastErr[0] = rle.getMessage();
                    saveShopError(task, sid, sidKey, shop, prev, rle.getMessage());
                } catch (Exception ex) {
                    lastErr[0] = ex.getMessage();
                    saveShopError(task, sid, sidKey, shop, prev, ex.getMessage());
                }
            }));
        }

        for (Future<?> f : futures) {
            try {
                f.get();
            } catch (Exception ignored) {
            }
        }

        JSONObject snapshot;
        int checkCount;
        synchronized (task) {
            checkCount = task.optInt("check_count", 0) + 1;
            try {
                task.put("check_count", checkCount);
                task.put("last_check_at", nowTime());
                if (rateLimited.get()) {
                    double prevBackoff = task.optDouble("backoff_sec", 0.0);
                    double base = Math.max(10.0, task.optDouble("interval_sec", 30.0) * 2.0);
                    double nextBackoff = Math.min(300.0, prevBackoff > 0 ? prevBackoff * 2.0 : base);
                    task.put("backoff_sec", nextBackoff);
                    task.put("error_count", task.optInt("error_count", 0) + 1);
                    task.put("last_error", lastErr[0]);
                    recordEvent(task, shopsArr.optJSONObject(0), "error", lastErr[0] + "，已降速至 " + (int) nextBackoff + " 秒/次");
                    eventsAdded.set(true);
                } else if (lastErr[0] != null) {
                    task.put("error_count", task.optInt("error_count", 0) + 1);
                    task.put("last_error", lastErr[0]);
                } else {
                    task.put("backoff_sec", 0);
                    task.put("last_error", JSONObject.NULL);
                }
                snapshot = new JSONObject(task.toString());
            } catch (JSONException e) {
                return;
            }
        }

        if (eventsAdded.get() || checkCount % 10 == 1) {
            persist();
        }
        emit("task_update", snapshot);
    }

    private void saveShopError(JSONObject task, int sid, String sidKey, JSONObject shop, JSONObject prev, String msg) {
        try {
            JSONObject st = prev != null ? new JSONObject(prev.toString()) : new JSONObject();
            st.put("shop_id", sid);
            st.put("shop_name", shop.optString("name"));
            if (!st.has("status")) st.put("status", "error");
            st.put("error", msg);
            st.put("updated_at", nowTime());
            synchronized (task) {
                task.optJSONObject("shop_states").put(sidKey, st);
            }
        } catch (JSONException ignored) {
        }
    }

    /* ==================== City Scan API ==================== */

    private JSONObject createIdleScanState() {
        JSONObject s = new JSONObject();
        try {
            s.put("scan_id", JSONObject.NULL);
            s.put("status", "idle");
            s.put("config", JSONObject.NULL);
            s.put("total", 0);
            s.put("scanned", 0);
            s.put("available_shops", 0);
            s.put("sold_out_shops", 0);
            s.put("error_count", 0);
            s.put("rate_limited", false);
            s.put("elapsed_sec", 0.0);
            s.put("next_run_at", JSONObject.NULL);
            s.put("message", "选择城市与关键词后开始扫描");
            s.put("results", new JSONArray());
        } catch (JSONException ignored) {
        }
        return s;
    }

    public JSONObject getScanStatus() {
        synchronized (scanLock) {
            try {
                return new JSONObject(scanState.toString());
            } catch (JSONException e) {
                return createIdleScanState();
            }
        }
    }

    private JSONObject scanProgressOnly() {
        synchronized (scanLock) {
            JSONObject out = new JSONObject();
            try {
                Iterator<String> keys = scanState.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    if (!"results".equals(k)) out.put(k, scanState.get(k));
                }
            } catch (JSONException ignored) {
            }
            return out;
        }
    }

    public JSONObject startScan(JSONObject req) throws JSONException {
        String cityCode = req.optString("city_code", "").trim();
        if (cityCode.isEmpty()) throw new IllegalArgumentException("请选择目标城市");

        List<String> keywords = normalizeKeywords(req.opt("keywords"));
        List<String> excludeKeywords = normalizeKeywords(req.opt("exclude_keywords"));
        Set<Integer> pids = new HashSet<>();
        JSONArray pidsArr = req.optJSONArray("product_ids");
        if (pidsArr != null) {
            for (int i = 0; i < pidsArr.length(); i++) pids.add(pidsArr.optInt(i));
        }
        String kindFilter = req.optString("kind_filter", "all");
        if (keywords.isEmpty() && pids.isEmpty() && "all".equals(kindFilter)) {
            throw new IllegalArgumentException("请输入关键词或选择“套餐/周边”分类");
        }

        stopScan();

        int concurrency = Math.max(1, Math.min(8, req.optInt("concurrency", 4)));
        int autoRepeat = Math.max(0, req.optInt("auto_repeat_sec", 0));
        if (autoRepeat > 0 && autoRepeat < 60) autoRepeat = 60;

        Set<String> districts = new HashSet<>();
        JSONArray dArr = req.optJSONArray("districts");
        if (dArr != null) {
            for (int i = 0; i < dArr.length(); i++) {
                String d = dArr.optString(i, "").trim();
                if (!d.isEmpty()) districts.add(d);
            }
        }

        JSONObject cleanCfg = new JSONObject();
        cleanCfg.put("province", req.optString("province", ""));
        cleanCfg.put("city_code", cityCode);
        cleanCfg.put("city_name", req.optString("city_name", cityCode));
        cleanCfg.put("only_open", req.optBoolean("only_open", true));
        cleanCfg.put("keywords", toJsonArray(keywords));
        cleanCfg.put("exclude_keywords", toJsonArray(excludeKeywords));
        cleanCfg.put("product_ids", pidsArr != null ? pidsArr : new JSONArray());
        cleanCfg.put("match_all", req.optBoolean("match_all", false));
        cleanCfg.put("kind_filter", kindFilter);
        cleanCfg.put("concurrency", concurrency);
        cleanCfg.put("auto_repeat_sec", autoRepeat);

        String scanId = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        synchronized (scanLock) {
            JSONObject s = createIdleScanState();
            s.put("scan_id", scanId);
            s.put("status", "running");
            s.put("config", cleanCfg);
            s.put("message", "正在拉取城市最新门店列表...");
            scanState = s;
        }
        scanCancelled.set(false);
        emit("scan_progress", scanProgressOnly());

        final boolean onlyOpen = cleanCfg.optBoolean("only_open", true);
        final boolean matchAll = cleanCfg.optBoolean("match_all", false);
        final String cityName = cleanCfg.optString("city_name", cityCode);
        final int repeatFinal = autoRepeat;

        Thread th = new Thread(() -> runScanLoop(
                cityCode, cityName, districts, onlyOpen, pids, keywords, excludeKeywords, matchAll, kindFilter, concurrency, repeatFinal
        ), "heytea-scan-" + scanId);
        th.setDaemon(true);
        scanThread = th;
        th.start();

        syncForegroundService();
        return getScanStatus();
    }

    public JSONObject stopScan() {
        scanCancelled.set(true);
        Thread th = scanThread;
        if (th != null) {
            th.interrupt();
            scanThread = null;
        }
        synchronized (scanLock) {
            try {
                if ("running".equals(scanState.optString("status")) || !scanState.isNull("next_run_at")) {
                    scanState.put("status", "stopped");
                    scanState.put("next_run_at", JSONObject.NULL);
                    scanState.put("message", "已手动停止（已扫 " + scanState.optInt("scanned") + "/" + scanState.optInt("total") + " 家）");
                    emit("scan_done", scanProgressOnly());
                }
            } catch (JSONException ignored) {
            }
        }
        syncForegroundService();
        return getScanStatus();
    }

    private void runScanLoop(
            String cityCode, String cityName, Set<String> districts, boolean onlyOpen,
            Set<Integer> pids, List<String> keywords, List<String> excludeKeywords,
            boolean matchAll, String kindFilter, int concurrency, int repeatSec
    ) {
        try {
            while (!scanCancelled.get()) {
                executeSingleScan(cityCode, cityName, districts, onlyOpen, pids, keywords, excludeKeywords, matchAll, kindFilter, concurrency);
                if (scanCancelled.get() || repeatSec <= 0) break;
                String st;
                synchronized (scanLock) {
                    st = scanState.optString("status");
                }
                if (!"completed".equals(st)) break;

                String nextAt = new SimpleDateFormat("HH:mm:ss", Locale.CHINA)
                        .format(new Date(System.currentTimeMillis() + repeatSec * 1000L));
                synchronized (scanLock) {
                    scanState.put("next_run_at", nextAt);
                    scanState.put("message", "本轮完成，将于 " + nextAt + " 自动复扫");
                }
                emit("scan_done", scanProgressOnly());

                Thread.sleep(repeatSec * 1000L);
                if (scanCancelled.get()) break;

                synchronized (scanLock) {
                    scanState.put("status", "running");
                    scanState.put("scanned", 0);
                    scanState.put("available_shops", 0);
                    scanState.put("sold_out_shops", 0);
                    scanState.put("error_count", 0);
                    scanState.put("rate_limited", false);
                    scanState.put("next_run_at", JSONObject.NULL);
                    scanState.put("results", new JSONArray());
                    scanState.put("message", "开始新一轮全城复扫...");
                }
                emit("scan_reset", scanProgressOnly());
            }
        } catch (InterruptedException ignored) {
        } catch (Exception ignored) {
        } finally {
            syncForegroundService();
        }
    }

    private void executeSingleScan(
            String cityCode, String cityName, Set<String> districts, boolean onlyOpen,
            Set<Integer> pids, List<String> keywords, List<String> excludeKeywords,
            boolean matchAll, String kindFilter, int concurrency
    ) {
        long t0 = System.nanoTime();
        JSONArray allShops;
        try {
            allShops = apiClient.getCityShops(cityCode, true);
        } catch (Exception ex) {
            synchronized (scanLock) {
                try {
                    scanState.put("status", "error");
                    scanState.put("message", "获取门店失败: " + ex.getMessage());
                } catch (JSONException ignored) {
                }
            }
            emit("scan_done", scanProgressOnly());
            return;
        }

        List<JSONObject> targets = new ArrayList<>();
        for (int i = 0; i < allShops.length(); i++) {
            JSONObject s = allShops.optJSONObject(i);
            if (s == null) continue;
            if (!districts.isEmpty() && !districts.contains(s.optString("district", ""))) continue;
            if (onlyOpen && !s.optBoolean("is_open", false)) continue;
            targets.add(s);
        }

        synchronized (scanLock) {
            try {
                scanState.put("total", targets.size());
                scanState.put("message", "共 " + targets.size() + " 家目标门店（全市 " + allShops.length() + " 家），扫描中...");
            } catch (JSONException ignored) {
            }
        }
        emit("scan_progress", scanProgressOnly());

        if (targets.isEmpty()) {
            synchronized (scanLock) {
                try {
                    scanState.put("status", "completed");
                    scanState.put("message", "所选范围内暂无营业门店");
                } catch (JSONException ignored) {
                }
            }
            emit("scan_done", scanProgressOnly());
            return;
        }

        Semaphore sem = new Semaphore(concurrency);
        AtomicInteger consecutiveRl = new AtomicInteger(0);
        AtomicBoolean abortRl = new AtomicBoolean(false);
        Random rnd = new Random();
        List<JSONObject> collectedRows = Collections.synchronizedList(new ArrayList<>());

        List<Future<?>> futures = new ArrayList<>();
        for (JSONObject shop : targets) {
            futures.add(pollWorkers.submit(() -> {
                if (scanCancelled.get() || abortRl.get()) return;
                try {
                    sem.acquire();
                } catch (InterruptedException e) {
                    return;
                }
                JSONObject full = null;
                try {
                    if (scanCancelled.get() || abortRl.get()) return;
                    Thread.sleep(30 + rnd.nextInt(60));
                    try {
                        full = apiClient.getShopFullMenu(shop.optInt("id"));
                        consecutiveRl.set(0);
                    } catch (HeyteaApiClient.RateLimitException rle) {
                        int rl = consecutiveRl.incrementAndGet();
                        synchronized (scanLock) {
                            try { scanState.put("rate_limited", true); } catch (JSONException ignored) {}
                        }
                        Thread.sleep(2500);
                        try {
                            full = apiClient.getShopFullMenu(shop.optInt("id"));
                            consecutiveRl.set(0);
                        } catch (Exception ex2) {
                            if (rl >= 4) abortRl.set(true);
                        }
                    }
                } catch (InterruptedException e) {
                    return;
                } catch (Exception ignored) {
                } finally {
                    sem.release();
                }

                if (scanCancelled.get()) return;
                double elapsed = Math.round(((System.nanoTime() - t0) / 1e8)) / 10.0;

                if (full == null) {
                    synchronized (scanLock) {
                        try {
                            scanState.put("error_count", scanState.optInt("error_count") + 1);
                            scanState.put("scanned", scanState.optInt("scanned") + 1);
                            scanState.put("elapsed_sec", elapsed);
                        } catch (JSONException ignored) {
                        }
                    }
                    emit("scan_progress", scanProgressOnly());
                    return;
                }

                List<JSONObject> matched = matchMenuItems(
                        full.optJSONArray("items"), pids, keywords, excludeKeywords, matchAll, kindFilter
                );

                JSONObject row = null;
                int scannedNow;
                int totalNow;
                synchronized (scanLock) {
                    try {
                        scannedNow = scanState.optInt("scanned") + 1;
                        totalNow = scanState.optInt("total");
                        scanState.put("scanned", scannedNow);
                        scanState.put("elapsed_sec", elapsed);

                        if (!matched.isEmpty()) {
                            int availCnt = 0;
                            int soldCnt = 0;
                            JSONArray mArr = new JSONArray();
                            for (JSONObject m : matched) {
                                boolean en = m.optBoolean("is_enable", false);
                                if (en) availCnt++;
                                else soldCnt++;
                                JSONObject mi = new JSONObject();
                                mi.put("id", m.optInt("id"));
                                mi.put("name", m.optString("name"));
                                mi.put("price", m.optString("price", ""));
                                mi.put("label", m.optString("label", ""));
                                mi.put("is_enable", en);
                                mArr.put(mi);
                            }
                            boolean hasAvail = availCnt > 0;
                            if (hasAvail) scanState.put("available_shops", scanState.optInt("available_shops") + 1);
                            else scanState.put("sold_out_shops", scanState.optInt("sold_out_shops") + 1);

                            row = new JSONObject();
                            row.put("shop_id", shop.optInt("id"));
                            row.put("shop_name", shop.optString("name"));
                            row.put("city", shop.optString("city", cityName));
                            row.put("city_code", shop.optString("city_code", cityCode));
                            row.put("district", shop.optString("district", ""));
                            row.put("address", shop.optString("address", ""));
                            row.put("is_open", shop.optBoolean("is_open", true));
                            row.put("expect_time", shop.isNull("expect_time") ? JSONObject.NULL : shop.optInt("expect_time"));
                            row.put("status", hasAvail ? "available" : "sold_out");
                            row.put("available_count", availCnt);
                            row.put("sold_out_count", soldCnt);
                            row.put("matched_items", mArr);

                            collectedRows.add(row);
                            scanState.optJSONArray("results").put(row);
                        }
                    } catch (JSONException ignored) {
                        scannedNow = 0;
                        totalNow = 0;
                    }
                }

                if (row != null) {
                    try {
                        JSONObject payload = new JSONObject();
                        payload.put("row", row);
                        payload.put("progress", scanProgressOnly());
                        emit("scan_result", payload);
                    } catch (JSONException ignored) {
                    }
                } else if (scannedNow % 3 == 0 || scannedNow == totalNow) {
                    emit("scan_progress", scanProgressOnly());
                }
            }));
        }

        for (Future<?> f : futures) {
            if (scanCancelled.get()) {
                f.cancel(true);
            } else {
                try {
                    f.get();
                } catch (Exception ignored) {
                }
            }
        }

        if (scanCancelled.get()) return;

        collectedRows.sort(Comparator
                .comparingInt((JSONObject r) -> "available".equals(r.optString("status")) ? 0 : 1)
                .thenComparing(r -> r.optString("district", ""))
                .thenComparingInt(r -> r.isNull("expect_time") ? 999 : r.optInt("expect_time", 999)));

        JSONArray sortedArr = new JSONArray();
        for (JSONObject r : collectedRows) sortedArr.put(r);

        double finalElapsed = Math.round(((System.nanoTime() - t0) / 1e8)) / 10.0;
        synchronized (scanLock) {
            try {
                scanState.put("results", sortedArr);
                scanState.put("elapsed_sec", finalElapsed);
                if (abortRl.get()) {
                    scanState.put("status", "error");
                    scanState.put("message", "触发多次限流已自动中止（请稍后降低并发重试）");
                } else {
                    scanState.put("status", "completed");
                    scanState.put("message", "扫描完成，用时 " + finalElapsed + "s：" +
                            scanState.optInt("available_shops") + " 家有货，" +
                            scanState.optInt("sold_out_shops") + " 家售罄");
                }
            } catch (JSONException ignored) {
            }
        }
        emit("scan_done", scanProgressOnly());
    }
}
