package com.moe.countdown;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** 添加 / 长按小组件时的配置页：这个组件单独显示哪个日子 */
public class WidgetConfigure extends Activity {

    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private final List<String> ids = new ArrayList<>();
    private final List<String> labels = new ArrayList<>();
    private String current = "";

    /** 强调色可选项：0 = 跟随样式 */
    private static final int[] ACCENTS = new int[]{0, 0xFFD98878, 0xFF6FA7B8, 0xFF7FA88F};

    private int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setResult(RESULT_CANCELED);

        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }

        SharedPreferences sp = getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
        current = sp.getString("bind_" + widgetId, "");
        long pinAt = sp.getLong("pending_pin_at", 0L);
        String pending = sp.getString("pending_pin_eid", "");
        if (current.length() == 0 && pending.length() > 0
                && Math.abs(System.currentTimeMillis() - pinAt) < 120000L) {
            current = pending;
        }
        sp.edit().remove("pending_pin_eid").remove("pending_pin_at").apply();
        load();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#FAF7F2"));
        root.setPadding(dp(18), dp(22), dp(18), dp(12));

        TextView title = new TextView(this);
        title.setText("这个小组件显示哪个日子？");
        title.setTextColor(Color.parseColor("#5D5D5D"));
        title.setTextSize(18);
        title.setGravity(Gravity.CENTER_VERTICAL);
        root.addView(title, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView hint = new TextView(this);
        hint.setText("点第一项「跟随首页」就能直接放上桌面；想固定某个日子再往下选。放好以后长按组件可以改。");
        hint.setTextColor(Color.parseColor("#9B9B9B"));
        hint.setTextSize(12);
        hint.setPadding(0, dp(6), 0, dp(10));
        root.addView(hint);

        ListView list = new ListView(this);
        list.setDivider(null);
        list.setDividerHeight(dp(8));
        list.setSelector(android.R.color.transparent);
        list.setAdapter(new Rows());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        root.addView(list, lp);

        root.addView(buildStyleOptions(sp));

        list.setOnItemClickListener(new android.widget.AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(android.widget.AdapterView<?> parent, View view, int position, long id) {
                commit(ids.get(position));
            }
        });

        setContentView(root);
    }

    /** 这个小部件的显示选项：副标题、秒表、强调色 */
    private View buildStyleOptions(final SharedPreferences sp) {
        JSONObject cfg = readCfg(sp);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(0, dp(12), 0, dp(4));

        TextView cap = new TextView(this);
        cap.setText("这个小部件的显示");
        cap.setTextColor(Color.parseColor("#78878D"));
        cap.setTextSize(11);
        box.addView(cap);

        box.addView(makeSwitchRow(sp, cfg, "sub", "显示日期与农历", dp(8)));
        box.addView(makeSwitchRow(sp, cfg, "chrono", "显示今天剩余时间", dp(4)));

        LinearLayout accents = new LinearLayout(this);
        accents.setOrientation(LinearLayout.HORIZONTAL);
        accents.setPadding(0, dp(10), 0, 0);
        TextView label = new TextView(this);
        label.setText("强调色");
        label.setTextColor(Color.parseColor("#5D5D5D"));
        label.setTextSize(14);
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        accents.addView(label, llp);

        final int[] colors = ACCENTS;
        final int cur = cfg.optInt("accent", 0);
        for (int i = 0; i < colors.length; i++) {
            final int idx = i;
            final TextView dot = new TextView(this);
            dot.setText(i == 0 ? "自动" : "");
            dot.setTextSize(10);
            dot.setTextColor(Color.parseColor("#5D5D5D"));
            dot.setGravity(Gravity.CENTER);
            int size = dp(i == 0 ? 48 : 30);
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(size, dp(30));
            dlp.rightMargin = dp(8);
            paintDot(dot, idx, cur == idx);
            dot.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    JSONObject c = readCfg(sp);
                    try { c.put("accent", idx); } catch (Throwable ignored) { }
                    saveCfg(sp, c);
                    // 点完马上标出当前选择，不用退出重进才看得到
                    ViewGroup parent = (ViewGroup) v.getParent();
                    for (int k = 1; k < parent.getChildCount(); k++) {
                        paintDot((TextView) parent.getChildAt(k), k - 1, k - 1 == idx);
                    }
                }
            });
            accents.addView(dot, dlp);
        }
        box.addView(accents);
        return box;
    }

    /** 强调色圆点：选中的加一圈深色描边 */
    private void paintDot(TextView dot, int idx, boolean on) {
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
        g.setCornerRadius(dp(15));
        g.setColor(idx == 0 ? Color.parseColor("#F0ECE6") : ACCENTS[idx]);
        if (on) g.setStroke(dp(2), Color.parseColor("#5D5D5D"));
        dot.setBackground(g);
    }

    private View makeSwitchRow(final SharedPreferences sp, JSONObject cfg,
                               final String key, String label, int top) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, top, 0, 0);
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(Color.parseColor("#5D5D5D"));
        t.setTextSize(14);
        row.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        final android.widget.Switch sw = new android.widget.Switch(this);
        sw.setChecked(cfg.optBoolean(key, true));
        sw.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(android.widget.CompoundButton b, boolean on) {
                JSONObject c = readCfg(sp);
                try { c.put(key, on); } catch (Throwable ignored) { }
                saveCfg(sp, c);
            }
        });
        row.addView(sw);
        return row;
    }

    private JSONObject readCfg(SharedPreferences sp) {
        try {
            String raw = sp.getString("wcfg_" + widgetId, "");
            if (raw.length() > 0) return new JSONObject(raw);
            // 还没单独设置过：沿用 App 里设的默认显示项，别让开关状态和桌面实际显示对不上
            JSONObject d = new JSONObject(sp.getString(Widgets.KEY, "{}"));
            JSONObject out = new JSONObject();
            out.put("sub", d.optBoolean("sub", true));
            out.put("chrono", d.optBoolean("chrono", true));
            out.put("accent", d.optInt("accent", 0));
            return out;
        } catch (Throwable e) {
            return new JSONObject();
        }
    }

    private void saveCfg(SharedPreferences sp, JSONObject cfg) {
        sp.edit().putString("wcfg_" + widgetId, cfg.toString()).apply();
        try { Widgets.refreshAll(this); } catch (Throwable ignored) { }
    }

    private void load() {
        ids.clear();
        labels.clear();
        ids.add("");
        labels.add("跟随首页（最近的第一个）");
        try {
            SharedPreferences sp = getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
            JSONObject d = new JSONObject(sp.getString(Widgets.KEY, "{}"));
            JSONArray list = d.optJSONArray("list");
            if (list == null) return;
            for (int i = 0; i < list.length(); i++) {
                JSONObject o = list.optJSONObject(i);
                if (o == null) continue;
                String eid = o.optString("id", "");
                if (eid.length() == 0) continue;
                ids.add(eid);
                String line = o.optString("emoji", "") + " " + o.optString("title", "未命名");
                String label = o.optString("label", "");
                if (label.length() > 0) line += " · " + label + " " + o.optInt("days", 0) + " 天";
                String next = o.optString("next", "");
                if (next.length() > 0) line += "\n下一步 · " + next;
                labels.add(line);
            }
        } catch (Throwable ignored) { }
        if (ids.size() == 1) {
            ids.add("");
            labels.add("还没有日子，先去 App 里添加一个吧");
        }
    }

    private void commit(String eid) {
        if (eid.length() == 0 && labels.size() == 2 && ids.get(1).length() == 0) {
            // 空列表占位项，直接取消
            finish();
            return;
        }
        SharedPreferences sp = getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
        if (eid.length() == 0) sp.edit().remove("bind_" + widgetId).apply();
        else sp.edit().putString("bind_" + widgetId, eid).apply();

        try {
            Widgets.refreshAll(this);
        } catch (Throwable ignored) { }

        Intent r = new Intent();
        r.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        setResult(RESULT_OK, r);
        finish();
    }

    private class Rows extends BaseAdapter {
        @Override
        public int getCount() { return ids.size(); }

        @Override
        public Object getItem(int position) { return labels.get(position); }

        @Override
        public long getItemId(int position) { return position; }

        @Override
        public View getView(int position, View convert, ViewGroup parent) {
            TextView t = convert instanceof TextView ? (TextView) convert : new TextView(WidgetConfigure.this);
            String eid = ids.get(position);
            boolean on = eid.equals(current) || (eid.length() == 0 && current.length() == 0);
            t.setText((on ? "✓  " : "") + labels.get(position));
            t.setTextSize(14);
            t.setTextColor(Color.parseColor(eid.length() == 0 ? "#7E9AA6" : "#5D5D5D"));
            t.setLineSpacing(dp(2), 1f);
            t.setPadding(dp(16), dp(14), dp(16), dp(14));
            t.setBackgroundColor(Color.WHITE);
            return t;
        }
    }
}
