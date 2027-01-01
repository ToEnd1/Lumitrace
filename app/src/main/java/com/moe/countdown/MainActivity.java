package com.moe.countdown;

import android.Manifest;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.ExifInterface;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Map;

public class MainActivity extends Activity {

    private WebView web;
    private FrameLayout root;
    private FrameLayout frame;
    private long lastRendererCrashAt = 0;
    private int rendererCrashCount = 0;
    private static final String UPDATE_URL = "https://37rnn4ljbto3gh8kkjv.traesite.cn/version.json";
    private ValueCallback<Uri[]> fileCallback;
    private boolean pageReady = false;
    private String pendingEid = null;
    private String pendingShortcut = null;
    private static final int REQ_FILE = 1001;
    private static final int REQ_NOTIFY = 1002;
    private static final int REQ_UNLOCK = 1003;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Reminders.ensureChannel(this);
        Reminders.ensurePeriodic(this);

        root = new FrameLayout(this);
        root.setBackgroundColor(pageBg());
        setContentView(root);

        createWeb();
        applyHighRefreshRate();
        handleIntent(getIntent());
    }

    /**
     * 把窗口刷新率提到这块屏幕支持的最高值（120Hz 屏就是 120Hz）。
     * <p>
     * Android 默认会给普通应用分配 60Hz 的显示模式，WebView 再快也只能按 60 帧出图，
     * 所以这里显式挑「和当前分辨率相同、刷新率最高」的显示模式，并给一个刷新率偏好提示。
     * 只在 90Hz 以上才处理；退到后台立刻交还给系统，避免待机时白白耗电。
     */
    @SuppressWarnings("deprecation")
    private void applyHighRefreshRate() {
        try {
            Display display = getWindowManager().getDefaultDisplay();
            if (display == null) return;
            Display.Mode current = display.getMode();
            if (current == null) return;
            Display.Mode best = current;
            for (Display.Mode mode : display.getSupportedModes()) {
                // 只比较同分辨率的模式，避免为了高刷把屏幕降到低分辨率
                if (mode.getPhysicalWidth() == current.getPhysicalWidth()
                        && mode.getPhysicalHeight() == current.getPhysicalHeight()
                        && mode.getRefreshRate() > best.getRefreshRate()) {
                    best = mode;
                }
            }
            float rate = best.getRefreshRate();
            if (rate < 90f) return;
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            boolean changed = false;
            // preferredDisplayModeId 是真正决定显示模式的；preferredRefreshRate 只是辅助提示
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && lp.preferredDisplayModeId != best.getModeId()) {
                lp.preferredDisplayModeId = best.getModeId();
                changed = true;
            }
            if (Math.abs(lp.preferredRefreshRate - rate) > 0.1f) {
                lp.preferredRefreshRate = rate;
                changed = true;
            }
            if (changed) getWindow().setAttributes(lp);
        } catch (Throwable ignored) { }
    }

    /** 退到后台把刷新率选择交还系统 */
    @SuppressWarnings("deprecation")
    private void releaseHighRefreshRate() {
        try {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            if (lp.preferredDisplayModeId == 0 && lp.preferredRefreshRate == 0f) return;
            lp.preferredDisplayModeId = 0;
            lp.preferredRefreshRate = 0f;
            getWindow().setAttributes(lp);
        } catch (Throwable ignored) { }
    }

    /** 建（或重建）界面用的 WebView：首次启动和渲染进程被系统回收后都走这里 */
    private void createWeb() {
        frame = new FrameLayout(this);
        frame.setBackgroundColor(pageBg());
        web = new WebView(this);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        web.setLayoutParams(lp);
        frame.addView(web, lp);
        root.addView(frame, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setDefaultTextEncodingName("UTF-8");
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setBackgroundColor(pageBg());

        web.addJavascriptInterface(new Bridge(), "Native");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                dispatchPending();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception ignored) { }
                    return true;
                }
                return false;
            }

            /** 渲染进程被系统回收（多半是内存吃紧）：换一个 WebView 重新加载，别让 App 一起退出 */
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                boolean crashed = detail != null && detail.didCrash();
                pageReady = false;
                try {
                    if (view != null && frame != null) frame.removeAllViews();
                    if (view != null) {
                        view.removeJavascriptInterface("Native");
                        view.destroy();
                    }
                } catch (Throwable ignored) { }
                // 数据都在 localStorage / IndexedDB 里，重新加载即可恢复
                if (crashed) {
                    long now = System.currentTimeMillis();
                    // 60 秒内连续崩溃才算同一轮，隔久了重新计数
                    rendererCrashCount = (now - lastRendererCrashAt < 60000) ? rendererCrashCount + 1 : 1;
                    lastRendererCrashAt = now;
                }
                // 连崩三次说明自动重载也救不回来，停下来让用户手动决定，别陷入无限重启
                if (rendererCrashCount >= 3) {
                    showRecovery();
                    return true;
                }
                recreateWeb();
                if (crashed) {
                    Toast.makeText(MainActivity.this, "界面刚才出了点状况，已经重新载入",
                            Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb,
                                             FileChooserParams params) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = params != null ? params.getAcceptTypes() : null;
                String type = "*/*";
                if (types != null && types.length > 0 && types[0] != null && types[0].length() > 0) {
                    type = types[0];
                }
                i.setType(type);
                try {
                    startActivityForResult(Intent.createChooser(i, "选择文件"), REQ_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        web.loadUrl("file:///android_asset/web/index.html");
    }

    /** 换一个新的 WebView 接到界面上，并重新加载页面 */
    private void recreateWeb() {
        if (frame != null) root.removeView(frame);
        frame = null;
        web = null;
        createWeb();
    }

    /**
     * 渲染进程反复崩溃时的兜底界面。
     * 不再自动重载（否则会陷入「崩 → 重载 → 再崩」的死循环），给用户一个明确出口。
     * 数据都在 localStorage / IndexedDB，重新加载即可恢复，不会丢。
     */
    private void showRecovery() {
        pageReady = false;
        try {
            if (web != null) {
                web.removeJavascriptInterface("Native");
                web.destroy();
            }
        } catch (Throwable ignored) { }
        web = null;
        frame = null;
        if (root == null) return;
        root.removeAllViews();

        final int bg = pageBg();
        boolean dark = (((bg >> 16) & 0xff) * 299 + ((bg >> 8) & 0xff) * 587 + (bg & 0xff) * 114) < 128000;
        int fg = Color.parseColor(dark ? "#F2EDE7" : "#3F4B52");
        float d = getResources().getDisplayMetrics().density;

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(bg);
        int pad = (int) (30 * d);
        box.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("界面没能正常加载");
        title.setTextSize(18f);
        title.setTextColor(fg);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView sub = new TextView(this);
        sub.setText("日子都还在本机，重新加载就能恢复。");
        sub.setTextSize(14f);
        sub.setTextColor(fg);
        sub.setAlpha(0.66f);
        sub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sp.topMargin = (int) (10 * d);
        box.addView(sub, sp);

        Button retry = new Button(this);
        retry.setText("重新加载");
        retry.setAllCaps(false);
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.topMargin = (int) (22 * d);
        retry.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                rendererCrashCount = 0;
                lastRendererCrashAt = 0;
                if (root != null) root.removeAllViews();
                createWeb();
            }
        });
        box.addView(retry, bp);

        root.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // 内存吃紧时让页面把图片 dataURL 与飘落画布放掉，数据本体还在 IndexedDB
        if (level >= TRIM_MEMORY_RUNNING_LOW) {
            evalJs("window.__lowMem&&window.__lowMem()");
        }
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        evalJs("window.__lowMem&&window.__lowMem()");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null && "moe".equals(data.getScheme())) {
            String name = data.getLastPathSegment();
            if (name != null && name.length() > 0) pendingShortcut = name;
        }
        final String eid = intent.getStringExtra("eid");
        if (eid != null) {
            intent.removeExtra("eid");
            pendingEid = eid;
        }
        if (pageReady) dispatchPending();
    }

    /** 页面就绪后把通知点击 / 桌面快捷方式交给前端 */
    private void dispatchPending() {
        if (pendingEid == null && pendingShortcut == null) return;
        final String eid = pendingEid == null ? null : pendingEid.replace("'", "");
        final String sc = pendingShortcut == null ? null : pendingShortcut.replace("'", "");
        pendingEid = null;
        pendingShortcut = null;
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (eid != null) evalJs("window.__openEvent&&window.__openEvent('" + eid + "')");
                if (sc != null) evalJs("window.__shortcut&&window.__shortcut('" + sc + "')");
            }
        }, 350);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCallback == null) return;
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
            return;
        }
        if (requestCode == REQ_UNLOCK) {
            final boolean ok = resultCode == RESULT_OK;
            evalJs("window.__onUnlock&&window.__onUnlock(" + ok + ")");
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onDestroy() {
        // 先停加载、把 WebView 从容器里摘下来再 destroy，否则容易报 "destroy while attached" 并漏内存
        if (web != null) {
            try { web.stopLoading(); } catch (Throwable ignored) { }
            try { if (frame != null) frame.removeAllViews(); } catch (Throwable ignored) { }
            try { web.removeJavascriptInterface("Native"); } catch (Throwable ignored) { }
            try { web.destroy(); } catch (Throwable ignored) { }
            web = null;
        }
        super.onDestroy();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // 回到前台恢复 WebView 的渲染与脚本，和页面里的 app-hidden 暂停配套
        if (web != null) {
            try { web.onResume(); } catch (Throwable ignored) { }
        }
        // 从后台回来重新申请高刷：有些系统会在切后台时把显示模式改回 60Hz
        applyHighRefreshRate();
        // 从「安装未知应用」等设置页回来时，让前端知道可以继续了
        if (pageReady) {
            web.postDelayed(new Runnable() {
                @Override
                public void run() {
                    evalJs("window.__onResume&&window.__onResume()");
                }
            }, 260);
        }
    }

    @Override
    protected void onPause() {
        // 退到后台就停掉 WebView 的渲染和定时器，别在后台偷偷跑动画耗电
        if (web != null) {
            try { web.onPause(); } catch (Throwable ignored) { }
        }
        releaseHighRefreshRate();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        evalJs("window.__onBack&&window.__onBack()");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_NOTIFY) {
            boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            evalJs("window.__onNotifyPermission&&window.__onNotifyPermission(" + ok + ")");
        }
    }

    private void evalJs(final String code) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    web.evaluateJavascript(code, null);
                } catch (Exception ignored) { }
            }
        });
    }

    /**
     * 页面底色：由前端 setBars 时一并写进来并持久化。
     * 冷启动、WebView 重建、滚到边缘时都用这个颜色，深色模式就不会先闪一下米白。
     */
    private int pageBg() {
        return getSharedPreferences("ui", MODE_PRIVATE)
                .getInt("pageBg", Color.parseColor("#FAF7F2"));
    }

    private void paintPageBg(int color) {
        try {
            getSharedPreferences("ui", MODE_PRIVATE).edit().putInt("pageBg", color).apply();
        } catch (Throwable ignored) { }
        if (root != null) root.setBackgroundColor(color);
        if (frame != null) frame.setBackgroundColor(color);
        if (web != null) web.setBackgroundColor(color);
    }

    private void setBars(String hex, final boolean darkIcons) {
        final int color;
        try {
            color = Color.parseColor(hex);
        } catch (Exception e) {
            return;
        }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window w = getWindow();
                w.setStatusBarColor(color);
                w.setNavigationBarColor(color);
                paintPageBg(color);
                View decor = w.getDecorView();
                int flags = decor.getSystemUiVisibility();
                if (darkIcons) {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) {
                        flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    }
                } else {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) {
                        flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    }
                }
                decor.setSystemUiVisibility(flags);
            }
        });
    }

    // ---------------- 图片与文件 ----------------

    private Bitmap decodeDataUrl(String dataUrl, int maxSide) {
        try {
            int idx = dataUrl.indexOf("base64,");
            String b64 = idx >= 0 ? dataUrl.substring(idx + 7) : dataUrl;
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
            int sample = 1;
            int bigger = Math.max(o.outWidth, o.outHeight);
            while (bigger / sample > maxSide * 2) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o2);
        } catch (Throwable t) {
            return null;
        }
    }

    private String savePngToGallery(Bitmap bmp, String name) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name + ".png");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CountDown");
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return null;
                OutputStream os = getContentResolver().openOutputStream(uri);
                if (os == null) {
                    getContentResolver().delete(uri, null, null);
                    return null;
                }
                bmp.compress(Bitmap.CompressFormat.PNG, 100, os);
                os.close();
                v.clear();
                v.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(uri, v, null, null);
                return Environment.DIRECTORY_PICTURES + "/CountDown/" + name + ".png";
            }
            File dir = new File(getExternalFilesDir(Environment.DIRECTORY_PICTURES), "CountDown");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, name + ".png");
            FileOutputStream fos = new FileOutputStream(f);
            bmp.compress(Bitmap.CompressFormat.PNG, 100, fos);
            fos.close();
            MediaScannerConnection.scanFile(this, new String[]{f.getAbsolutePath()}, null, null);
            return f.getAbsolutePath();
        } catch (Throwable t) {
            return null;
        }
    }

    private String writeCachePng(Bitmap bmp, String name) {
        try {
            File dir = new File(getCacheDir(), "share");
            if (!dir.exists()) dir.mkdirs();
            // 分享图一张就好几 MB，只留最近 8 张，别让缓存目录无限长
            File[] olds = dir.listFiles();
            if (olds != null && olds.length >= 8) {
                java.util.Arrays.sort(olds, new java.util.Comparator<File>() {
                    @Override
                    public int compare(File a, File b) {
                        return Long.compare(a.lastModified(), b.lastModified());
                    }
                });
                for (int i = 0; i <= olds.length - 8; i++) {
                    //noinspection ResultOfMethodCallIgnored
                    olds[i].delete();
                }
            }
            File f = new File(dir, name + ".png");
            FileOutputStream fos = new FileOutputStream(f);
            bmp.compress(Bitmap.CompressFormat.PNG, 100, fos);
            fos.close();
            return f.getAbsolutePath();
        } catch (Throwable t) {
            return null;
        }
    }

    // ---------------- JS 桥 ----------------

    private class Bridge {

        @JavascriptInterface
        public void toast(final String msg) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null) return;
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(ms);
                }
            } catch (Throwable ignored) { }
        }

        @JavascriptInterface
        public void saveImage(String dataUrl, String name) {
            Bitmap bmp = decodeDataUrl(dataUrl, 1600);
            if (bmp == null) {
                toast("图片生成失败");
                return;
            }
            String path = savePngToGallery(bmp, name);
            toast(path != null ? "已保存到相册 " + path : "保存失败，请检查存储权限");
        }

        @JavascriptInterface
        public void shareImage(String dataUrl, String name) {
            Bitmap bmp = decodeDataUrl(dataUrl, 1600);
            if (bmp == null) {
                toast("图片生成失败");
                return;
            }
            String path = writeCachePng(bmp, name);
            if (path == null) {
                toast("分享失败");
                return;
            }
            try {
                // 用 Builder 编码路径：中文文件名直接拼字符串会变成非法 URI
                Uri uri = new Uri.Builder()
                        .scheme("content")
                        .authority(ShareProvider.AUTHORITY)
                        .appendPath(name + ".png")
                        .build();
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("image/png");
                i.putExtra(Intent.EXTRA_STREAM, uri);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(i, "分享到"));
            } catch (Throwable t) {
                toast("没有可用的分享应用");
            }
        }

        @JavascriptInterface
        public void saveTextFile(String name, String mime, String content) {
            try {
                byte[] bytes = content.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CountDown");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) {
                        toast("保存失败，请检查存储权限");
                        return;
                    }
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(bytes);
                    os.close();
                    toast("已保存到 下载/CountDown/" + name);
                } else {
                    File dir = new File(getExternalFilesDir(null), "backup");
                    if (!dir.exists()) dir.mkdirs();
                    File f = new File(dir, name);
                    FileOutputStream fos = new FileOutputStream(f);
                    fos.write(bytes);
                    fos.close();
                    toast("已保存到 " + f.getAbsolutePath());
                }
            } catch (Throwable t) {
                toast("保存失败：" + t.getMessage());
            }
        }

        @JavascriptInterface
        public void shareText(String text) {
            try {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, "分享到"));
            } catch (Throwable t) {
                toast("没有可用的分享应用");
            }
        }

        @JavascriptInterface
        public void scheduleReminder(String id, String wall, String title, String text, String eid) {
            Reminders.schedule(MainActivity.this, id, wall, title, text, eid);
        }

        @JavascriptInterface
        public void setWidgetData(String json) {
            try {
                getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE)
                        .edit().putString(Widgets.KEY, json).apply();
                Widgets.refreshAll(MainActivity.this);
                Widgets.ensureTick(MainActivity.this);
            } catch (Throwable ignored) { }
        }

        /** 每个小组件单独绑定的日子：{widgetId: eventId} */
        @JavascriptInterface
        public String widgetBindings() {
            try {
                SharedPreferences sp = getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
                org.json.JSONObject out = new org.json.JSONObject();
                for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
                    String k = e.getKey();
                    if (!k.startsWith("bind_")) continue;
                    String v = String.valueOf(e.getValue());
                    if (v.length() == 0) continue;
                    out.put(k.substring(5), v);
                }
                return out.toString();
            } catch (Throwable t) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void cancelReminder(String prefix) {
            Reminders.cancelPrefix(MainActivity.this, prefix);
        }

        @JavascriptInterface
        public boolean canNotify() {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
            android.app.NotificationManager nm = (android.app.NotificationManager)
                    getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || !nm.areNotificationsEnabled()) return false;
            if (Build.VERSION.SDK_INT >= 26) {
                android.app.NotificationChannel ch = nm.getNotificationChannel(Reminders.CHANNEL);
                return ch == null || ch.getImportance() != android.app.NotificationManager.IMPORTANCE_NONE;
            }
            return true;
        }

        @JavascriptInterface
        public boolean requestNotify() {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
                    }
                });
                return true;
            }
            return false;
        }

        @JavascriptInterface
        public boolean canExactAlarm() {
            if (Build.VERSION.SDK_INT >= 31) {
                android.app.AlarmManager am =
                        (android.app.AlarmManager) getSystemService(Context.ALARM_SERVICE);
                return am != null && am.canScheduleExactAlarms();
            }
            return true;
        }

        @JavascriptInterface
        public void openExactAlarmSettings() {
            try {
                Intent i;
                if (Build.VERSION.SDK_INT >= 31) {
                    i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.parse("package:" + getPackageName()));
                } else {
                    i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + getPackageName()));
                }
                startActivity(i);
            } catch (Throwable t) {
                openAppSettings();
            }
        }

        @JavascriptInterface
        public void openAppSettings() {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + getPackageName()));
                startActivity(i);
            } catch (Throwable ignored) { }
        }

        @JavascriptInterface
        public void openNotifySettings() {
            try {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                startActivity(i);
            } catch (Throwable t) {
                openAppSettings();
            }
        }

        @JavascriptInterface
        public boolean isBatteryOptIgnored() {
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    android.os.PowerManager pm =
                            (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                    return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
                }
            } catch (Throwable ignored) { }
            return true;
        }

        @JavascriptInterface
        public void requestIgnoreBattery() {
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName()));
                    startActivity(i);
                    return;
                }
            } catch (Throwable ignored) { }
            openAppSettings();
        }

        @JavascriptInterface
        public void openAutoStart() {
            String[][] targets = new String[][]{
                    {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                    {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                    {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                    {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
                    {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                    {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
                    {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"}
            };
            for (String[] t : targets) {
                try {
                    Intent i = new Intent();
                    i.setComponent(new android.content.ComponentName(t[0], t[1]));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                    return;
                } catch (Throwable ignored) { }
            }
            openAppSettings();
        }

        @JavascriptInterface
        public void setBars(String hex, boolean darkIcons) {
            MainActivity.this.setBars(hex, darkIcons);
        }

        /** 设备是否设置了锁屏密码 / 指纹 / 面容 */
        @JavascriptInterface
        public boolean canUnlock() {
            try {
                if (Build.VERSION.SDK_INT < 21) return false;
                KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                return km != null && km.isDeviceSecure();
            } catch (Throwable t) {
                return false;
            }
        }

        /** 拉起系统验证界面，结果通过 window.__onUnlock(ok) 回调 */
        @JavascriptInterface
        public boolean unlock() {
            try {
                if (Build.VERSION.SDK_INT < 21) return false;
                final KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                if (km == null || !km.isDeviceSecure()) return false;
                final Intent i = km.createConfirmDeviceCredentialIntent(
                        "解锁溯流光", "验证指纹、面容或锁屏密码");
                if (i == null) return false;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            startActivityForResult(i, REQ_UNLOCK);
                        } catch (Throwable t) {
                            evalJs("window.__onUnlock&&window.__onUnlock(false)");
                        }
                    }
                });
                return true;
            } catch (Throwable t) {
                return false;
            }
        }

        @JavascriptInterface
        public String version() {
            return BuildInfo.VERSION_NAME;
        }

        @JavascriptInterface
        public int buildCode() {
            return BuildInfo.VERSION_CODE;
        }

        @JavascriptInterface
        public int sdkInt() {
            return Build.VERSION.SDK_INT;
        }

        /* 当前桌面是否支持「从应用内直接把小组件放到桌面」 */
        @JavascriptInterface
        public boolean canPinWidget() {
            if (Build.VERSION.SDK_INT < 26) return false;
            try {
                AppWidgetManager m = AppWidgetManager.getInstance(MainActivity.this);
                return m != null && m.isRequestPinAppWidgetSupported();
            } catch (Throwable t) {
                return false;
            }
        }

        /* 系统真正注册了哪些样式（部分 ROM 会丢掉个别 provider），逗号分隔的样式序号 */
        @JavascriptInterface
        public String installedWidgetStyles() {
            StringBuilder sb = new StringBuilder();
            try {
                AppWidgetManager m = AppWidgetManager.getInstance(MainActivity.this);
                java.util.HashSet<String> names = new java.util.HashSet<>();
                for (android.appwidget.AppWidgetProviderInfo info : m.getInstalledProviders()) {
                    if (info != null && info.provider != null) {
                        names.add(info.provider.getClassName());
                    }
                }
                for (int i = 0; i < 8; i++) {
                    if (names.contains(Widgets.cls(i).getName())) {
                        if (sb.length() > 0) sb.append(',');
                        sb.append(i);
                    }
                }
            } catch (Throwable ignored) { }
            return sb.toString();
        }

        /* 当前默认桌面包名，用来给出对应的添加入口说法 */
        @JavascriptInterface
        public String launcherPackage() {
            try {
                Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
                android.content.pm.ResolveInfo ri = getPackageManager().resolveActivity(i, 0);
                if (ri != null && ri.activityInfo != null) return ri.activityInfo.packageName;
            } catch (Throwable ignored) { }
            return "";
        }

        /* 打开时检查更新：拉取 version.json，回到主线程交给页面处理 */
        @JavascriptInterface
        public void checkUpdate() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String body = null, err = "";
                    HttpURLConnection con = null;
                    try {
                        URL u = new URL(UPDATE_URL);
                        con = (HttpURLConnection) u.openConnection();
                        con.setConnectTimeout(5000);
                        con.setReadTimeout(5000);
                        con.setInstanceFollowRedirects(true);
                        con.setRequestProperty("Accept", "application/json");
                        int code = con.getResponseCode();
                        java.io.InputStream is = code >= 400 ? con.getErrorStream() : con.getInputStream();
                        if (is != null) {
                            ByteArrayOutputStream bos = new ByteArrayOutputStream();
                            byte[] buf = new byte[2048];
                            int n;
                            while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                            is.close();
                            body = new String(bos.toByteArray(), "UTF-8");
                        }
                        if (code >= 400) err = "HTTP " + code;
                    } catch (Throwable t) {
                        err = String.valueOf(t.getMessage());
                    } finally {
                        if (con != null) con.disconnect();
                    }
                    final String payload = body == null ? "" : body;
                    final String fail = err;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            try {
                                String js = "window.__onUpdate&&window.__onUpdate("
                                        + JSONObject.quote(payload) + "," + JSONObject.quote(fail) + ")";
                                web.evaluateJavascript(js, null);
                            } catch (Throwable ignored) { }
                        }
                    });
                }
            }, "update-check").start();
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            try {
                if (url == null || url.length() == 0) return;
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Throwable t) {
                toast("没法打开浏览器");
            }
        }

        @JavascriptInterface
        public String platform() {
            return "android";
        }

        /* 应用内下载更新包：0 已开始 / 1 需要授权「安装未知应用」/ 2 失败 */
        @JavascriptInterface
        public int downloadApk(final String url) {
            return ApkInstaller.download(MainActivity.this, url);
        }

        @JavascriptInterface
        public boolean canInstallApk() {
            return ApkInstaller.canInstall(MainActivity.this);
        }

        /* 下载进度：{"state":0-3,"percent":0-100} */
        @JavascriptInterface
        public String apkStatus() {
            return ApkInstaller.status(MainActivity.this);
        }

        /* 下载完成后唤起系统安装器 */
        @JavascriptInterface
        public boolean installApk() {
            return ApkInstaller.install(MainActivity.this);
        }

        /* 请求系统把小组件固定到桌面，结果通过 window.__onPinResult 回传 */
        @JavascriptInterface
        public void pinWidget(final int style, final String eid) {
            // 必须在主线程发起：桥线程调用时部分桌面会直接忽略请求
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pinWidgetOnUi(style, eid);
                }
            });
        }

        private void pinWidgetOnUi(final int style, final String eid) {
            if (Build.VERSION.SDK_INT < 26) {
                evalJs("window.__onPinResult&&window.__onPinResult(1)");
                return;
            }
            final AppWidgetManager manager = AppWidgetManager.getInstance(MainActivity.this);
            if (manager == null || !manager.isRequestPinAppWidgetSupported()) {
                evalJs("window.__onPinResult&&window.__onPinResult(1)");
                return;
            }
            final ComponentName provider = new ComponentName(MainActivity.this, Widgets.cls(style));
            final int before = manager.getAppWidgetIds(provider).length;
            try {
                SharedPreferences sp = getSharedPreferences(Widgets.PREFS, MODE_PRIVATE);
                sp.edit().putString("pending_pin_eid", eid == null ? "" : eid)
                        .putLong("pending_pin_at", System.currentTimeMillis()).apply();

                // Android 12+ 系统要回填 EXTRA_APPWIDGET_ID，回调必须可变且为显式 Intent；
                // targetSdk 34 起可变 PendingIntent 禁止隐式 Intent，这里显式指定组件。
                Intent done = new Intent(MainActivity.this, WidgetPinReceiver.class);
                done.setPackage(getPackageName());
                done.putExtra("eid", eid == null ? "" : eid);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
                PendingIntent callback = PendingIntent.getBroadcast(
                        MainActivity.this, 4200 + style + (int) (System.currentTimeMillis() % 1000), done, flags);

                boolean ok = manager.requestPinAppWidget(provider, null, callback);
                if (!ok) {
                    sp.edit().remove("pending_pin_eid").remove("pending_pin_at").apply();
                    evalJs("window.__onPinResult&&window.__onPinResult(2)");
                    return;
                }
                // 接口返回 true 不代表桌面真的放了组件：稍后回查数量，没变就如实报告
                new android.os.Handler(getMainLooper()).postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        int after = manager.getAppWidgetIds(provider).length;
                        evalJs("window.__onPinResult&&window.__onPinResult(" + (after > before ? 0 : 3) + ")");
                    }
                }, 1800L);
            } catch (Throwable t) {
                evalJs("window.__onPinResult&&window.__onPinResult(2)");
            }
        }

        @JavascriptInterface
        public void finish() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    finishAndRemoveTask();
                }
            });
        }
    }
}
