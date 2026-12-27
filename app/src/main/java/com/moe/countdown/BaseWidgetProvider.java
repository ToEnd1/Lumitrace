package com.moe.countdown;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** 小组件基类：样式由子类声明，尺寸由桌面给的宽度决定 */
public abstract class BaseWidgetProvider extends AppWidgetProvider {

    protected abstract int style();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Widgets.update(c, style());
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle b) {
        Widgets.update(c, style());
    }

    @Override
    public void onEnabled(Context c) {
        Widgets.update(c, style());
        Widgets.ensureTick(c);
    }

    @Override
    public void onDeleted(Context c, int[] ids) {
        android.content.SharedPreferences.Editor ed = c.getSharedPreferences(
                Widgets.PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) ed.remove("bind_" + id);
        ed.apply();
    }

    @Override
    public void onDisabled(Context c) {
        Widgets.stopTickIfUnused(c);
    }
}
