package com.moe.countdown;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

/**
 * 应用内下载更新包并唤起系统安装器。
 * 走系统 DownloadManager：下载中断可续、通知栏可见、被杀进程也能下载完成，
 * 完成通知点一下同样可以安装，所以不需要额外的后台 Service。
 */
final class ApkInstaller {

    private static final String PREFS = "moe_apk";
    private static final String KEY_ID = "download_id";
    private static final String KEY_AT = "download_at";

    static final int OK = 0;
    static final int NEED_PERMISSION = 1;
    static final int FAILED = 2;

    private ApkInstaller() { }

    /** 是否允许安装未知来源应用（Android 8.0 起按 App 授权） */
    static boolean canInstall(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                return c.getPackageManager().canRequestPackageInstalls();
            } catch (Throwable t) {
                return true;
            }
        }
        return true;
    }

    /** 跳到本 App 的「安装未知应用」开关页 */
    static void openPermission(Activity a) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + a.getPackageName()));
            a.startActivity(i);
        } catch (Throwable t) {
            try {
                a.startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS));
            } catch (Throwable ignored) { }
        }
    }

    /** 返回 OK / NEED_PERMISSION / FAILED */
    static int download(Activity a, String url) {
        if (url == null || url.length() == 0) return FAILED;
        if (!canInstall(a)) {
            openPermission(a);
            return NEED_PERMISSION;
        }
        try {
            DownloadManager dm = (DownloadManager) a.getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) return FAILED;
            SharedPreferences sp = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            // 重复点击时先丢掉上一次没下完的任务
            long old = sp.getLong(KEY_ID, -1L);
            if (old > 0) {
                try { dm.remove(old); } catch (Throwable ignored) { }
            }
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setTitle("溯流光 新版本");
            r.setDescription("正在下载安装包…");
            r.setMimeType("application/vnd.android.package-archive");
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setAllowedOverMetered(true);
            r.setAllowedOverRoaming(true);
            long id = dm.enqueue(r);
            sp.edit().putLong(KEY_ID, id).putLong(KEY_AT, System.currentTimeMillis()).apply();
            return OK;
        } catch (Throwable t) {
            return FAILED;
        }
    }

    /** {"state":0 无任务 / 1 下载中 / 2 完成 / 3 失败,"percent":0-100} */
    static String status(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long id = sp.getLong(KEY_ID, -1L);
        if (id <= 0) return "{\"state\":0,\"percent\":0}";
        DownloadManager dm = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) return "{\"state\":3,\"percent\":0}";
        Cursor cur = null;
        try {
            cur = dm.query(new DownloadManager.Query().setFilterById(id));
            if (cur == null || !cur.moveToFirst()) return "{\"state\":0,\"percent\":0}";
            int st = cur.getInt(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            if (st == DownloadManager.STATUS_SUCCESSFUL) return "{\"state\":2,\"percent\":100}";
            if (st == DownloadManager.STATUS_FAILED) return "{\"state\":3,\"percent\":0}";
            long done = cur.getLong(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = cur.getLong(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            int pct = total > 0 ? (int) (done * 100 / total) : 0;
            if (pct > 99) pct = 99;
            return "{\"state\":1,\"percent\":" + pct + "}";
        } catch (Throwable t) {
            return "{\"state\":0,\"percent\":0}";
        } finally {
            if (cur != null) {
                try { cur.close(); } catch (Throwable ignored) { }
            }
        }
    }

    /** 下载完成后唤起系统安装器 */
    static boolean install(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long id = sp.getLong(KEY_ID, -1L);
        if (id <= 0) return false;
        if (!canInstall(c)) {
            if (c instanceof Activity) openPermission((Activity) c);
            return false;
        }
        DownloadManager dm = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) return false;
        try {
            Uri uri = dm.getUriForDownloadedFile(id);
            if (uri == null) return false;
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }
}
