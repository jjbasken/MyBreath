package io.github.jjbasken.mybreath;

import android.app.PendingIntent;
import android.content.*;
import android.content.pm.PackageInstaller;
import android.os.Build;
import java.io.*;
import java.nio.file.Files;
import java.util.concurrent.atomic.AtomicBoolean;

/** Checks for updates and hands them to Android, which only accepts one signed with the same key as this app. */
public class Updater extends BroadcastReceiver {
    private static final long EVERY = 6 * 60 * 60 * 1000L;
    private static final AtomicBoolean busy = new AtomicBoolean();

    private static File apk(Context c) { return new File(c.getCacheDir(), "update.apk"); }

    static long version(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode(); } catch (Exception e) { return Long.MAX_VALUE; }
    }

    static void check(Context c, boolean asked) {
        SharedPreferences p = c.getSharedPreferences("u", 0);
        boolean ready = p.getLong("code", 0) > version(c) && apk(c).exists();
        if (ready) Main.send("window.updateReady&&updateReady('" + p.getString("name", "") + "')");
        long since = System.currentTimeMillis() - p.getLong("last", 0);
        if (!asked && since >= 0 && since < EVERY) return;
        if (!busy.compareAndSet(false, true)) return;
        new Thread(() -> {
            try {
                Release r = Release.latest(Release.HOME);
                p.edit().putLong("last", System.currentTimeMillis()).apply();
                if (r == null || r.code <= version(c)) {
                    apk(c).delete();
                    if (asked) Main.send("toast('You have the latest version')");
                    return;
                }
                r.download(Release.HOME, apk(c));
                p.edit().putLong("code", r.code).putString("name", r.name).apply();
                Main.send("window.updateReady&&updateReady('" + r.name + "')"); // name is digits and dots only
            } catch (Exception e) {
                if (asked) Main.send("toast('Could not check for updates. Are you online?')");
            } finally { busy.set(false); }
        }).start();
    }

    static void install(Context c) {
        new Thread(() -> {
            PackageInstaller pi = c.getPackageManager().getPackageInstaller();
            int id = -1;
            try {
                PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                sp.setAppPackageName(c.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                id = pi.createSession(sp);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    try (OutputStream o = s.openWrite("app", 0, apk(c).length())) { Files.copy(apk(c).toPath(), o); s.fsync(o); }
                    int f = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0); // Android fills in the result
                    s.commit(PendingIntent.getBroadcast(c, 9, new Intent(c, Updater.class), f).getIntentSender());
                }
            } catch (Exception e) {
                if (id >= 0) try { pi.abandonSession(id); } catch (Exception x) { /* already gone */ }
                Main.send("toast('The update could not be installed')");
            }
        }).start();
    }

    @Override public void onReceive(Context c, Intent in) {
        int st = in.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = in.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) try { c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { Main.send("toast('The update could not be installed')"); }
        } else if (st != PackageInstaller.STATUS_SUCCESS && st != PackageInstaller.STATUS_FAILURE_ABORTED) Main.send("toast('The update could not be installed')");
    }
}
