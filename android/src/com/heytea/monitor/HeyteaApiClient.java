package com.heytea.monitor;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.zip.GZIPInputStream;

public class HeyteaApiClient {
    public static final String GO_BASE_URL = "https://go.heytea.com";

    private static final Map<String, String> PROVINCE_PREFIX_MAP = new LinkedHashMap<>();
    static {
        PROVINCE_PREFIX_MAP.put("11", "北京市");
        PROVINCE_PREFIX_MAP.put("12", "天津市");
        PROVINCE_PREFIX_MAP.put("13", "河北省");
        PROVINCE_PREFIX_MAP.put("14", "山西省");
        PROVINCE_PREFIX_MAP.put("15", "内蒙古自治区");
        PROVINCE_PREFIX_MAP.put("21", "辽宁省");
        PROVINCE_PREFIX_MAP.put("22", "吉林省");
        PROVINCE_PREFIX_MAP.put("23", "黑龙江省");
        PROVINCE_PREFIX_MAP.put("31", "上海市");
        PROVINCE_PREFIX_MAP.put("32", "江苏省");
        PROVINCE_PREFIX_MAP.put("33", "浙江省");
        PROVINCE_PREFIX_MAP.put("34", "安徽省");
        PROVINCE_PREFIX_MAP.put("35", "福建省");
        PROVINCE_PREFIX_MAP.put("36", "江西省");
        PROVINCE_PREFIX_MAP.put("37", "山东省");
        PROVINCE_PREFIX_MAP.put("41", "河南省");
        PROVINCE_PREFIX_MAP.put("42", "湖北省");
        PROVINCE_PREFIX_MAP.put("43", "湖南省");
        PROVINCE_PREFIX_MAP.put("44", "广东省");
        PROVINCE_PREFIX_MAP.put("45", "广西壮族自治区");
        PROVINCE_PREFIX_MAP.put("46", "海南省");
        PROVINCE_PREFIX_MAP.put("50", "重庆市");
        PROVINCE_PREFIX_MAP.put("51", "四川省");
        PROVINCE_PREFIX_MAP.put("52", "贵州省");
        PROVINCE_PREFIX_MAP.put("53", "云南省");
        PROVINCE_PREFIX_MAP.put("54", "西藏自治区");
        PROVINCE_PREFIX_MAP.put("61", "陕西省");
        PROVINCE_PREFIX_MAP.put("62", "甘肃省");
        PROVINCE_PREFIX_MAP.put("63", "青海省");
        PROVINCE_PREFIX_MAP.put("64", "宁夏回族自治区");
        PROVINCE_PREFIX_MAP.put("65", "新疆维吾尔自治区");
        PROVINCE_PREFIX_MAP.put("71", "台湾省");
        PROVINCE_PREFIX_MAP.put("81", "香港特别行政区");
        PROVINCE_PREFIX_MAP.put("82", "澳门特别行政区");
    }

    public static class RateLimitException extends IOException {
        public final int statusCode;
        public RateLimitException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    public static class HttpResult {
        public final JSONObject json;
        public final int latencyMs;
        public HttpResult(JSONObject json, int latencyMs) {
            this.json = json;
            this.latencyMs = latencyMs;
        }
    }

    public static class StaticMenuCacheItem {
        public final String url;
        public final JSONArray categories;
        public final Map<Integer, JSONObject> products;
        public StaticMenuCacheItem(String url, JSONArray categories, Map<Integer, JSONObject> products) {
            this.url = url;
            this.categories = categories;
            this.products = products;
        }
    }

    private final File staticCacheDir;
    private volatile long areasCachedAt = 0L;
    private volatile JSONObject areasCache = null;

    private static class ShopsCacheEntry {
        final long fetchedAt;
        final JSONArray shops;
        ShopsCacheEntry(long fetchedAt, JSONArray shops) {
            this.fetchedAt = fetchedAt;
            this.shops = shops;
        }
    }

    private final ConcurrentHashMap<String, ShopsCacheEntry> shopsCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, StaticMenuCacheItem> staticMenuCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Object> staticLocks = new ConcurrentHashMap<>();

    public HeyteaApiClient(File cacheDir) {
        this.staticCacheDir = new File(cacheDir, "static_menu_cache");
        if (!staticCacheDir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            staticCacheDir.mkdirs();
        }
    }

    public static String provinceFromCityCode(String cityCode) {
        if (cityCode != null && cityCode.startsWith("156") && cityCode.length() >= 5) {
            String p = PROVINCE_PREFIX_MAP.get(cityCode.substring(3, 5));
            if (p != null) return p;
        }
        return "其他地区";
    }

    public static String classifyProductKind(JSONObject item) {
        int ptype = item.optInt("type", 0);
        String label = item.optString("label", "").trim();
        String cat = item.optString("category_name", "").trim();
        String name = item.optString("name", "").trim();
        if (ptype == 201) return "notice";
        if (ptype == 6 || label.contains("套餐") || name.contains("套餐")) return "combo";
        if (ptype == 1 || "加料".equals(label)) return "topping";
        List<String> merchKws = Arrays.asList("周边", "小卡", "活动", "礼盒", "联名");
        for (String kw : merchKws) {
            if (label.contains(kw) || cat.contains(kw)) return "merch";
        }
        return "drink";
    }

    private HttpResult requestJson(String method, String urlStr, boolean weappHeaders, boolean plainGet, String jsonBody)
            throws IOException, JSONException {
        long t0 = System.nanoTime();
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setRequestMethod(method);
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Accept-Encoding", "gzip");
            conn.setRequestProperty("Connection", "keep-alive");

            if (plainGet) {
                conn.setRequestProperty("User-Agent", "okhttp/4.12.0");
            } else if (weappHeaders) {
                conn.setRequestProperty("Accept", "application/prs.heytea.v1+json");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("client", "1");
                conn.setRequestProperty("gmt-zone", "+08:00");
                conn.setRequestProperty("x-client", "weapp");
                conn.setRequestProperty("x-version", "5.1.51");
                conn.setRequestProperty("version", "5.1.51");
                conn.setRequestProperty("x-region-id", "10");
                conn.setRequestProperty("region", "1");
                conn.setRequestProperty("User-Agent", "Mozilla/5.0");
            } else {
                conn.setRequestProperty("Accept", "application/prs.heytea.v1+json");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Client", "2");
                conn.setRequestProperty("X-client", "app");
                conn.setRequestProperty("X-version", "3.7.6");
                conn.setRequestProperty("version", "3.7.6");
                conn.setRequestProperty("GTM-Zone", "Asia/Shanghai");
                conn.setRequestProperty("Accept-Language", "zh-CN");
                conn.setRequestProperty("User-Agent", "okhttp/4.12.0");
            }

            if (jsonBody != null && "POST".equals(method)) {
                byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }
            }

            int status = conn.getResponseCode();
            int latencyMs = (int) ((System.nanoTime() - t0) / 1_000_000L);
            if (status == 403 || status == 429) {
                drainQuietly(conn.getErrorStream());
                throw new RateLimitException(status, "触发接口限流/拦截 (HTTP " + status + ")");
            }
            if (status >= 400) {
                drainQuietly(conn.getErrorStream());
                throw new IOException("接口返回 HTTP " + status);
            }

            InputStream rawIn = conn.getInputStream();
            String enc = conn.getContentEncoding();
            InputStream in = (enc != null && enc.toLowerCase().contains("gzip")) ? new GZIPInputStream(rawIn) : rawIn;
            String text = readStreamUtf8(in);
            return new HttpResult(new JSONObject(text), latencyMs);
        } catch (IOException | JSONException ex) {
            conn.disconnect();
            throw ex;
        }
    }

    private static void drainQuietly(InputStream in) {
        if (in == null) return;
        try {
            byte[] buf = new byte[1024];
            while (in.read(buf) != -1) {
                // drain to keep connection reusable
            }
            in.close();
        } catch (IOException ignored) {
        }
    }

    private static String readStreamUtf8(InputStream in) throws IOException {
        try (InputStream stream = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = stream.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static String md5Hex(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] digest = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Exception e) {
            return String.valueOf(s.hashCode());
        }
    }

    public JSONObject getAreas(boolean forceRefresh) throws IOException, JSONException {
        long now = System.currentTimeMillis();
        if (!forceRefresh && areasCache != null && (now - areasCachedAt) < 3_600_000L) {
            return areasCache;
        }
        String url = GO_BASE_URL + "/api/service-sale/vip/openapi/area/include-country?include_country=1";
        HttpResult res = requestJson("GET", url, false, false, null);
        if (res.json.optInt("code", -1) != 0) {
            throw new IOException("获取地区列表失败: " + res.json.optString("message"));
        }
        JSONArray countries = res.json.optJSONArray("data");
        JSONObject cn = null;
        if (countries != null) {
            for (int i = 0; i < countries.length(); i++) {
                JSONObject c = countries.optJSONObject(i);
                if (c != null && "156".equals(String.valueOf(c.opt("code")))) {
                    cn = c;
                    break;
                }
            }
        }
        if (cn == null) throw new IOException("未找到中国区城市列表");

        Map<String, List<JSONObject>> provMap = new HashMap<>();
        int totalCities = 0;
        JSONArray cityArr = cn.optJSONArray("city");
        if (cityArr != null) {
            for (int i = 0; i < cityArr.length(); i++) {
                JSONObject c = cityArr.optJSONObject(i);
                if (c == null) continue;
                String cityCode = c.optString("city_code", "").trim();
                String cityName = c.optString("name", "").trim();
                if (cityCode.isEmpty() || cityName.isEmpty()) continue;
                String prov = provinceFromCityCode(cityCode);

                JSONArray districts = new JSONArray();
                JSONArray rawDist = c.optJSONArray("district");
                if (rawDist != null) {
                    for (int j = 0; j < rawDist.length(); j++) {
                        JSONObject d = rawDist.optJSONObject(j);
                        if (d == null) continue;
                        String dName = d.optString("name", "").trim();
                        if (!dName.isEmpty()) {
                            JSONObject dj = new JSONObject();
                            dj.put("code", d.optString("code", ""));
                            dj.put("name", dName);
                            districts.put(dj);
                        }
                    }
                }

                JSONObject cityObj = new JSONObject();
                cityObj.put("city_code", cityCode);
                cityObj.put("name", cityName);
                cityObj.put("province", prov);
                cityObj.put("districts", districts);

                provMap.computeIfAbsent(prov, k -> new ArrayList<>()).add(cityObj);
                totalCities++;
            }
        }

        JSONArray provinces = new JSONArray();
        List<String> order = new ArrayList<>(PROVINCE_PREFIX_MAP.values());
        order.add("其他地区");
        for (String pname : order) {
            List<JSONObject> list = provMap.get(pname);
            if (list != null && !list.isEmpty()) {
                JSONObject po = new JSONObject();
                po.put("name", pname);
                JSONArray ca = new JSONArray();
                for (JSONObject co : list) ca.put(co);
                po.put("cities", ca);
                provinces.put(po);
            }
        }

        JSONObject result = new JSONObject();
        result.put("total_cities", totalCities);
        result.put("provinces", provinces);
        result.put("fetched_at", now / 1000L);

        areasCache = result;
        areasCachedAt = now;
        return result;
    }

    public JSONArray getCityShops(String cityCode, boolean forceRefresh) throws IOException, JSONException {
        long now = System.currentTimeMillis();
        ShopsCacheEntry cached = shopsCache.get(cityCode);
        if (!forceRefresh && cached != null && (now - cached.fetchedAt) < 60_000L) {
            return cached.shops;
        }
        String url = GO_BASE_URL + "/api/service-smc/grayapi/shop-list";
        JSONObject reqBody = new JSONObject();
        reqBody.put("country_code", "156");
        reqBody.put("city_code", cityCode);
        reqBody.put("district_code", "");
        reqBody.put("user_location", "");

        HttpResult res = requestJson("POST", url, false, false, reqBody.toString());
        if (res.json.optInt("code", -1) != 0) {
            throw new IOException("获取门店列表失败: " + res.json.optString("message"));
        }

        JSONArray raw = res.json.optJSONArray("data");
        JSONArray out = new JSONArray();
        if (raw != null) {
            for (int i = 0; i < raw.length(); i++) {
                JSONObject s = raw.optJSONObject(i);
                if (s == null || s.isNull("id")) continue;
                int sid = s.optInt("id", -1);
                if (sid <= 0) continue;
                JSONObject item = new JSONObject();
                item.put("id", sid);
                item.put("name", s.optString("name", "门店 " + sid).trim());
                item.put("province", s.optString("province", provinceFromCityCode(cityCode)).trim());
                item.put("city", s.optString("city", "").trim());
                item.put("city_code", s.optString("city_code", cityCode));
                item.put("district", s.optString("district", "").trim());
                item.put("address", s.optString("address", "").trim());
                item.put("is_open", s.optBoolean("is_open", false));
                item.put("can_buy", s.optBoolean("can_buy", false));
                item.put("expect_time", s.isNull("expect_time") ? JSONObject.NULL : s.optInt("expect_time"));
                item.put("making_cups", s.isNull("making_cups_count") ? JSONObject.NULL : s.optInt("making_cups_count"));
                out.put(item);
            }
        }
        shopsCache.put(cityCode, new ShopsCacheEntry(now, out));
        return out;
    }

    public StaticMenuCacheItem getStaticMenu(String url) throws IOException, JSONException {
        if (url == null || url.isEmpty()) {
            return new StaticMenuCacheItem("", new JSONArray(), new HashMap<>());
        }
        StaticMenuCacheItem hit = staticMenuCache.get(url);
        if (hit != null) return hit;

        Object lock = staticLocks.computeIfAbsent(url, k -> new Object());
        synchronized (lock) {
            hit = staticMenuCache.get(url);
            if (hit != null) return hit;

            File diskFile = new File(staticCacheDir, md5Hex(url) + ".json");
            if (diskFile.exists()) {
                try {
                    String content = readStreamUtf8(new FileInputStream(diskFile));
                    JSONObject obj = new JSONObject(content);
                    JSONArray cats = obj.optJSONArray("categories");
                    JSONObject prodsObj = obj.optJSONObject("products");
                    Map<Integer, JSONObject> prods = new HashMap<>();
                    if (prodsObj != null) {
                        Iterator<String> keys = prodsObj.keys();
                        while (keys.hasNext()) {
                            String k = keys.next();
                            prods.put(Integer.parseInt(k), prodsObj.getJSONObject(k));
                        }
                    }
                    StaticMenuCacheItem item = new StaticMenuCacheItem(url, cats != null ? cats : new JSONArray(), prods);
                    staticMenuCache.put(url, item);
                    return item;
                } catch (Exception ignored) {
                }
            }

            HttpResult res = requestJson("GET", url, false, true, null);
            JSONArray rawCats = res.json.optJSONArray("categories");
            JSONArray catsOut = new JSONArray();
            Map<Integer, JSONObject> products = new HashMap<>();

            if (rawCats != null) {
                for (int i = 0; i < rawCats.length(); i++) {
                    JSONObject cat = rawCats.optJSONObject(i);
                    if (cat == null) continue;
                    int catId = cat.optInt("id", 0);
                    String catName = cat.optString("name", "").trim();
                    JSONArray pids = new JSONArray();

                    JSONArray rawProds = cat.optJSONArray("products");
                    if (rawProds != null) {
                        for (int j = 0; j < rawProds.length(); j++) {
                            JSONObject p = rawProds.optJSONObject(j);
                            if (p == null || p.isNull("id")) continue;
                            int pid = p.optInt("id", 0);
                            if (pid <= 0) continue;
                            pids.put(pid);
                            if (!products.containsKey(pid)) {
                                JSONObject item = new JSONObject();
                                item.put("id", pid);
                                item.put("name", p.optString("name", "商品 " + pid).trim());
                                item.put("category_id", catId);
                                item.put("category_name", catName);
                                item.put("label", p.optString("label", "").trim());
                                item.put("type", p.optInt("type", 0));
                                item.put("price", p.isNull("price") ? "" : String.valueOf(p.opt("price")));
                                item.put("kind", classifyProductKind(item));
                                products.put(pid, item);
                            }
                        }
                    }
                    JSONObject catSummary = new JSONObject();
                    catSummary.put("id", catId);
                    catSummary.put("name", catName);
                    catSummary.put("product_ids", pids);
                    catsOut.put(catSummary);
                }
            }

            StaticMenuCacheItem cacheItem = new StaticMenuCacheItem(url, catsOut, products);
            staticMenuCache.put(url, cacheItem);

            try {
                JSONObject diskObj = new JSONObject();
                diskObj.put("url", url);
                diskObj.put("categories", catsOut);
                JSONObject pMap = new JSONObject();
                for (Map.Entry<Integer, JSONObject> en : products.entrySet()) {
                    pMap.put(String.valueOf(en.getKey()), en.getValue());
                }
                diskObj.put("products", pMap);
                try (FileOutputStream fos = new FileOutputStream(diskFile)) {
                    fos.write(diskObj.toString().getBytes(StandardCharsets.UTF_8));
                }
            } catch (Exception ignored) {
            }

            return cacheItem;
        }
    }

    public JSONObject getShopFullMenu(int shopId) throws IOException, JSONException {
        String url = GO_BASE_URL + "/api/service-menu/grayapi/dynamic/menu/shop?shopId=" + shopId;
        JSONObject reqBody = new JSONObject();
        reqBody.put("shopId", shopId);
        HttpResult res = requestJson("POST", url, false, false, reqBody.toString());
        if (res.json.optInt("code", -1) != 0) {
            throw new IOException("获取门店 " + shopId + " 菜单失败: " + res.json.optString("message"));
        }

        JSONObject data = res.json.optJSONObject("data");
        if (data == null) throw new IOException("门店菜单返回数据为空");
        String staticUrl = data.optString("static_menu", "");
        JSONObject dynMenu = data.optJSONObject("dynamic_menu");
        JSONObject rawDynProds = dynMenu != null ? dynMenu.optJSONObject("products") : null;

        Map<Integer, Boolean> dynEnable = new HashMap<>();
        if (rawDynProds != null) {
            Iterator<String> keys = rawDynProds.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                try {
                    int pid = Integer.parseInt(k);
                    JSONObject v = rawDynProds.optJSONObject(k);
                    if (v != null) {
                        dynEnable.put(pid, v.optBoolean("is_enable", false));
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }

        StaticMenuCacheItem stData = getStaticMenu(staticUrl);
        Map<Integer, JSONObject> mergedById = new HashMap<>();

        for (Map.Entry<Integer, Boolean> en : dynEnable.entrySet()) {
            int pid = en.getKey();
            boolean enabled = en.getValue();
            JSONObject base = stData.products.get(pid);
            JSONObject item = base != null ? new JSONObject(base.toString()) : new JSONObject();
            if (base == null) {
                item.put("id", pid);
                item.put("name", "未命名商品 #" + pid);
                item.put("category_id", 0);
                item.put("category_name", "其他");
                item.put("label", "");
                item.put("type", 0);
                item.put("price", "");
                item.put("kind", "drink");
            }
            item.put("is_enable", enabled);
            item.put("status", enabled ? "available" : "sold_out");
            mergedById.put(pid, item);
        }

        JSONArray categoriesOut = new JSONArray();
        Set<Integer> placed = new HashSet<>();
        for (int i = 0; i < stData.categories.length(); i++) {
            JSONObject cat = stData.categories.optJSONObject(i);
            if (cat == null) continue;
            JSONArray pids = cat.optJSONArray("product_ids");
            JSONArray catItems = new JSONArray();
            if (pids != null) {
                for (int j = 0; j < pids.length(); j++) {
                    int pid = pids.optInt(j, -1);
                    JSONObject it = mergedById.get(pid);
                    if (it != null && !"notice".equals(it.optString("kind"))) {
                        catItems.put(it);
                        placed.add(pid);
                    }
                }
            }
            if (catItems.length() > 0) {
                JSONObject co = new JSONObject();
                co.put("id", cat.optInt("id", 0));
                co.put("name", cat.optString("name", ""));
                co.put("items", catItems);
                categoriesOut.put(co);
            }
        }

        JSONArray extra = new JSONArray();
        JSONArray flatItems = new JSONArray();
        for (Map.Entry<Integer, JSONObject> en : mergedById.entrySet()) {
            JSONObject it = en.getValue();
            if ("notice".equals(it.optString("kind"))) continue;
            flatItems.put(it);
            if (!placed.contains(en.getKey())) {
                extra.put(it);
            }
        }
        if (extra.length() > 0) {
            JSONObject co = new JSONObject();
            co.put("id", 0);
            co.put("name", "其他");
            co.put("items", extra);
            categoriesOut.put(co);
        }

        JSONObject result = new JSONObject();
        result.put("shop_id", shopId);
        result.put("timestamp", data.optLong("timestamp", 0L));
        result.put("version", dynMenu != null ? dynMenu.optLong("version", 0L) : 0L);
        result.put("latency_ms", res.latencyMs);
        result.put("categories", categoriesOut);
        result.put("items", flatItems);
        result.put("total_items", flatItems.length());
        return result;
    }

    public JSONObject getProductDetail(int shopId, int productId) throws IOException, JSONException {
        String url = GO_BASE_URL + "/api/service-product-bff/grayapi/bff/mini/dynamic/product-info";
        JSONObject act = new JSONObject();
        act.put("freightAmount", 0);
        act.put("shopBusinessIs", 0);
        act.put("shopId", String.valueOf(shopId));
        act.put("takeawayIs", 0);
        act.put("spellOrderIs", 0);
        act.put("isStudentMember", false);
        act.put("level", 0);
        act.put("productId", String.valueOf(productId));
        act.put("scene", "1027");

        JSONObject body = new JSONObject();
        body.put("shopId", shopId);
        body.put("productId", productId);
        body.put("productDetailActivity", act);

        HttpResult res = requestJson("POST", url, true, false, body.toString());
        if (res.json.optInt("code", -1) != 0) {
            throw new IOException("获取商品详情失败: " + res.json.optString("message"));
        }

        JSONArray skusOut = new JSONArray();
        JSONObject data = res.json.optJSONObject("data");
        JSONObject pInfo = data != null ? data.optJSONObject("productInfo") : null;
        JSONArray products = pInfo != null ? pInfo.optJSONArray("products") : null;
        if (products != null && products.length() > 0) {
            JSONObject p0 = products.optJSONObject(0);
            JSONObject skus = p0 != null ? p0.optJSONObject("skus") : null;
            if (skus != null) {
                Iterator<String> it = skus.keys();
                while (it.hasNext()) {
                    String skuId = it.next();
                    JSONObject sv = skus.optJSONObject(skuId);
                    if (sv == null) continue;
                    JSONObject item = new JSONObject();
                    item.put("sku_id", skuId);
                    item.put("is_enable", sv.optInt("is_enable", 0) == 1 || sv.optBoolean("is_enable", false));
                    if (!sv.isNull("limit")) {
                        item.put("limit", sv.opt("limit"));
                    }
                    skusOut.put(item);
                }
            }
        }

        JSONObject out = new JSONObject();
        out.put("shop_id", shopId);
        out.put("product_id", productId);
        out.put("latency_ms", res.latencyMs);
        out.put("skus", skusOut);
        return out;
    }
}
