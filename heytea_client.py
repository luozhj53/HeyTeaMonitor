from __future__ import annotations

import asyncio
import hashlib
import json
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

GO_BASE_URL = "https://go.heytea.com"

APP_HEADERS = {
    "Accept": "application/prs.heytea.v1+json",
    "Content-Type": "application/json",
    "Client": "2",
    "X-client": "app",
    "X-version": "3.7.6",
    "version": "3.7.6",
    "GTM-Zone": "Asia/Shanghai",
    "Accept-Language": "zh-CN",
    "User-Agent": "okhttp/4.12.0",
}

WEAPP_HEADERS = {
    "Accept": "application/prs.heytea.v1+json",
    "Content-Type": "application/json",
    "client": "1",
    "gmt-zone": "+08:00",
    "x-client": "weapp",
    "x-version": "5.1.51",
    "version": "5.1.51",
    "x-region-id": "10",
    "region": "1",
    "User-Agent": "Mozilla/5.0",
}

PROVINCE_PREFIX_MAP: dict[str, str] = {
    "11": "北京市",
    "12": "天津市",
    "13": "河北省",
    "14": "山西省",
    "15": "内蒙古自治区",
    "21": "辽宁省",
    "22": "吉林省",
    "23": "黑龙江省",
    "31": "上海市",
    "32": "江苏省",
    "33": "浙江省",
    "34": "安徽省",
    "35": "福建省",
    "36": "江西省",
    "37": "山东省",
    "41": "河南省",
    "42": "湖北省",
    "43": "湖南省",
    "44": "广东省",
    "45": "广西壮族自治区",
    "46": "海南省",
    "50": "重庆市",
    "51": "四川省",
    "52": "贵州省",
    "53": "云南省",
    "54": "西藏自治区",
    "61": "陕西省",
    "62": "甘肃省",
    "63": "青海省",
    "64": "宁夏回族自治区",
    "65": "新疆维吾尔自治区",
    "71": "台湾省",
    "81": "香港特别行政区",
    "82": "澳门特别行政区",
}

PROVINCE_ORDER = list(PROVINCE_PREFIX_MAP.values()) + ["其他地区"]


class RateLimitError(Exception):
    """Raised when Heytea returns HTTP 403/429 or explicit rate-limit signals."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code


class UpstreamError(Exception):
    """Raised when Heytea returns an unexpected upstream error."""


def province_from_city_code(city_code: str) -> str:
    if city_code.startswith("156") and len(city_code) >= 5:
        return PROVINCE_PREFIX_MAP.get(city_code[3:5], "其他地区")
    return "其他地区"


def classify_product_kind(item: dict[str, Any]) -> str:
    ptype = item.get("type", 0)
    label = (item.get("label") or "").strip()
    cat = (item.get("category_name") or "").strip()
    name = (item.get("name") or "").strip()
    if ptype == 201:
        return "notice"
    if ptype == 6 or "套餐" in label or "套餐" in name:
        return "combo"
    if ptype == 1 or label == "加料":
        return "topping"
    if any(k in label or k in cat for k in ("周边", "小卡", "活动", "礼盒", "联名")):
        return "merch"
    return "drink"


@dataclass
class StaticMenuData:
    url: str
    categories: list[dict[str, Any]]
    products: dict[int, dict[str, Any]]
    fetched_at: float = field(default_factory=time.time)


class HeyteaClient:
    """Async Keep-Alive client for public Heytea GO endpoints (zero-auth)."""

    def __init__(self, cache_dir: Path) -> None:
        self.cache_dir = cache_dir
        self.static_cache_dir = cache_dir / "static_menu_cache"
        self.static_cache_dir.mkdir(parents=True, exist_ok=True)

        limits = httpx.Limits(max_connections=32, max_keepalive_connections=16, keepalive_expiry=45.0)
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(15.0, connect=8.0),
            limits=limits,
            follow_redirects=True,
        )

        # Memory caches
        self._areas_cache: tuple[float, dict[str, Any]] | None = None
        self._shops_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}
        self._static_menus: dict[str, StaticMenuData] = {}
        self._static_locks: dict[str, asyncio.Lock] = {}

    async def close(self) -> None:
        await self._client.aclose()

    async def _request_json(
        self,
        method: str,
        url: str,
        *,
        headers: dict[str, str] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        t0 = time.perf_counter()
        try:
            resp = await self._client.request(method, url, headers=headers, json=json_body)
        except httpx.HTTPError as exc:
            raise UpstreamError(f"网络请求失败: {exc}") from exc

        latency_ms = int((time.perf_counter() - t0) * 1000)
        if resp.status_code in (403, 429):
            raise RateLimitError(resp.status_code, f"触发接口限流/拦截 (HTTP {resp.status_code})")
        if resp.status_code >= 400:
            raise UpstreamError(f"接口返回 HTTP {resp.status_code}")

        try:
            payload = resp.json()
        except ValueError as exc:
            raise UpstreamError("接口返回非 JSON 内容") from exc

        return payload, latency_ms

    async def get_areas(self, force_refresh: bool = False) -> dict[str, Any]:
        now = time.time()
        if not force_refresh and self._areas_cache and (now - self._areas_cache[0]) < 3600:
            return self._areas_cache[1]

        url = f"{GO_BASE_URL}/api/service-sale/vip/openapi/area/include-country?include_country=1"
        payload, _ = await self._request_json("GET", url, headers=APP_HEADERS)
        if payload.get("code") != 0:
            raise UpstreamError(f"获取地区列表失败: {payload.get('message')}")

        countries = payload.get("data") or []
        cn = next((c for c in countries if str(c.get("code")) == "156"), None)
        if not cn:
            raise UpstreamError("未找到中国区城市列表")

        provinces_map: dict[str, list[dict[str, Any]]] = {}
        cities_flat: list[dict[str, Any]] = []

        for c in cn.get("city") or []:
            city_code = str(c.get("city_code") or "")
            city_name = (c.get("name") or "").strip()
            if not city_code or not city_name:
                continue
            prov = province_from_city_code(city_code)
            districts = [
                {"code": str(d.get("code") or ""), "name": (d.get("name") or "").strip()}
                for d in (c.get("district") or [])
                if d.get("name")
            ]
            city_obj = {
                "city_code": city_code,
                "name": city_name,
                "name_en": c.get("name_en") or "",
                "province": prov,
                "districts": districts,
            }
            provinces_map.setdefault(prov, []).append(city_obj)
            cities_flat.append(city_obj)

        provinces = []
        for pname in PROVINCE_ORDER:
            if pname in provinces_map:
                provinces.append({"name": pname, "cities": provinces_map[pname]})

        result = {
            "total_cities": len(cities_flat),
            "provinces": provinces,
            "fetched_at": int(now),
        }
        self._areas_cache = (now, result)
        return result

    async def get_city_shops(self, city_code: str, force_refresh: bool = False) -> list[dict[str, Any]]:
        now = time.time()
        cached = self._shops_cache.get(city_code)
        if not force_refresh and cached and (now - cached[0]) < 60:
            return cached[1]

        url = f"{GO_BASE_URL}/api/service-smc/grayapi/shop-list"
        body = {
            "country_code": "156",
            "city_code": city_code,
            "district_code": "",
            "user_location": "",
        }
        payload, _ = await self._request_json("POST", url, headers=APP_HEADERS, json_body=body)
        if payload.get("code") != 0:
            raise UpstreamError(f"获取城市门店失败: {payload.get('message')}")

        shops: list[dict[str, Any]] = []
        for s in payload.get("data") or []:
            sid = s.get("id")
            if sid is None:
                continue
            shops.append(
                {
                    "id": int(sid),
                    "name": (s.get("name") or f"门店 {sid}").strip(),
                    "province": (s.get("province") or province_from_city_code(city_code)).strip(),
                    "city": (s.get("city") or "").strip(),
                    "city_code": str(s.get("city_code") or city_code),
                    "district": (s.get("district") or "").strip(),
                    "address": (s.get("address") or "").strip(),
                    "is_open": bool(s.get("is_open")),
                    "can_buy": bool(s.get("can_buy")),
                    "is_enable": bool(s.get("is_enable")),
                    "expect_time": s.get("expect_time"),
                    "making_cups": s.get("making_cups_count"),
                    "making_orders": s.get("making_order_count"),
                    "shop_type": s.get("shop_type") or "",
                    "closed_label": s.get("closed_label") or "",
                    "latitude": s.get("latitude"),
                    "longitude": s.get("longitude"),
                }
            )

        self._shops_cache[city_code] = (now, shops)
        return shops

    async def get_static_menu(self, url: str) -> StaticMenuData:
        if url in self._static_menus:
            return self._static_menus[url]

        lock = self._static_locks.setdefault(url, asyncio.Lock())
        async with lock:
            if url in self._static_menus:
                return self._static_menus[url]

            key = hashlib.md5(url.encode("utf-8")).hexdigest()
            disk_path = self.static_cache_dir / f"{key}.json"
            if disk_path.exists():
                try:
                    cached_obj = json.loads(disk_path.read_text(encoding="utf-8"))
                    products = {int(k): v for k, v in cached_obj["products"].items()}
                    menu_data = StaticMenuData(
                        url=url,
                        categories=cached_obj["categories"],
                        products=products,
                    )
                    self._static_menus[url] = menu_data
                    return menu_data
                except Exception:
                    pass

            raw, _ = await self._request_json("GET", url, headers={"User-Agent": "okhttp/4.12.0"})
            categories: list[dict[str, Any]] = []
            products: dict[int, dict[str, Any]] = {}

            for cat in raw.get("categories") or []:
                cat_id = int(cat.get("id") or 0)
                cat_name = (cat.get("name") or "").strip()
                cat_pids: list[int] = []
                for p in cat.get("products") or []:
                    pid = p.get("id")
                    if pid is None:
                        continue
                    pid_int = int(pid)
                    cat_pids.append(pid_int)
                    images = p.get("images") or []
                    img_url = images[0].get("url", "") if images and isinstance(images[0], dict) else ""
                    item = {
                        "id": pid_int,
                        "name": (p.get("name") or f"商品 {pid_int}").strip(),
                        "category_id": cat_id,
                        "category_name": cat_name,
                        "label": (p.get("label") or "").strip(),
                        "type": int(p.get("type") or 0),
                        "price": str(p.get("price") or ""),
                        "intro": (p.get("intro") or "").strip(),
                        "hidden_in_menu": bool(p.get("hidden_in_menu")),
                        "is_sold_out_forever": int(p.get("is_sold_out_forever") or 0),
                        "image": img_url,
                    }
                    item["kind"] = classify_product_kind(item)
                    if pid_int not in products:
                        products[pid_int] = item
                categories.append({"id": cat_id, "name": cat_name, "product_ids": cat_pids})

            menu_data = StaticMenuData(url=url, categories=categories, products=products)
            self._static_menus[url] = menu_data

            try:
                disk_path.write_text(
                    json.dumps(
                        {
                            "url": url,
                            "categories": categories,
                            "products": {str(k): v for k, v in products.items()},
                        },
                        ensure_ascii=False,
                    ),
                    encoding="utf-8",
                )
            except OSError:
                pass

            return menu_data

    async def get_shop_dynamic_menu(self, shop_id: int) -> dict[str, Any]:
        url = f"{GO_BASE_URL}/api/service-menu/grayapi/dynamic/menu/shop?shopId={shop_id}"
        payload, latency_ms = await self._request_json(
            "POST",
            url,
            headers=APP_HEADERS,
            json_body={"shopId": int(shop_id)},
        )
        if payload.get("code") != 0:
            raise UpstreamError(f"获取门店 {shop_id} 菜单失败: {payload.get('message')}")

        data = payload.get("data") or {}
        dyn = data.get("dynamic_menu") or {}
        raw_products = dyn.get("products") or {}
        products: dict[int, dict[str, Any]] = {}
        for k, v in raw_products.items():
            try:
                pid = int(k)
            except (TypeError, ValueError):
                continue
            if isinstance(v, dict):
                products[pid] = {
                    "id": pid,
                    "is_enable": bool(v.get("is_enable")),
                    "product_tags": v.get("product_tags") or [],
                }

        return {
            "shop_id": int(shop_id),
            "timestamp": data.get("timestamp"),
            "version": dyn.get("version"),
            "static_menu_url": data.get("static_menu") or "",
            "products": products,
            "latency_ms": latency_ms,
        }

    async def get_shop_full_menu(self, shop_id: int) -> dict[str, Any]:
        dyn = await self.get_shop_dynamic_menu(shop_id)
        static_url = dyn["static_menu_url"]
        static_data = await self.get_static_menu(static_url) if static_url else StaticMenuData("", [], {})

        dyn_products = dyn["products"]
        items_by_id: dict[int, dict[str, Any]] = {}

        # Merge dynamic status onto static items
        for pid, st_item in static_data.products.items():
            d_info = dyn_products.get(pid)
            if d_info is None:
                status = "unlisted"
                is_enable = False
                tags = []
            elif d_info["is_enable"]:
                status = "available"
                is_enable = True
                tags = [t.get("name") for t in d_info.get("product_tags") or [] if isinstance(t, dict) and t.get("name")]
            else:
                status = "sold_out"
                is_enable = False
                tags = [t.get("name") for t in d_info.get("product_tags") or [] if isinstance(t, dict) and t.get("name")]

            merged = {
                **st_item,
                "status": status,
                "is_enable": is_enable,
                "in_dynamic": d_info is not None,
                "tags": tags,
            }
            items_by_id[pid] = merged

        # Include dynamic-only items if any exist outside static catalog
        for pid, d_info in dyn_products.items():
            if pid not in items_by_id:
                items_by_id[pid] = {
                    "id": pid,
                    "name": f"未命名商品 #{pid}",
                    "category_id": 0,
                    "category_name": "其他",
                    "label": "",
                    "type": 0,
                    "kind": "drink",
                    "price": "",
                    "intro": "",
                    "hidden_in_menu": False,
                    "is_sold_out_forever": 0,
                    "image": "",
                    "status": "available" if d_info["is_enable"] else "sold_out",
                    "is_enable": bool(d_info["is_enable"]),
                    "in_dynamic": True,
                    "tags": [],
                }

        categories_out: list[dict[str, Any]] = []
        seen_in_cats: set[int] = set()
        for cat in static_data.categories:
            cat_items = []
            for pid in cat["product_ids"]:
                item = items_by_id.get(pid)
                if item and item["in_dynamic"] and item["kind"] != "notice":
                    cat_items.append(item)
                    seen_in_cats.add(pid)
            if cat_items:
                categories_out.append({"id": cat["id"], "name": cat["name"], "items": cat_items})

        extra_items = [
            it for pid, it in items_by_id.items() if pid not in seen_in_cats and it["in_dynamic"] and it["kind"] != "notice"
        ]
        if extra_items:
            categories_out.append({"id": 0, "name": "其他", "items": extra_items})

        return {
            "shop_id": int(shop_id),
            "timestamp": dyn["timestamp"],
            "version": dyn["version"],
            "latency_ms": dyn["latency_ms"],
            "static_menu_url": static_url,
            "categories": categories_out,
            "items": [it for it in items_by_id.values() if it["in_dynamic"] and it["kind"] != "notice"],
            "all_items_map": items_by_id,
        }

    async def get_product_dynamic_detail(self, shop_id: int, product_id: int) -> dict[str, Any]:
        url = f"{GO_BASE_URL}/api/service-product-bff/grayapi/bff/mini/dynamic/product-info"
        body = {
            "shopId": int(shop_id),
            "productId": int(product_id),
            "productDetailActivity": {
                "freightAmount": 0,
                "shopBusinessIs": 0,
                "shopId": str(shop_id),
                "takeawayIs": 0,
                "spellOrderIs": 0,
                "isStudentMember": False,
                "level": 0,
                "productId": str(product_id),
                "scene": "1027",
            },
        }
        payload, latency_ms = await self._request_json("POST", url, headers=WEAPP_HEADERS, json_body=body)
        if payload.get("code") != 0:
            raise UpstreamError(f"获取商品详情失败: {payload.get('message')}")

        products = (payload.get("data") or {}).get("productInfo", {}).get("products") or []
        p0 = products[0] if products else {}
        skus_raw = p0.get("skus") or {}
        skus_summary = []
        for sku_id, sku_val in skus_raw.items():
            if not isinstance(sku_val, dict):
                continue
            skus_summary.append(
                {
                    "sku_id": str(sku_id),
                    "is_enable": bool(sku_val.get("is_enable")),
                    "limit": sku_val.get("limit"),
                }
            )

        return {
            "shop_id": int(shop_id),
            "product_id": int(product_id),
            "latency_ms": latency_ms,
            "skus": skus_summary,
            "tags": p0.get("product_tags") or [],
            "hot_review_tags": p0.get("hot_review_tags") or [],
        }
