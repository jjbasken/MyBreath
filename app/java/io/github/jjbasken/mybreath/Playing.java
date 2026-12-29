package io.github.jjbasken.mybreath;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.*;
import android.os.*;

/** Keeps sound and sessions running while the phone is locked, with a Stop button in the notification. */
public class Playing extends Service {
    private static final String STOP = "io.github.jjbasken.mybreath.STOP", CHANNEL = "playing";
    private PowerManager.WakeLock lock;
    private AudioFocusRequest focus;
    private boolean noisyOn;
    private final BroadcastReceiver noisy = new BroadcastReceiver() { // headphones unplugged
        @Override public void onReceive(Context c, Intent i) { Main.send("window.stopAll&&stopAll()"); }
    };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        if (in != null && STOP.equals(in.getAction())) {
            Main.send("window.stopAll&&stopAll()");
            stopSelf();
            return START_NOT_STICKY;
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Now playing", NotificationManager.IMPORTANCE_LOW));
        String title = in == null ? null : in.getStringExtra("title");
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, Playing.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.note).setColor(0xFF0F6078)
            .setContentTitle(title == null ? "My Breath" : title).setContentText("Playing. Tap to open.").setContentIntent(open).setOngoing(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC).addAction(new Notification.Action.Builder(null, "Stop", stop).build()).build();
        startForeground(2, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        if (lock == null) {
            lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mybreath:playing");
            lock.acquire(12 * 60 * 60 * 1000L);
            registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
            noisyOn = true;
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
                .setWillPauseWhenDucked(false)
                .setOnAudioFocusChangeListener(c -> {
                    if (c == AudioManager.AUDIOFOCUS_LOSS) Main.send("window.stopAll&&stopAll()");
                    else if (c == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) Main.send("window.interrupt&&interrupt(true)");
                    else if (c == AudioManager.AUDIOFOCUS_GAIN) Main.send("window.interrupt&&interrupt(false)");
                }).build();
            getSystemService(AudioManager.class).requestAudioFocus(focus);
        }
        return START_NOT_STICKY;
    }

    @Override public void onTaskRemoved(Intent i) { stopSelf(); }

    @Override public void onDestroy() {
        if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);
        if (noisyOn) unregisterReceiver(noisy);
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }
}
