package com.moe.countdown;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent intent) {
        String id = intent.getStringExtra("id");
        String title = intent.getStringExtra("title");
        String text = intent.getStringExtra("text");
        String eid = intent.getStringExtra("eid");
        long when = intent.getLongExtra("t", 0L);
        if (when <= 0) when = System.currentTimeMillis();

        // 同一个 key + 触发时间只发一次（系统重启/重复调度都不会重复弹）
        if (id != null && Reminders.isFired(c, id, when)) return;

        Reminders.post(c, id, title, text, eid, when);
        if (id != null) Reminders.markFired(c, id, when);
    }
}
