package com.almauiza.quran;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import java.util.Calendar;

/** The daily reminder: one notification at the minute the reader chose, set again after each one and after a restart. */
public class Reminder extends BroadcastReceiver {
    static final String CHANNEL = "daily";
    private static final String AT = "at";

    static SharedPreferences saved(Context c) {
        return c.getSharedPreferences("reminder", Context.MODE_PRIVATE);
    }

    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction("remind"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Minutes after midnight, or -1 for none. */
    static void set(Context c, int minute) {
        saved(c).edit().putInt(AT, minute).apply();
        plan(c);
    }

    static void plan(Context c) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        alarms.cancel(alarm(c));
        int minute = saved(c).getInt(AT, -1);
        if (minute < 0) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, minute / 60);
        next.set(Calendar.MINUTE, minute % 60);
        next.set(Calendar.SECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) next.add(Calendar.DATE, 1);
        // Within a few minutes is near enough, and needs no permission for exact alarms.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), alarm(c));
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if ("remind".equals(intent.getAction())) show(c);
        plan(c);
    }

    private static void show(Context c) {
        NotificationManagerCompat all = NotificationManagerCompat.from(c);
        if (!all.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26)
            c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.reminder), NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, LauncherActivity.class).setAction(Intent.ACTION_MAIN), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try {
            all.notify(1, new NotificationCompat.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_book)
                    .setContentTitle(c.getString(R.string.remind_title))
                    .setContentText(c.getString(R.string.remind_text))
                    .setContentIntent(open)
                    .setAutoCancel(true)
                    .build());
        } catch (SecurityException refused) {
            // The permission was taken back between the check and the call.
        }
    }
}
