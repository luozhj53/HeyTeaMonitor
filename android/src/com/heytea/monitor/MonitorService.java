package com.heytea.monitor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import java.util.concurrent.atomic.AtomicInteger;

public class MonitorService extends Service {
    private static final String CHANNEL_FG = "heytea_monitor_fg";
    private static final String CHANNEL_ALERT = "heytea_restock_alert";
    private static final int FG_NOTIFICATION_ID = 1001;
    private static final AtomicInteger ALERT_ID_SEQ = new AtomicInteger(2000);

    public static void ensureRunning(Context ctx) {
        Intent intent = new Intent(ctx, MonitorService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(intent);
            } else {
                ctx.startService(intent);
            }
        } catch (Exception ignored) {
            // Android 14+ may restrict background FGS launch in certain states; engine still runs in-process
        }
    }

    public static void stopIfIdle(Context ctx) {
        try {
            ctx.stopService(new Intent(ctx, MonitorService.class));
        } catch (Exception ignored) {
        }
    }

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel fg = new NotificationChannel(
                CHANNEL_FG,
                "后台库存监控状态",
                NotificationManager.IMPORTANCE_LOW
        );
        fg.setDescription("保持喜茶门店库存监控任务在后台稳定运行");
        fg.setShowBadge(false);
        nm.createNotificationChannel(fg);

        NotificationChannel alert = new NotificationChannel(
                CHANNEL_ALERT,
                "补货与重新上架提醒",
                NotificationManager.IMPORTANCE_HIGH
        );
        alert.setDescription("监控的喜茶门店商品重新上架或补货时通知提醒");
        alert.enableVibration(true);
        nm.createNotificationChannel(alert);
    }

    public static void postRestockNotification(Context ctx, String shopName, String summary) {
        ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, openIntent, flags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(ctx, CHANNEL_ALERT)
                : new Notification.Builder(ctx);

        Notification notif = builder
                .setSmallIcon(R.drawable.ic_stat_heytea)
                .setContentTitle("喜茶有货：" + shopName)
                .setContentText(summary)
                .setStyle(new Notification.BigTextStyle().bigText(summary))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();

        try {
            nm.notify(ALERT_ID_SEQ.incrementAndGet(), notif);
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS permission not granted on Android 13+
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        MonitorEngine engine = MonitorEngine.getInstance(this);
        int activeCount = engine.getActiveWorkCount();
        if (activeCount <= 0) {
            stopSelf();
            return START_NOT_STICKY;
        }

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(this, 1, openIntent, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_FG)
                : new Notification.Builder(this);

        Notification notif = builder
                .setSmallIcon(R.drawable.ic_stat_heytea)
                .setContentTitle("喜茶门店库存监控运行中")
                .setContentText("当前有 " + activeCount + " 个活跃监控/扫描任务")
                .setOngoing(true)
                .setContentIntent(pi)
                .build();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(FG_NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(FG_NOTIFICATION_ID, notif);
            }
        } catch (Exception ignored) {
        }

        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
