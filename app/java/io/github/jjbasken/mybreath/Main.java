package io.github.jjbasken.mybreath;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONObject;

/** Hosts the bundled page and gives it the few things a web page cannot do by itself. */
public class Main extends Activity {
    private static final int EXPORT = 1, IMPORT = 2, ALLOW = 4;
    private static Main live;
    private boolean playing;
    private Web web;

    /** A page is normally slowed or silenced once its window is hidden. While something is playing, it is told it is still visible. */
    private class Web extends WebView {
        private int real = View.VISIBLE;
        Web(Context c) { super(c); }
        @Override protected void onWindowVisibilityChanged(int v) { real = v; super.onWindowVisibilityChanged(playing ? View.VISIBLE : v); }
        void sync() { super.onWindowVisibilityChanged(playing ? View.VISIBLE : real); }
    }

    static void send(String code) { Main m = live; if (m != null) m.js(code); }
    private TextToSpeech tts;
    private volatile boolean ttsReady;
    private volatile String insets = "0,0";
    private String pending;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b != null) pending = b.getString("pending");
        live = this;
        web = new Web(this);
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true); // only the updater goes online, never the page
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setOnApplyWindowInsetsListener((v, in) -> {
            float d = getResources().getDisplayMetrics().density;
            int top = Math.round(in.getSystemWindowInsetTop() / d), bottom = Math.round(in.getSystemWindowInsetBottom() / d);
            insets = top + "," + bottom;
            js("window.setInsets&&setInsets(" + insets + ")");
            return in;
        });
        setContentView(web);
        bars();
        web.loadUrl("file:///android_asset/index.html");
        tts = new TextToSpeech(this, st -> {
            if (st != TextToSpeech.SUCCESS || tts == null) return;
            tts.setLanguage(Locale.ENGLISH);
            tts.setSpeechRate(0.85f);
            ttsReady = true;
        });
    }

    private void js(String code) { runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript(code, null); }); }

    private void bars() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        web.setBackgroundColor(Color.parseColor(night ? "#0A1B22" : "#FFFAF7"));
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (!night) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(f);
    }

    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); bars(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("pending", pending); }

    @Override protected void onStart() { super.onStart(); js("window.autoCheck&&autoCheck()"); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.appBack?appBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        if (live == this) live = null;
        stopService(new Intent(this, Playing.class));
        if (tts != null) tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == ALLOW) { if (getPackageManager().canRequestPackageInstalls()) Updater.install(this); return; }
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        try {
            if (req == EXPORT && pending != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(pending.getBytes(StandardCharsets.UTF_8)); }
                js("toast('Backup saved')");
            } else if (req == IMPORT) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                try (InputStream i = getContentResolver().openInputStream(u)) {
                    byte[] buf = new byte[8192];
                    for (int n; (n = i.read(buf)) > 0; ) { o.write(buf, 0, n); if (o.size() > 20_000_000) throw new IOException("too large"); }
                }
                js("restore(" + JSONObject.quote(new String(o.toByteArray(), StandardCharsets.UTF_8)) + ")");
            }
        } catch (Exception e) { js("toast('That did not work. Try another folder or file.')"); }
    }

    private void askNotify() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 3);
    }

    private void open(Intent i, int code) {
        try { startActivityForResult(i, code); } catch (Exception e) { js("toast('No file picker found on this device')"); }
    }

    class Bridge {
        @JavascriptInterface public String insets() { return insets; }

        @JavascriptInterface public void keepOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** Starts or stops the service that lets playback continue with the screen off. */
        @JavascriptInterface public void background(boolean on, String title) {
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                Intent i = new Intent(Main.this, Playing.class).putExtra("title", title);
                boolean ok = on;
                try { if (on) startService(i); else stopService(i); } catch (RuntimeException e) { ok = playing && on; }
                playing = ok;
                web.sync();
            });
        }

        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void checkUpdate(boolean asked) { Updater.check(getApplicationContext(), asked); }

        @JavascriptInterface public void installUpdate() {
            runOnUiThread(() -> {
                if (getPackageManager().canRequestPackageInstalls()) { Updater.install(getApplicationContext()); return; }
                try { startActivityForResult(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())), ALLOW); }
                catch (Exception e) { js("toast('Allow My Breath to install apps in Android settings first')"); }
            });
        }

        @JavascriptInterface public void askNotify() { runOnUiThread(Main.this::askNotify); }

        @JavascriptInterface public void vibrate(String csv) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            String[] p = csv.split(",");
            long[] t = new long[p.length];
            for (int i = 0; i < p.length; i++) t[i] = Long.parseLong(p[i]);
            v.vibrate(VibrationEffect.createWaveform(t, -1));
        }

        @JavascriptInterface public void speak(String t) { if (ttsReady) tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "s"); }
        @JavascriptInterface public void hush() { if (ttsReady) tts.stop(); }

        @JavascriptInterface public void reminders(String csv) {
            Reminder.save(Main.this, csv);
            if (!csv.isEmpty()) runOnUiThread(Main.this::askNotify);
        }

        @JavascriptInterface public void exportBackup(String json, String name) {
            runOnUiThread(() -> {
                pending = json;
                open(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), EXPORT);
            });
        }

        @JavascriptInterface public void importBackup() {
            runOnUiThread(() -> open(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), IMPORT));
        }
    }
}
