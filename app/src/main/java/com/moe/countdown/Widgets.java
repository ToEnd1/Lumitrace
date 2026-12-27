package com.moe.countdown;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** 桌面小组件的公共逻辑：7 种样式 × 2 种尺寸，数据由 WebView 推送过来 */
public class Widgets {

    static final String PREFS = "widget";
    static final String KEY = "data";

    static int layoutFor(int style, boolean wide) {
        switch (style) {
            case 0: return wide ? R.layout.widget_minimal_4x2 : R.layout.widget_minimal_2x2;
            case 1: return wide ? R.layout.widget_cute_4x2 : R.layout.widget_cute_2x2;
            case 2: return wide ? R.layout.widget_progress_4x2 : R.layout.widget_progress_2x2;
            case 3: return wide ? R.layout.widget_journal_4x2 : R.layout.widget_journal_2x2;
            case 4: return wide ? R.layout.widget_glass_4x2 : R.layout.widget_glass_2x2;
            case 6:
            case 7: return wide ? R.layout.widget_liquid_4x2 : R.layout.widget_liquid_2x2;
            default: return wide ? R.layout.widget_list_4x2 : R.layout.widget_list_2x2;
        }
    }

    static Class<?> cls(int style) {
        switch (style) {
            case 0: return MinimalWidget.class;
            case 1: return CuteWidget.class;
            case 2: return ProgressWidget.class;
            case 3: return JournalWidget.class;
            case 4: return GlassWidget.class;
            case 6: return LiquidWidget.class;
            case 7: return LiquidDarkWidget.class;
            default: return ListWidget.class;
        }
    }

    public static void refreshAll(Context c) {
        for (int i = 0; i < 8; i++) update(c, i);
    }

    public static void update(Context c, int style) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, cls(style)));
            if (ids == null || ids.length == 0) return;
            for (int id : ids) {
                Bundle opt = m.getAppWidgetOptions(id);
                int minW = opt != null ? opt.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110) : 110;
                boolean wide = minW >= 200;
                m.updateAppWidget(id, build(c, style, wide, id));
            }
        } catch (Throwable ignored) { }
    }

    private static int id(Context c, String name) {
        return c.getResources().getIdentifier(name, "id", c.getPackageName());
    }

    private static void setText(RemoteViews v, Context c, String name, String text) {
        int rid = id(c, name);
        if (rid != 0) v.setTextViewText(rid, text);
    }

    private static void hide(RemoteViews v, Context c, String name) {
        int rid = id(c, name);
        if (rid != 0) v.setViewVisibility(rid, View.GONE);
    }

    private static void show(RemoteViews v, Context c, String name) {
        int rid = id(c, name);
        if (rid != 0) v.setViewVisibility(rid, View.VISIBLE);
    }

    private static WidgetDays.Value dayValue(JSONObject o) {
        if (o == null) return null;
        JSONArray lunar = o.optJSONArray("lunarTargets");
        String[] targets = null;
        if (lunar != null) {
            targets = new String[lunar.length()];
            for (int i = 0; i < lunar.length(); i++) targets[i] = lunar.optString(i, "");
        }
        return WidgetDays.resolve(
                o.optString("base", o.optString("date", "")),
                o.optString("target", o.optString("date", "")),
                o.optString("type", "down"), o.optString("repeat", "none"),
                o.optInt("everyN", 1), targets, Calendar.getInstance());
    }

    private static PendingIntent pendingOpen(Context c, int requestCode, String eid) {
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (eid != null && eid.length() > 0) open.putExtra("eid", eid);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, requestCode, open, flags);
    }

    static RemoteViews build(Context c, int style, boolean wide, int widgetId) {
        RemoteViews v = new RemoteViews(c.getPackageName(), layoutFor(style, wide));

        JSONObject d = null;
        try {
            SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            d = new JSONObject(sp.getString(KEY, "{}"));
        } catch (Exception ignored) { }
        String breathe = d != null ? d.optString("breathe", "light") : "light";
        JSONArray list = d != null ? d.optJSONArray("list") : null;
        JSONObject first = (list != null && list.length() > 0) ? list.optJSONObject(0) : null;

        // 每个小组件可以单独绑定某个日子（在配置页选择），没绑定就跟随首页第一个
        try {
            SharedPreferences wsp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String bind = wsp.getString("bind_" + widgetId, "");
            if (bind.length() > 0 && list != null) {
                for (int i = 0; i < list.length(); i++) {
                    JSONObject o = list.optJSONObject(i);
                    if (o != null && bind.equals(o.optString("id", ""))) {
                        first = o;
                        break;
                    }
                }
            }
        } catch (Throwable ignored) { }

        Calendar cal = Calendar.getInstance();
        int minutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        int palette = (minutes / 240) % 6;
        boolean softBg = style == 0 || style == 2 || style == 5 || style == 4;
        if (softBg) {
            int rid = c.getResources().getIdentifier("wbg_p" + palette, "drawable", c.getPackageName());
            int root = id(c, "w_root");
            if (rid != 0 && root != 0) v.setInt(root, "setBackgroundResource", rid);
        }

        // 液态玻璃：高光角度每 10 分钟挪一档，配合 15 分钟的刷新节奏，桌面上的光会缓慢流动
        if (style == 6 || style == 7) {
            String prefix = style == 7 ? "wbg_liquid_dark_" : "wbg_liquid_";
            int rid = c.getResources().getIdentifier(prefix + ((minutes / 10) % 4),
                    "drawable", c.getPackageName());
            int root = id(c, "w_root");
            if (rid != 0 && root != 0) v.setInt(root, "setBackgroundResource", rid);
        }

        WidgetDays.Value current = dayValue(first);
        String title = first != null ? first.optString("title", "还没有日子") : "还没有日子";
        String label = current != null ? current.label : (first != null ? first.optString("label", "还有") : "");
        int daysInt = current != null ? current.days : (first != null ? first.optInt("days", 0) : 0);
        String days = first != null ? String.valueOf(daysInt) : "—";
        String emoji = first != null ? first.optString("emoji", "✨") : "✨";
        String sub = current != null ? current.sub : (first != null ? first.optString("sub", "") : "打开 App 添加一个日子");

        setText(v, c, "w_title", title);
        setText(v, c, "w_label", label);
        setText(v, c, "w_days", days);
        setText(v, c, "w_emoji", emoji);
        setText(v, c, "w_date", sub);

        // 每个小组件自己的显示选项（桌面配置页里改）；没单独设置过就用 App 里设的默认值
        String rawCfg = "";
        try {
            SharedPreferences wsp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            rawCfg = wsp.getString("wcfg_" + widgetId, "");
        } catch (Throwable ignored) { }
        JSONObject cfg = null;
        if (rawCfg.length() > 0) {
            try { cfg = new JSONObject(rawCfg); } catch (Throwable ignored) { }
        }
        boolean showSub = cfg != null ? cfg.optBoolean("sub", true) : (d == null || d.optBoolean("sub", true));
        boolean showChrono = cfg != null ? cfg.optBoolean("chrono", true) : (d == null || d.optBoolean("chrono", true));
        int accent = cfg != null ? cfg.optInt("accent", 0) : (d != null ? d.optInt("accent", 0) : 0);
        if (!showSub) hide(v, c, "w_date");
        if (!showChrono) hide(v, c, "w_chrono");
        if (accent > 0) {
            int[] tones = new int[]{0, 0xFFD98878, 0xFF6FA7B8, 0xFF7FA88F};
            if (accent < tones.length) {
                int daysView = id(c, "w_days");
                if (daysView != 0) v.setTextColor(daysView, tones[accent]);
            }
        }

        // 呼吸感：秒级跳动交给 Chronometer（系统驱动，不耗电）
        int chrono = id(c, "w_chrono");
        if (chrono != 0) {
            if ("quiet".equals(breathe)) {
                v.setViewVisibility(chrono, View.GONE);
            } else {
                v.setViewVisibility(chrono, View.VISIBLE);
                Calendar mid = Calendar.getInstance();
                mid.add(Calendar.DAY_OF_MONTH, 1);
                mid.set(Calendar.HOUR_OF_DAY, 0);
                mid.set(Calendar.MINUTE, 0);
                mid.set(Calendar.SECOND, 0);
                mid.set(Calendar.MILLISECOND, 0);
                long base = SystemClock.elapsedRealtime() + mid.getTimeInMillis() - System.currentTimeMillis();
                v.setChronometer(chrono, base, "今天还剩 %s", true);
                if (Build.VERSION.SDK_INT >= 24) {
                    v.setChronometerCountDown(chrono, true);
                }
                if ("obvious".equals(breathe)) {
                    // 15 分钟一档的明暗变化，看起来像慢呼吸
                    int step = (minutes % 60) / 15;
                    int[] tones = new int[]{0xFF9B9B9B, 0xFF7E9AA6, 0xFFA88F8A, 0xFF8FA89B};
                    v.setTextColor(chrono, tones[step]);
                }
            }
        }

        // 进度条样式：进度 + 今天该做的下一步
        if (style == 2) {
            int pb = id(c, "w_progress");
            if (pb != 0) {
                int prog = current != null ? 100 - Math.round(current.days / 365f * 100)
                        : (first != null ? first.optInt("progress", 0) : 0);
                v.setProgressBar(pb, 100, Math.max(0, Math.min(100, prog)), false);
            }
            String next = first != null ? first.optString("next", "") : "";
            int date = id(c, "w_date");
            if (date != 0) {
                if (next.length() > 0) {
                    v.setViewVisibility(date, View.VISIBLE);
                    v.setTextViewText(date, "下一步 · " + next);
                } else {
                    v.setViewVisibility(date, View.GONE);
                }
            }
            int chronoView = id(c, "w_chrono");
            if (chronoView != 0 && next.length() > 0) v.setViewVisibility(chronoView, View.GONE);
        }

        // 4×2 列表显示 4 个日子，每一行都能直接打开对应详情
        if (style == 5) {
            int rows = wide ? 4 : 3;
            for (int i = 1; i <= rows; i++) {
                boolean has = list != null && list.length() >= i;
                if (!has) {
                    hide(v, c, "w_row" + i);
                    continue;
                }
                show(v, c, "w_row" + i);
                JSONObject o = list.optJSONObject(i - 1);
                if (o == null) {
                    hide(v, c, "w_row" + i);
                    continue;
                }
                WidgetDays.Value rowDay = dayValue(o);
                setText(v, c, "w_r" + i + "_emoji", o.optString("emoji", "✨"));
                setText(v, c, "w_r" + i + "_title", o.optString("title", ""));
                String rowLabel = rowDay != null ? rowDay.label : o.optString("label", "还有");
                int rowDays = rowDay != null ? rowDay.days : o.optInt("days", 0);
                setText(v, c, "w_r" + i + "_days", rowLabel + " " + rowDays);
                int row = id(c, "w_row" + i);
                if (row != 0) {
                    v.setOnClickPendingIntent(row, pendingOpen(c, widgetId * 16 + i, o.optString("id", "")));
                }
            }
        }

        // 点击进入 App（带上第一个日子的 id）
        PendingIntent pi = pendingOpen(c, widgetId * 16, first != null ? first.optString("id", "") : "");
        int root = id(c, "w_root");
        if (root != 0) v.setOnClickPendingIntent(root, pi);

        // 样式分支里可能又把它们显示出来，这里按用户选择再收一次
        if (!showSub) hide(v, c, "w_date");
        if (!showChrono) hide(v, c, "w_chrono");

        return v;
    }

    /** 所有小组件都移除后取消闹钟，避免空刷新。 */
    public static void stopTickIfUnused(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int style = 0; style < 8; style++) {
                int[] ids = m.getAppWidgetIds(new ComponentName(c, cls(style)));
                if (ids != null && ids.length > 0) return;
            }
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(c, WidgetTickReceiver.class);
            int flags = PendingIntent.FLAG_NO_CREATE;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            int[] requests = new int[]{9001, 9002};
            for (int request : requests) {
                PendingIntent pi = PendingIntent.getBroadcast(c, request, i, flags);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (Throwable ignored) { }
    }

    /** 15 分钟一次的小组件刷新（不唤醒屏幕，跟设备醒着一起来）+ 每天 0 点精确跨天刷新 */
    public static void ensureTick(Context c) {
        try {
            Intent i = new Intent(c, WidgetTickReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getBroadcast(c, 9001, i, flags);
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            long every = 15 * 60 * 1000L;
            am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + every, every, pi);

            // 跨天：00:00:05 刷一次，避免「今天」在桌面上多停 15 分钟
            PendingIntent pj = PendingIntent.getBroadcast(c, 9002, i, flags);
            Calendar next = Calendar.getInstance();
            next.add(Calendar.DAY_OF_MONTH, 1);
            next.set(Calendar.HOUR_OF_DAY, 0);
            next.set(Calendar.MINUTE, 0);
            next.set(Calendar.SECOND, 5);
            next.set(Calendar.MILLISECOND, 0);
            long at = next.getTimeInMillis();
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) exact = am.canScheduleExactAlarms();
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pj);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pj);
        } catch (Throwable ignored) { }
    }
}
