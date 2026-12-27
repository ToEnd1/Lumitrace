package com.moe.countdown;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 系统时间 / 时区变化后重排提醒，避免「提前一天」算错 */
public class ClockReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        try {
            Reminders.rescheduleAll(c);
            Widgets.refreshAll(c);
            Widgets.ensureTick(c);
        } catch (Throwable ignored) { }
    }
}
