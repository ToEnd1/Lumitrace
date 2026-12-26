package com.moe.countdown;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.util.Map;

/** 提醒调度的统一入口：写入偏好设置并挂到 AlarmManager。
 *  可靠性兜底：
 *   1) 精确闹钟 setExactAndAllowWhileIdle
 *   2) JobScheduler 每 15 分钟校验一次，补发漏掉的
 *   3) App 启动 / 开机 / 改时区 / 改时间 都会重排
 *   4) 幂等：同一 key + 触发时间只通知一次
 */
public class Reminders {

    public static final String CHANNEL = "days_reminder";
    private static final String PREFS = "reminders";
    private static final String FIRED = "fired_";
    private static final int JOB_ID = 1001;

    public static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(
                        CHANNEL, "日子提醒", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("倒数日到达前的提醒");
                ch.enableVibration(true);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private static PendingIntent pending(Context c, String id, String title, String text, String eid, long when) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("text", text);
        i.putExtra("eid", eid);
        i.putExtra("t", when);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, id == null ? 1 : id.hashCode(), i, flags);
    }

    public static void schedule(Context c, String id, String wall, String title, String text, String eid) {
        long timeMillis = wallToMillis(wall);
        if (id == null || timeMillis <= System.currentTimeMillis()) return;
        ensureChannel(c);
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject o = new JSONObject();
            o.put("w", wall == null ? "" : wall);
            o.put("t", timeMillis);
            o.put("ti", title == null ? "日子提醒" : title);
            o.put("tx", text == null ? "" : text);
            o.put("eid", eid == null ? "" : eid);
            sp.edit().putString(id, o.toString()).apply();
        } catch (Exception ignored) { }

        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = pending(c, id, title, text, eid, timeMillis);
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= 31) {
            exact = am.canScheduleExactAlarms();
        }
        try {
            if (exact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timeMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timeMillis, pi);
            }
        } catch (SecurityException e) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timeMillis, pi);
            } catch (Throwable ignored) { }
        }
    }

    /** 兼容旧调用：绝对时间先转成当地「日期 + 时刻」再存，时区变化后仍按墙上时间提醒 */
    public static void schedule(Context c, String id, long timeMillis, String title, String text, String eid) {
        schedule(c, id, formatWall(timeMillis), title, text, eid);
    }

    private static final java.text.SimpleDateFormat WALL_FMT =
            new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm", java.util.Locale.CHINA);

    private static String formatWall(long millis) {
        try {
            synchronized (WALL_FMT) {
                WALL_FMT.setTimeZone(java.util.TimeZone.getDefault());
                return WALL_FMT.format(new java.util.Date(millis));
            }
        } catch (Exception e) {
            return "";
        }
    }

    /** 把「2026-07-12 09:00」按当前手机时区解析成时间戳 */
    public static long wallToMillis(String wall) {
        if (wall == null || wall.length() < 16) return 0;
        try {
            synchronized (WALL_FMT) {
                WALL_FMT.setTimeZone(java.util.TimeZone.getDefault());
                java.util.Date d = WALL_FMT.parse(wall);
                return d == null ? 0 : d.getTime();
            }
        } catch (Exception e) {
            return 0;
        }
    }

    public static void cancelPrefix(Context c, String prefix) {
        if (prefix == null) prefix = "";
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
            String key = e.getKey();
            if (key.startsWith(FIRED) || !key.startsWith(prefix)) continue;
            try {
                JSONObject o = new JSONObject(String.valueOf(e.getValue()));
                PendingIntent pi = pending(c, key, o.optString("ti"), o.optString("tx"), o.optString("eid"), o.optLong("t"));
                if (am != null) am.cancel(pi);
            } catch (Exception ignored) { }
            sp.edit().remove(key).apply();
        }
    }

    /** 幂等判断：同一个 key 的同一触发时间只发一次 */
    public static boolean isFired(Context c, String id, long t) {
        if (id == null) return false;
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return sp.getLong(FIRED + id, -1L) == t;
    }

    public static void markFired(Context c, String id, long t) {
        if (id == null) return;
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        sp.edit().putLong(FIRED + id, t).remove(id).apply();
    }

    /** 真正弹出通知 */
    public static void post(Context c, String id, String title, String text, String eid, long when) {
        ensureChannel(c);
        if (title == null || title.length() == 0) title = "日子提醒";

        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (eid != null && eid.length() > 0) open.putExtra("eid", eid);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(c, id == null ? 1 : id.hashCode(), open, flags);

        android.app.Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new android.app.Notification.Builder(c, CHANNEL);
        } else {
            b = new android.app.Notification.Builder(c);
            b.setPriority(android.app.Notification.PRIORITY_HIGH);
        }
        b.setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title)
                .setContentText(text == null ? "" : text)
                .setStyle(new android.app.Notification.BigTextStyle().bigText(text == null ? "" : text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setWhen(when > 0 ? when : System.currentTimeMillis())
                .setShowWhen(true);

        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(id == null ? (int) (System.currentTimeMillis() % 100000) : id.hashCode(), b.build());
        }
    }

    /** 开机 / 升级 / 改时区 / App 启动：重排 + 补发漏掉的 */
    public static void rescheduleAll(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
            String key = e.getKey();
            if (key.startsWith(FIRED)) continue;
            try {
                JSONObject o = new JSONObject(String.valueOf(e.getValue()));
                String wall = o.optString("w", "");
                long t = wall.length() >= 16 ? wallToMillis(wall) : o.optLong("t");
                String title = o.optString("ti");
                String text = o.optString("tx");
                String eid = o.optString("eid");
                if (t <= 0) {
                    sp.edit().remove(key).apply();
                    continue;
                }
                if (t <= now) {
                    if (t > now - 7L * 86400_000L && !isFired(c, key, t)) {
                        long late = now - t;
                        String body = text == null ? "" : text;
                        if (late > 3600_000L) body = body + "（补发）";
                        post(c, key, title, body, eid, t);
                        markFired(c, key, t);
                    } else {
                        sp.edit().remove(key).apply();
                    }
                    continue;
                }
                schedule(c, key, wall.length() >= 16 ? wall : formatWall(t), title, text, eid);
            } catch (Exception ignored) { }
        }
        // 清理过期的已触发记录（只保留最近 30 天）
        SharedPreferences.Editor ed = sp.edit();
        for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
            String key = e.getKey();
            if (!key.startsWith(FIRED)) continue;
            Object v = e.getValue();
            if (v instanceof Long && Math.abs(now - (Long) v) > 30L * 86400_000L) ed.remove(key);
        }
        ed.apply();
    }

    /** 每 15 分钟一次的系统级校验 */
    public static void ensurePeriodic(Context c) {
        if (Build.VERSION.SDK_INT < 21) return;
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(c, CheckJobService.class))
                    .setPeriodic(15 * 60 * 1000L)
                    .setPersisted(true)
                    .build();
            js.schedule(job);
        } catch (Throwable ignored) { }
    }
}
