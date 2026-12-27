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
        title.setText("这个小部件显示哪个日子？");
        title.setTextColor(Color.parseColor("#5D5D5D"));
        title.setTextSize(18);
        title.setGravity(Gravity.CENTER_VERTICAL);
        root.addView(title, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView hint = new TextView(this);
        hint.setText("选好以后，这个小部件就固定显示它，不跟着首页变");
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

        list.setOnItemClickListener(new android.widget.AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(android.widget.AdapterView<?> parent, View view, int position, long id) {
                commit(ids.get(position));
            }
        });

        setContentView(root);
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
