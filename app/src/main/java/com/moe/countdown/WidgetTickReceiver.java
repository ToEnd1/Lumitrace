package com.moe.countdown;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 15 分钟一次 + 每天 0 点的小组件刷新：换背景色、更新剩余天数 */
public class WidgetTickReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Widgets.refreshAll(c);
        Widgets.ensureTick(c);
    }
}
