from __future__ import annotations

import asyncio
import json
import random
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from heytea_client import HeyteaClient, RateLimitError, UpstreamError


def now_str() -> str:
    return datetime.now().strftime("%H:%M:%S")


def now_full_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def normalize_keywords(raw: list[str] | str | None) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, str):
        parts = raw.replace("，", ",").replace("；", ",").replace(";", ",").split(",")
        out: list[str] = []
        for p in parts:
            for sub in p.strip().split():
                if sub.strip():
                    out.append(sub.strip())
        return list(dict.fromkeys(out))
    return list(dict.fromkeys([str(x).strip() for x in raw if str(x).strip()]))


def match_menu_items(
    items: list[dict[str, Any]],
    *,
    product_ids: list[int] | None = None,
    keywords: list[str] | None = None,
    exclude_keywords: list[str] | None = None,
    match_all: bool = False,
    kind_filter: str = "all",
) -> list[dict[str, Any]]:
    pid_set = {int(x) for x in (product_ids or [])}
    kws = [k.lower() for k in (keywords or []) if k.strip()]
    ex_kws = [k.lower() for k in (exclude_keywords or []) if k.strip()]

    matched: list[dict[str, Any]] = []
    for item in items:
        pid = int(item["id"])
        kind = item.get("kind", "drink")

        if pid in pid_set:
            matched.append(item)
            continue

        # Skip informational rows unless explicitly requested by ID
        if kind == "notice":
            continue

        if kind_filter != "all" and kind != kind_filter:
            continue

        haystack = " ".join(
            [
                str(item.get("name") or ""),
                str(item.get("label") or ""),
                str(item.get("category_name") or ""),
            ]
        ).lower()

        if ex_kws and any(ex in haystack for ex in ex_kws):
            continue

        if kws:
            hit = all(k in haystack for k in kws) if match_all else any(k in haystack for k in kws)
            if hit:
                matched.append(item)
        elif kind_filter != "all" and not pid_set:
            # Allow browsing all combos or all merch across a city without typing keywords
            matched.append(item)

    # Sort available first, then merch/combo, then id
    matched.sort(key=lambda x: (0 if x.get("is_enable") else 1, x.get("name", ""), x["id"]))
    return matched


class EventBus:
    """Simple async pub/sub broadcaster for Server-Sent Events."""

    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue[dict[str, Any]]] = set()

    def subscribe(self) -> asyncio.Queue[dict[str, Any]]:
        q: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=200)
        self._subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[dict[str, Any]]) -> None:
        self._subscribers.discard(q)

    def publish(self, event_type: str, data: Any) -> None:
        msg = {"type": event_type, "data": data, "ts": time.time()}
        dead: list[asyncio.Queue[dict[str, Any]]] = []
        for q in list(self._subscribers):
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                try:
                    q.get_nowait()
                    q.put_nowait(msg)
                except Exception:
                    dead.append(q)
        for q in dead:
            self._subscribers.discard(q)


class WatchManager:
    """Manages one or more targeted store/product monitoring tasks (1s - 3600s)."""

    def __init__(self, client: HeyteaClient, bus: EventBus, data_dir: Path) -> None:
        self.client = client
        self.bus = bus
        self.store_path = data_dir / "tasks.json"
        self.tasks: dict[str, dict[str, Any]] = {}
        self.events: list[dict[str, Any]] = []
        self._runners: dict[str, asyncio.Task[Any]] = {}
        self._wake_events: dict[str, asyncio.Event] = {}
        self._load()

    def _load(self) -> None:
        if not self.store_path.exists():
            return
        try:
            saved = json.loads(self.store_path.read_text(encoding="utf-8"))
            for t in saved.get("tasks") or []:
                tid = str(t.get("id") or uuid.uuid4().hex[:8])
                # On fresh app launch, keep tasks paused until user starts them
                t["id"] = tid
                t["enabled"] = False
                t["backoff_sec"] = 0
                t["last_error"] = None
                t.setdefault("shop_states", {})
                t.setdefault("check_count", 0)
                t.setdefault("error_count", 0)
                t.setdefault("interval_sec", 30.0)
                t.setdefault("product_ids", [])
                t.setdefault("product_names", {})
                t.setdefault("keywords", [])
                t.setdefault("exclude_keywords", [])
                t.setdefault("match_all", False)
                self.tasks[tid] = t
            self.events = (saved.get("events") or [])[:150]
        except Exception:
            pass

    def _save(self) -> None:
        try:
            self.store_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "tasks": list(self.tasks.values()),
                "events": self.events[:150],
            }
            self.store_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        except OSError:
            pass

    def list_tasks(self) -> list[dict[str, Any]]:
        return sorted(self.tasks.values(), key=lambda t: t.get("created_at", ""), reverse=True)

    def get_events(self, limit: int = 100) -> list[dict[str, Any]]:
        return self.events[:limit]

    def clear_events(self) -> None:
        self.events = []
        self._save()
        self.bus.publish("events_cleared", {})

    def create_task(self, payload: dict[str, Any]) -> dict[str, Any]:
        shops = payload.get("shops") or []
        if not shops:
            raise ValueError("请至少选择一家门店")

        product_ids = [int(x) for x in (payload.get("product_ids") or [])]
        keywords = normalize_keywords(payload.get("keywords"))
        exclude_keywords = normalize_keywords(payload.get("exclude_keywords"))
        if not product_ids and not keywords:
            raise ValueError("请至少选择一个商品或输入一个关键词")

        interval_sec = float(payload.get("interval_sec", 30.0))
        interval_sec = max(1.0, min(3600.0, interval_sec))

        product_names = {str(k): str(v) for k, v in (payload.get("product_names") or {}).items()}

        name = (payload.get("name") or "").strip()
        if not name:
            shop_part = shops[0]["name"] if len(shops) == 1 else f"{shops[0]['name']} 等{len(shops)}家"
            target_parts = list(product_names.values())[:2] + keywords[:2]
            target_part = " / ".join(target_parts) if target_parts else f"商品ID:{','.join(map(str, product_ids[:2]))}"
            name = f"{shop_part} · {target_part}"

        tid = uuid.uuid4().hex[:8]
        task: dict[str, Any] = {
            "id": tid,
            "name": name,
            "enabled": bool(payload.get("enabled", True)),
            "interval_sec": interval_sec,
            "shops": [
                {
                    "id": int(s["id"]),
                    "name": str(s.get("name") or f"门店 {s['id']}"),
                    "city": str(s.get("city") or ""),
                    "city_code": str(s.get("city_code") or ""),
                    "district": str(s.get("district") or ""),
                    "address": str(s.get("address") or ""),
                }
                for s in shops
            ],
            "product_ids": product_ids,
            "product_names": product_names,
            "keywords": keywords,
            "exclude_keywords": exclude_keywords,
            "match_all": bool(payload.get("match_all", False)),
            "backoff_sec": 0,
            "check_count": 0,
            "error_count": 0,
            "last_check_at": None,
            "last_error": None,
            "shop_states": {},
            "created_at": now_full_str(),
        }
        self.tasks[tid] = task
        self._save()

        if task["enabled"]:
            self._ensure_runner(tid)
        self.bus.publish("task_update", task)
        return task

    def update_task(self, task_id: str, patch: dict[str, Any]) -> dict[str, Any]:
        task = self.tasks.get(task_id)
        if not task:
            raise KeyError("任务不存在")

        if "name" in patch and patch["name"] is not None:
            nm = str(patch["name"]).strip()
            if nm:
                task["name"] = nm
        if "interval_sec" in patch and patch["interval_sec"] is not None:
            task["interval_sec"] = max(1.0, min(3600.0, float(patch["interval_sec"])))
        if "keywords" in patch and patch["keywords"] is not None:
            task["keywords"] = normalize_keywords(patch["keywords"])
        if "exclude_keywords" in patch and patch["exclude_keywords"] is not None:
            task["exclude_keywords"] = normalize_keywords(patch["exclude_keywords"])
        if "product_ids" in patch and patch["product_ids"] is not None:
            task["product_ids"] = [int(x) for x in patch["product_ids"]]
        if "product_names" in patch and patch["product_names"] is not None:
            task["product_names"] = {str(k): str(v) for k, v in patch["product_names"].items()}
        if "match_all" in patch and patch["match_all"] is not None:
            task["match_all"] = bool(patch["match_all"])
        if "shops" in patch and patch["shops"]:
            task["shops"] = [
                {
                    "id": int(s["id"]),
                    "name": str(s.get("name") or f"门店 {s['id']}"),
                    "city": str(s.get("city") or ""),
                    "city_code": str(s.get("city_code") or ""),
                    "district": str(s.get("district") or ""),
                    "address": str(s.get("address") or ""),
                }
                for s in patch["shops"]
            ]

        if "enabled" in patch and patch["enabled"] is not None:
            new_enabled = bool(patch["enabled"])
            task["enabled"] = new_enabled
            if new_enabled:
                task["backoff_sec"] = 0
                task["last_error"] = None
                self._ensure_runner(task_id)
            else:
                self._stop_runner(task_id)
        elif task["enabled"]:
            self._wake(task_id)

        self._save()
        self.bus.publish("task_update", task)
        return task

    def delete_task(self, task_id: str) -> None:
        self._stop_runner(task_id)
        self.tasks.pop(task_id, None)
        self._save()
        self.bus.publish("task_deleted", {"id": task_id})

    async def check_now(self, task_id: str) -> dict[str, Any]:
        task = self.tasks.get(task_id)
        if not task:
            raise KeyError("任务不存在")
        await self._poll_once(task)
        return task

    async def shutdown(self) -> None:
        for tid in list(self._runners.keys()):
            self._stop_runner(tid)
        self._save()

    def _wake(self, task_id: str) -> None:
        ev = self._wake_events.get(task_id)
        if ev:
            ev.set()

    def _ensure_runner(self, task_id: str) -> None:
        existing = self._runners.get(task_id)
        if existing and not existing.done():
            self._wake(task_id)
            return
        wake_ev = asyncio.Event()
        self._wake_events[task_id] = wake_ev
        self._runners[task_id] = asyncio.create_task(self._run_loop(task_id, wake_ev))

    def _stop_runner(self, task_id: str) -> None:
        runner = self._runners.pop(task_id, None)
        self._wake_events.pop(task_id, None)
        if runner and not runner.done():
            runner.cancel()

    async def _run_loop(self, task_id: str, wake_ev: asyncio.Event) -> None:
        try:
            while True:
                task = self.tasks.get(task_id)
                if not task or not task.get("enabled"):
                    break

                await self._poll_once(task)

                task = self.tasks.get(task_id)
                if not task or not task.get("enabled"):
                    break

                wait_sec = float(task.get("backoff_sec") or 0) or float(task.get("interval_sec", 30.0))
                wait_sec = max(1.0, wait_sec)
                wake_ev.clear()
                try:
                    await asyncio.wait_for(wake_ev.wait(), timeout=wait_sec)
                except asyncio.TimeoutError:
                    pass
        except asyncio.CancelledError:
            pass

    def _record_event(
        self,
        *,
        task: dict[str, Any],
        shop: dict[str, Any],
        kind: str,
        summary: str,
        items: list[dict[str, Any]] | None = None,
    ) -> None:
        ev = {
            "id": uuid.uuid4().hex[:10],
            "time": now_full_str(),
            "short_time": now_str(),
            "task_id": task["id"],
            "task_name": task["name"],
            "shop_id": shop["id"],
            "shop_name": shop["name"],
            "kind": kind,  # restocked | sold_out | listed_sold_out | error
            "summary": summary,
            "items": [
                {
                    "id": it["id"],
                    "name": it["name"],
                    "price": it.get("price", ""),
                    "label": it.get("label", ""),
                    "is_enable": bool(it.get("is_enable")),
                }
                for it in (items or [])[:8]
            ],
        }
        self.events.insert(0, ev)
        if len(self.events) > 150:
            self.events = self.events[:150]
        self.bus.publish("watch_event", ev)

    async def _poll_once(self, task: dict[str, Any]) -> None:
        shops = list(task.get("shops") or [])
        if not shops:
            return

        sem = asyncio.Semaphore(min(4, len(shops)))
        rate_limited = False
        had_error: str | None = None
        events_added = False

        async def check_one(shop: dict[str, Any]) -> None:
            nonlocal rate_limited, had_error, events_added
            sid = int(shop["id"])
            sid_key = str(sid)
            prev = task["shop_states"].get(sid_key)

            async with sem:
                try:
                    full = await self.client.get_shop_full_menu(sid)
                except RateLimitError as exc:
                    rate_limited = True
                    had_error = str(exc)
                    task["shop_states"][sid_key] = {
                        **(prev or {}),
                        "shop_id": sid,
                        "shop_name": shop["name"],
                        "status": prev["status"] if prev else "error",
                        "error": str(exc),
                        "updated_at": now_str(),
                    }
                    return
                except UpstreamError as exc:
                    had_error = str(exc)
                    task["shop_states"][sid_key] = {
                        **(prev or {}),
                        "shop_id": sid,
                        "shop_name": shop["name"],
                        "status": prev["status"] if prev else "error",
                        "error": str(exc),
                        "updated_at": now_str(),
                    }
                    return

            matched = match_menu_items(
                full["items"],
                product_ids=task.get("product_ids"),
                keywords=task.get("keywords"),
                exclude_keywords=task.get("exclude_keywords"),
                match_all=bool(task.get("match_all")),
                kind_filter="all",
            )

            avail_items = [m for m in matched if m.get("is_enable")]
            sold_items = [m for m in matched if not m.get("is_enable")]

            if avail_items:
                new_status = "available"
            elif sold_items:
                new_status = "sold_out"
            else:
                new_status = "unlisted"

            new_avail_ids = {int(m["id"]) for m in avail_items}
            prev_status = prev.get("status") if prev else None
            prev_avail_ids = set(prev.get("available_ids") or []) if prev else set()

            compact_items = [
                {
                    "id": m["id"],
                    "name": m["name"],
                    "price": m.get("price", ""),
                    "label": m.get("label", ""),
                    "category_name": m.get("category_name", ""),
                    "kind": m.get("kind", "drink"),
                    "is_enable": bool(m.get("is_enable")),
                    "status": m.get("status", "sold_out"),
                }
                for m in matched
            ]

            task["shop_states"][sid_key] = {
                "shop_id": sid,
                "shop_name": shop["name"],
                "status": new_status,
                "available_count": len(avail_items),
                "sold_out_count": len(sold_items),
                "available_ids": sorted(new_avail_ids),
                "matched_items": compact_items,
                "latency_ms": full["latency_ms"],
                "menu_version": full["version"],
                "updated_at": now_str(),
                "error": None,
            }

            # Detect meaningful transitions after baseline check
            if prev is not None and prev_status != "error":
                newly_available = [m for m in avail_items if int(m["id"]) not in prev_avail_ids]
                if newly_available:
                    names = "、".join(m["name"] for m in newly_available[:4])
                    origin = "未上架" if prev_status == "unlisted" else "已售罄"
                    self._record_event(
                        task=task,
                        shop=shop,
                        kind="restocked",
                        summary=f"重新上架/补货：{names}（原状态：{origin}）",
                        items=newly_available,
                    )
                    events_added = True
                elif prev_status == "available" and new_status in ("sold_out", "unlisted"):
                    desc = "已售罄" if new_status == "sold_out" else "已下架"
                    self._record_event(
                        task=task,
                        shop=shop,
                        kind="sold_out",
                        summary=f"目标商品变为{desc}",
                        items=sold_items,
                    )
                    events_added = True
                elif prev_status == "unlisted" and new_status == "sold_out":
                    names = "、".join(m["name"] for m in sold_items[:4])
                    self._record_event(
                        task=task,
                        shop=shop,
                        kind="listed_sold_out",
                        summary=f"商品已出现但暂为售罄：{names}",
                        items=sold_items,
                    )
                    events_added = True

        await asyncio.gather(*(check_one(s) for s in shops))

        task["check_count"] = int(task.get("check_count", 0)) + 1
        task["last_check_at"] = now_str()

        if rate_limited:
            prev_backoff = float(task.get("backoff_sec") or 0)
            base = max(10.0, float(task.get("interval_sec", 30.0)) * 2)
            task["backoff_sec"] = min(300.0, prev_backoff * 2 if prev_backoff > 0 else base)
            task["error_count"] = int(task.get("error_count", 0)) + 1
            task["last_error"] = had_error
            self._record_event(
                task=task,
                shop=shops[0],
                kind="error",
                summary=f"{had_error}，已自动降速至 {int(task['backoff_sec'])} 秒/次",
            )
            events_added = True
        elif had_error:
            task["error_count"] = int(task.get("error_count", 0)) + 1
            task["last_error"] = had_error
        else:
            task["backoff_sec"] = 0
            task["last_error"] = None

        if events_added or task["check_count"] % 10 == 1:
            self._save()

        self.bus.publish("task_update", task)


class CityScanManager:
    """City-wide stock scanner with live streaming progress and optional low-frequency auto-repeat."""

    def __init__(self, client: HeyteaClient, bus: EventBus) -> None:
        self.client = client
        self.bus = bus
        self._runner: asyncio.Task[Any] | None = None
        self._state: dict[str, Any] = {
            "scan_id": None,
            "status": "idle",  # idle | running | completed | stopped | error
            "config": None,
            "total": 0,
            "scanned": 0,
            "available_shops": 0,
            "sold_out_shops": 0,
            "error_count": 0,
            "rate_limited": False,
            "started_at": None,
            "finished_at": None,
            "elapsed_sec": 0.0,
            "next_run_at": None,
            "auto_repeat_sec": 0,
            "message": "",
            "results": [],
        }

    def get_state(self) -> dict[str, Any]:
        return self._state

    async def start_scan(self, config: dict[str, Any]) -> dict[str, Any]:
        city_code = str(config.get("city_code") or "").strip()
        if not city_code:
            raise ValueError("请选择目标城市")

        keywords = normalize_keywords(config.get("keywords"))
        product_ids = [int(x) for x in (config.get("product_ids") or [])]
        kind_filter = str(config.get("kind_filter") or "all")
        if not keywords and not product_ids and kind_filter == "all":
            raise ValueError("请输入商品关键词、选择商品，或指定“套餐/周边”分类筛选")

        await self.stop_scan()

        concurrency = max(1, min(8, int(config.get("concurrency", 4))))
        auto_repeat_sec = max(0, int(config.get("auto_repeat_sec", 0)))
        if 0 < auto_repeat_sec < 60:
            auto_repeat_sec = 60  # Guard against accidental city-wide spam

        clean_cfg = {
            "province": str(config.get("province") or ""),
            "city_code": city_code,
            "city_name": str(config.get("city_name") or city_code),
            "districts": [str(d).strip() for d in (config.get("districts") or []) if str(d).strip()],
            "only_open": bool(config.get("only_open", True)),
            "keywords": keywords,
            "exclude_keywords": normalize_keywords(config.get("exclude_keywords")),
            "product_ids": product_ids,
            "match_all": bool(config.get("match_all", False)),
            "kind_filter": kind_filter,
            "concurrency": concurrency,
            "auto_repeat_sec": auto_repeat_sec,
        }

        scan_id = uuid.uuid4().hex[:8]
        self._state = {
            "scan_id": scan_id,
            "status": "running",
            "config": clean_cfg,
            "total": 0,
            "scanned": 0,
            "available_shops": 0,
            "sold_out_shops": 0,
            "error_count": 0,
            "rate_limited": False,
            "started_at": now_full_str(),
            "finished_at": None,
            "elapsed_sec": 0.0,
            "next_run_at": None,
            "auto_repeat_sec": auto_repeat_sec,
            "message": "正在拉取城市最新门店列表...",
            "results": [],
        }
        self.bus.publish("scan_progress", self._progress_snapshot())
        self._runner = asyncio.create_task(self._run_scan_loop(scan_id, clean_cfg))
        return self._state

    async def stop_scan(self) -> dict[str, Any]:
        if self._runner and not self._runner.done():
            self._runner.cancel()
            try:
                await self._runner
            except asyncio.CancelledError:
                pass
        self._runner = None
        if self._state["status"] == "running" or self._state.get("next_run_at"):
            self._state["status"] = "stopped"
            self._state["next_run_at"] = None
            self._state["auto_repeat_sec"] = 0
            self._state["finished_at"] = now_full_str()
            self._state["message"] = f"已手动停止（已扫描 {self._state['scanned']}/{self._state['total']} 家门店）"
            self.bus.publish("scan_done", self._progress_snapshot())
        return self._state

    def _progress_snapshot(self) -> dict[str, Any]:
        return {k: v for k, v in self._state.items() if k != "results"}

    async def _run_scan_loop(self, scan_id: str, cfg: dict[str, Any]) -> None:
        try:
            while True:
                await self._execute_single_scan(scan_id, cfg)
                repeat = int(cfg.get("auto_repeat_sec") or 0)
                if repeat <= 0 or self._state["status"] not in ("completed",):
                    break
                next_ts = time.time() + repeat
                self._state["next_run_at"] = datetime.fromtimestamp(next_ts).strftime("%H:%M:%S")
                self._state["message"] = f"本轮完成，将于 {self._state['next_run_at']} 自动复扫"
                self.bus.publish("scan_done", self._progress_snapshot())
                await asyncio.sleep(repeat)
                # Reset for next round
                self._state["status"] = "running"
                self._state["scanned"] = 0
                self._state["available_shops"] = 0
                self._state["sold_out_shops"] = 0
                self._state["error_count"] = 0
                self._state["rate_limited"] = False
                self._state["started_at"] = now_full_str()
                self._state["finished_at"] = None
                self._state["next_run_at"] = None
                self._state["results"] = []
                self._state["message"] = "开始新一轮全城复扫..."
                self.bus.publish("scan_reset", self._progress_snapshot())
        except asyncio.CancelledError:
            raise

    async def _execute_single_scan(self, scan_id: str, cfg: dict[str, Any]) -> None:
        t0 = time.perf_counter()
        try:
            all_shops = await self.client.get_city_shops(cfg["city_code"], force_refresh=True)
        except Exception as exc:
            self._state["status"] = "error"
            self._state["finished_at"] = now_full_str()
            self._state["message"] = f"获取门店列表失败: {exc}"
            self.bus.publish("scan_done", self._progress_snapshot())
            return

        districts = set(cfg["districts"])
        target_shops = []
        for s in all_shops:
            if districts and s.get("district") not in districts:
                continue
            if cfg["only_open"] and not s.get("is_open"):
                continue
            target_shops.append(s)

        self._state["total"] = len(target_shops)
        self._state["message"] = f"共 {len(target_shops)} 家目标门店（全市共 {len(all_shops)} 家），开始扫描..."
        self.bus.publish("scan_progress", self._progress_snapshot())

        if not target_shops:
            self._state["status"] = "completed"
            self._state["finished_at"] = now_full_str()
            self._state["message"] = "所选范围内暂无符合条件的营业门店"
            self.bus.publish("scan_done", self._progress_snapshot())
            return

        sem = asyncio.Semaphore(cfg["concurrency"])
        consecutive_rl = 0
        abort_rl = False

        async def scan_one(shop: dict[str, Any]) -> None:
            nonlocal consecutive_rl, abort_rl
            if abort_rl:
                return

            async with sem:
                if abort_rl:
                    return
                await asyncio.sleep(random.uniform(0.03, 0.09))
                try:
                    full = await self.client.get_shop_full_menu(shop["id"])
                    consecutive_rl = 0
                except RateLimitError:
                    consecutive_rl += 1
                    self._state["rate_limited"] = True
                    # Single brief retry after cool-down
                    await asyncio.sleep(2.5)
                    try:
                        full = await self.client.get_shop_full_menu(shop["id"])
                        consecutive_rl = 0
                    except Exception:
                        self._state["error_count"] += 1
                        self._state["scanned"] += 1
                        self._state["elapsed_sec"] = round(time.perf_counter() - t0, 1)
                        if consecutive_rl >= 4:
                            abort_rl = True
                        self.bus.publish("scan_progress", self._progress_snapshot())
                        return
                except Exception:
                    self._state["error_count"] += 1
                    self._state["scanned"] += 1
                    self._state["elapsed_sec"] = round(time.perf_counter() - t0, 1)
                    self.bus.publish("scan_progress", self._progress_snapshot())
                    return

            matched = match_menu_items(
                full["items"],
                product_ids=cfg["product_ids"],
                keywords=cfg["keywords"],
                exclude_keywords=cfg["exclude_keywords"],
                match_all=cfg["match_all"],
                kind_filter=cfg["kind_filter"],
            )

            self._state["scanned"] += 1
            self._state["elapsed_sec"] = round(time.perf_counter() - t0, 1)

            if matched:
                avail_items = [m for m in matched if m.get("is_enable")]
                sold_items = [m for m in matched if not m.get("is_enable")]
                has_avail = len(avail_items) > 0
                if has_avail:
                    self._state["available_shops"] += 1
                else:
                    self._state["sold_out_shops"] += 1

                row = {
                    "shop_id": shop["id"],
                    "shop_name": shop["name"],
                    "city": shop["city"] or cfg["city_name"],
                    "city_code": shop["city_code"],
                    "district": shop["district"],
                    "address": shop["address"],
                    "is_open": shop["is_open"],
                    "expect_time": shop.get("expect_time"),
                    "making_cups": shop.get("making_cups"),
                    "status": "available" if has_avail else "sold_out",
                    "available_count": len(avail_items),
                    "sold_out_count": len(sold_items),
                    "matched_items": [
                        {
                            "id": m["id"],
                            "name": m["name"],
                            "price": m.get("price", ""),
                            "label": m.get("label", ""),
                            "category_name": m.get("category_name", ""),
                            "kind": m.get("kind", "drink"),
                            "is_enable": bool(m.get("is_enable")),
                        }
                        for m in matched
                    ],
                }
                self._state["results"].append(row)
                self.bus.publish("scan_result", {"row": row, "progress": self._progress_snapshot()})
            elif self._state["scanned"] % 3 == 0 or self._state["scanned"] == self._state["total"]:
                self.bus.publish("scan_progress", self._progress_snapshot())

        await asyncio.gather(*(scan_one(s) for s in target_shops))

        # Sort final results: available first, then district, then expect_time
        self._state["results"].sort(
            key=lambda r: (
                0 if r["status"] == "available" else 1,
                r.get("district") or "",
                r.get("expect_time") if r.get("expect_time") is not None else 999,
            )
        )
        self._state["elapsed_sec"] = round(time.perf_counter() - t0, 1)
        self._state["finished_at"] = now_full_str()
        if abort_rl:
            self._state["status"] = "error"
            self._state["message"] = (
                f"多次触发接口限流已自动中止（已扫 {self._state['scanned']}/{self._state['total']}，请稍后降低并发重试）"
            )
        else:
            self._state["status"] = "completed"
            self._state["message"] = (
                f"扫描完成，用时 {self._state['elapsed_sec']}s："
                f"{self._state['available_shops']} 家有货，{self._state['sold_out_shops']} 家售罄"
            )
        self.bus.publish("scan_done", self._progress_snapshot())
