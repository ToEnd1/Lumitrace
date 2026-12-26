package com.moe.countdown;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** 每 15 分钟校验一次：把漏掉的提醒补发，并把还没到的重新挂上 */
public class CheckJobService extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        try {
            Reminders.rescheduleAll(this);
        } catch (Throwable ignored) { }
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
