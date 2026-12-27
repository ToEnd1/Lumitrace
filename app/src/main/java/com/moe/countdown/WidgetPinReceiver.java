package com.moe.countdown;

import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** 系统确认固定小组件后，绑定发起请求时正在查看的日子。 */
public class WidgetPinReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        int widgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID);
        String eid = intent.getStringExtra("eid");
        SharedPreferences sp = c.getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
        if (widgetId != AppWidgetManager.INVALID_APPWIDGET_ID && eid != null && eid.length() > 0) {
            sp.edit().putString("bind_" + widgetId, eid).apply();
        }
        sp.edit().remove("pending_pin_eid").remove("pending_pin_at").apply();
        Widgets.refreshAll(c);
        Widgets.ensureTick(c);
    }
}
