package com.heytea.monitor;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private WebView webView;
    private MonitorEngine engine;
    private final ExecutorService bridgeExecutor = Executors.newCachedThreadPool();
    private volatile boolean pageLoaded = false;

    private static String safeJsonForJs(String json) {
        return json.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }

    private final MonitorEngine.EventListener eventListener = (type, payload) -> {
        if (!pageLoaded || webView == null) return;
        final String js = "if(window.__onNativeEvent){window.__onNativeEvent(" +
                JSONObject.quote(type) + "," + safeJsonForJs(payload.toString()) + ");}";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    };

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        engine = MonitorEngine.getInstance(this);
        MonitorService.ensureChannels(this);

        webView = new WebView(this);
        applySystemBarsTheme("dark".equals(engine.getTheme()));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageLoaded = true;
            }
        });
        webView.addJavascriptInterface(new JsBridge(), "AndroidBridge");
        engine.addListener(eventListener);

        requestNotificationPermissionIfNeeded();
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarsTheme(boolean dark) {
        if (webView != null) {
            webView.setBackgroundColor(dark ? 0xFF121211 : 0xFFF6F5F2);
        }
        Window win = getWindow();
        if (win == null) return;
        int barColor = dark ? 0xFF1B1A18 : 0xFFFFFFFF;
        win.setStatusBarColor(barColor);
        win.setNavigationBarColor(barColor);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ctrl = win.getInsetsController();
            if (ctrl != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ctrl.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            View decor = win.getDecorView();
            int flags = decor.getSystemUiVisibility();
            if (dark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && pageLoaded) {
            webView.evaluateJavascript("window.__handleBackPress ? window.__handleBackPress() : false", value -> {
                if ("true".equals(value)) {
                    return;
                }
                if (engine.getActiveWorkCount() > 0) {
                    moveTaskToBack(true);
                } else {
                    MainActivity.super.onBackPressed();
                }
            });
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        pageLoaded = false;
        if (engine != null) {
            engine.removeListener(eventListener);
        }
        bridgeExecutor.shutdownNow();
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidBridge");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void sendResponse(int reqId, boolean ok, JSONObject payload) {
        final String jsonText = safeJsonForJs(payload != null ? payload.toString() : "{}");
        final String js = "if(window.__onNativeResponse){window.__onNativeResponse(" +
                reqId + "," + (ok ? "true" : "false") + "," + jsonText + ");}";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private class JsBridge {
        @JavascriptInterface
        public void invoke(int reqId, String action, String paramsJson) {
            bridgeExecutor.execute(() -> {
                try {
                    JSONObject params = (paramsJson != null && !paramsJson.isEmpty())
                            ? new JSONObject(paramsJson)
                            : new JSONObject();
                    JSONObject result = dispatch(action, params);
                    sendResponse(reqId, true, result);
                } catch (Exception ex) {
                    JSONObject err = new JSONObject();
                    try {
                        err.put("error", ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName());
                    } catch (Exception ignored) {
                    }
                    sendResponse(reqId, false, err);
                }
            });
        }

        private JSONObject dispatch(String action, JSONObject params) throws Exception {
            switch (action) {
                case "getAreas":
                    return engine.getApiClient().getAreas(params.optBoolean("refresh", false));

                case "getShops": {
                    String cityCode = params.optString("city_code", "");
                    boolean refresh = params.optBoolean("refresh", false);
                    JSONObject out = new JSONObject();
                    out.put("city_code", cityCode);
                    out.put("shops", engine.getApiClient().getCityShops(cityCode, refresh));
                    return out;
                }

                case "getShopMenu":
                    return engine.getApiClient().getShopFullMenu(params.optInt("shop_id"));

                case "getProductDetail":
                    return engine.getApiClient().getProductDetail(
                            params.optInt("shop_id"),
                            params.optInt("product_id")
                    );

                case "getTasks":
                    return engine.getTasksAndEvents();

                case "createTask":
                    runOnUiThread(MainActivity.this::requestNotificationPermissionIfNeeded);
                    return engine.createTask(params);

                case "patchTask":
                    return engine.patchTask(params);

                case "checkTaskNow":
                    return engine.checkTaskNow(params.optString("id"));

                case "deleteTask": {
                    engine.deleteTask(params.optString("id"));
                    JSONObject ok = new JSONObject();
                    ok.put("ok", true);
                    return ok;
                }

                case "clearEvents": {
                    engine.clearEvents();
                    JSONObject ok = new JSONObject();
                    ok.put("ok", true);
                    return ok;
                }

                case "getScanStatus":
                    return engine.getScanStatus();

                case "startScan":
                    return engine.startScan(params);

                case "stopScan":
                    return engine.stopScan();

                case "getSettings": {
                    JSONObject s = new JSONObject();
                    s.put("notify_enabled", engine.isNotifyEnabled());
                    s.put("theme", engine.getTheme());
                    return s;
                }

                case "setNotifyEnabled": {
                    boolean en = params.optBoolean("enabled", true);
                    if (en) runOnUiThread(MainActivity.this::requestNotificationPermissionIfNeeded);
                    engine.setNotifyEnabled(en);
                    JSONObject s = new JSONObject();
                    s.put("notify_enabled", engine.isNotifyEnabled());
                    return s;
                }

                case "setTheme": {
                    String theme = params.optString("theme", "light");
                    engine.setTheme(theme);
                    final boolean isDark = "dark".equals(engine.getTheme());
                    runOnUiThread(() -> applySystemBarsTheme(isDark));
                    JSONObject s = new JSONObject();
                    s.put("theme", engine.getTheme());
                    return s;
                }

                case "copyText": {
                    final String text = params.optString("text", "");
                    runOnUiThread(() -> {
                        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("喜茶库存清单", text));
                        }
                    });
                    JSONObject ok = new JSONObject();
                    ok.put("ok", true);
                    return ok;
                }

                default:
                    throw new IllegalArgumentException("未知操作: " + action);
            }
        }
    }
}
