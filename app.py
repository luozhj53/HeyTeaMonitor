from __future__ import annotations

import asyncio
import csv
import io
import json
import os
import platform
import signal
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from heytea_client import HeyteaClient, RateLimitError, UpstreamError
from monitor_engine import CityScanManager, EventBus, WatchManager

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
STATIC_DIR = BASE_DIR / "static"
DATA_DIR.mkdir(parents=True, exist_ok=True)

client: HeyteaClient
bus: EventBus
watch_mgr: WatchManager
scan_mgr: CityScanManager


@asynccontextmanager
async def lifespan(_: FastAPI):
    global client, bus, watch_mgr, scan_mgr
    client = HeyteaClient(DATA_DIR)
    bus = EventBus()
    watch_mgr = WatchManager(client, bus, DATA_DIR)
    scan_mgr = CityScanManager(client, bus)
    try:
        yield
    finally:
        await scan_mgr.stop_scan()
        await watch_mgr.shutdown()
        await client.close()


app = FastAPI(title="喜茶门店库存监控", version="1.0.0", lifespan=lifespan)


class ShopRefModel(BaseModel):
    id: int
    name: str
    city: str = ""
    city_code: str = ""
    district: str = ""
    address: str = ""


class CreateTaskRequest(BaseModel):
    name: str = ""
    enabled: bool = True
    interval_sec: float = Field(default=30.0, ge=1.0, le=3600.0)
    shops: list[ShopRefModel]
    product_ids: list[int] = Field(default_factory=list)
    product_names: dict[str, str] = Field(default_factory=dict)
    keywords: list[str] | str = Field(default_factory=list)
    exclude_keywords: list[str] | str = Field(default_factory=list)
    match_all: bool = False


class PatchTaskRequest(BaseModel):
    name: str | None = None
    enabled: bool | None = None
    interval_sec: float | None = Field(default=None, ge=1.0, le=3600.0)
    shops: list[ShopRefModel] | None = None
    product_ids: list[int] | None = None
    product_names: dict[str, str] | None = None
    keywords: list[str] | str | None = None
    exclude_keywords: list[str] | str | None = None
    match_all: bool | None = None


class StartScanRequest(BaseModel):
    province: str = ""
    city_code: str
    city_name: str = ""
    districts: list[str] = Field(default_factory=list)
    only_open: bool = True
    keywords: list[str] | str = Field(default_factory=list)
    exclude_keywords: list[str] | str = Field(default_factory=list)
    product_ids: list[int] = Field(default_factory=list)
    match_all: bool = False
    kind_filter: str = "all"
    concurrency: int = Field(default=4, ge=1, le=8)
    auto_repeat_sec: int = Field(default=0, ge=0, le=3600)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    listen_host = os.environ.get("HEYTEA_LISTEN_HOST", "127.0.0.1")
    listen_port = os.environ.get("HEYTEA_LISTEN_PORT", "18765")
    lan_ip = os.environ.get("HEYTEA_LAN_IP", "")
    lan_mode = listen_host == "0.0.0.0"
    mobile_url = f"http://{lan_ip}:{listen_port}/mobile/" if (lan_mode and lan_ip) else None
    return {
        "ok": True,
        "service": "heytea-monitor",
        "version": "1.1.0",
        "pid": os.getpid(),
        "platform": platform.system(),
        "lan_mode": lan_mode,
        "mobile_url": mobile_url,
    }


@app.get("/api/areas")
async def get_areas(refresh: bool = False) -> dict[str, Any]:
    try:
        return await client.get_areas(force_refresh=refresh)
    except (RateLimitError, UpstreamError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/shops")
async def get_shops(city_code: str = Query(...), refresh: bool = False) -> dict[str, Any]:
    try:
        shops = await client.get_city_shops(city_code, force_refresh=refresh)
        return {"city_code": city_code, "count": len(shops), "shops": shops}
    except (RateLimitError, UpstreamError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/shops/{shop_id}/menu")
async def get_shop_menu(shop_id: int) -> dict[str, Any]:
    try:
        menu = await client.get_shop_full_menu(shop_id)
        return {
            "shop_id": menu["shop_id"],
            "timestamp": menu["timestamp"],
            "version": menu["version"],
            "latency_ms": menu["latency_ms"],
            "categories": menu["categories"],
            "total_items": len(menu["items"]),
        }
    except RateLimitError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except UpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/shops/{shop_id}/products/{product_id}")
async def get_product_detail(shop_id: int, product_id: int) -> dict[str, Any]:
    try:
        return await client.get_product_dynamic_detail(shop_id, product_id)
    except RateLimitError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except UpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/tasks")
async def list_tasks() -> dict[str, Any]:
    return {
        "tasks": watch_mgr.list_tasks(),
        "events": watch_mgr.get_events(100),
    }


@app.post("/api/tasks")
async def create_task(req: CreateTaskRequest) -> dict[str, Any]:
    try:
        task = watch_mgr.create_task(req.model_dump())
        return {"task": task}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.patch("/api/tasks/{task_id}")
async def patch_task(task_id: str, req: PatchTaskRequest) -> dict[str, Any]:
    try:
        task = watch_mgr.update_task(task_id, req.model_dump(exclude_unset=True))
        return {"task": task}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/tasks/{task_id}/check")
async def check_task_now(task_id: str) -> dict[str, Any]:
    try:
        task = await watch_mgr.check_now(task_id)
        return {"task": task}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.delete("/api/tasks/{task_id}")
async def delete_task(task_id: str) -> dict[str, Any]:
    watch_mgr.delete_task(task_id)
    return {"ok": True}


@app.delete("/api/events")
async def clear_events() -> dict[str, Any]:
    watch_mgr.clear_events()
    return {"ok": True}


@app.get("/api/scan/status")
async def get_scan_status() -> dict[str, Any]:
    return scan_mgr.get_state()


@app.post("/api/scan/start")
async def start_scan(req: StartScanRequest) -> dict[str, Any]:
    try:
        return await scan_mgr.start_scan(req.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/scan/stop")
async def stop_scan() -> dict[str, Any]:
    return await scan_mgr.stop_scan()


@app.get("/api/scan/export.csv")
async def export_scan_csv(only_available: bool = False) -> StreamingResponse:
    state = scan_mgr.get_state()
    rows = state.get("results") or []
    if only_available:
        rows = [r for r in rows if r.get("status") == "available"]

    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM for Windows Excel
    writer = csv.writer(buf)
    writer.writerow(["城市", "区县", "门店名称", "门店ID", "营业状态", "预计等待(分钟)", "库存状态", "命中商品(价格/状态)", "地址"])
    for r in rows:
        items_text = "；".join(
            f"{it['name']}(¥{it['price'] or '-'},{'有货' if it['is_enable'] else '售罄'})"
            for it in (r.get("matched_items") or [])
        )
        writer.writerow(
            [
                r.get("city", ""),
                r.get("district", ""),
                r.get("shop_name", ""),
                r.get("shop_id", ""),
                "营业中" if r.get("is_open") else "已打烊",
                r.get("expect_time") if r.get("expect_time") is not None else "",
                "有货" if r.get("status") == "available" else "已售罄",
                items_text,
                r.get("address", ""),
            ]
        )

    city_name = (state.get("config") or {}).get("city_name") or "city"
    filename = quote(f"heytea_scan_{city_name}.csv")
    data = buf.getvalue().encode("utf-8")
    return StreamingResponse(
        io.BytesIO(data),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename=\"heytea_scan.csv\"; filename*=UTF-8''{filename}"},
    )


@app.get("/api/stream")
async def sse_stream() -> StreamingResponse:
    queue = bus.subscribe()

    async def gen():
        try:
            yield f"event: hello\ndata: {json.dumps({'ok': True})}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    ev_type = msg["type"]
                    payload = json.dumps(msg["data"], ensure_ascii=False)
                    yield f"event: {ev_type}\ndata: {payload}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            bus.unsubscribe(queue)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/shutdown")
async def shutdown_server() -> JSONResponse:
    async def _delayed_exit() -> None:
        await asyncio.sleep(0.35)
        try:
            os.kill(os.getpid(), signal.SIGTERM)
        except Exception:
            os._exit(0)

    asyncio.create_task(_delayed_exit())
    return JSONResponse({"ok": True, "message": "服务正在关闭"})


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

MOBILE_DIR = BASE_DIR / "android" / "assets" / "www"
if MOBILE_DIR.exists():
    app.mount("/mobile", StaticFiles(directory=str(MOBILE_DIR), html=True), name="mobile")


@app.get("/")
async def index(request: Request, desktop: int = 0):
    ua = (request.headers.get("user-agent") or "").lower()
    is_mobile_ua = any(k in ua for k in ("iphone", "ipod", "android", "mobile"))
    if is_mobile_ua and not desktop and MOBILE_DIR.exists():
        return RedirectResponse(url="/mobile/", status_code=302)
    return FileResponse(STATIC_DIR / "index.html")
