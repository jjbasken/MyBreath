package io.github.jjbasken.mybreath;

import android.app.*;
import android.content.*;
import java.util.Calendar;

/** Daily reminders. Each alarm schedules its next day when it fires, and all are restored after a reboot. */
public class Reminder extends BroadcastReceiver {
    private static final int MAX = 6;
    private static final String FIRE = "io.github.jjbasken.mybreath.FIRE", CHANNEL = "reminders";

    static void save(Context c, String csv) {
        c.getSharedPreferences("r", 0).edit().putString("times", csv).apply();
        schedule(c, csv);
    }

    private static void schedule(Context c, String csv) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        String[] t = csv.isEmpty() ? new String[0] : csv.split(",");
        for (int i = 0; i < MAX; i++) {
            PendingIntent p = PendingIntent.getBroadcast(c, i, new Intent(c, Reminder.class).setAction(FIRE), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            am.cancel(p);
            if (i >= t.length) continue;
            String[] hm = t[i].split(":");
            Calendar k = Calendar.getInstance();
            k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
            k.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
            k.set(Calendar.SECOND, 0);
            k.set(Calendar.MILLISECOND, 0);
            if (k.getTimeInMillis() <= System.currentTimeMillis()) k.add(Calendar.DATE, 1);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), p);
        }
    }

    @Override public void onReceive(Context c, Intent in) {
        if (FIRE.equals(in.getAction())) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT));
            PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
            nm.notify(1, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.note).setColor(0xFF0F6078)
                .setContentTitle("Time for a breather").setContentText("A few slow breaths, whenever you are ready.").setContentIntent(open).setAutoCancel(true).build());
        }
        schedule(c, c.getSharedPreferences("r", 0).getString("times", ""));
    }
}
