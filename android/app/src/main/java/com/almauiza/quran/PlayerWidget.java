package com.almauiza.quran;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.KeyEvent;
import android.widget.RemoteViews;

/** The player on the home screen: the surah before, play or pause, the surah after. */
public class PlayerWidget extends AppWidgetProvider {
    static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.player_widget);
        v.setOnClickPendingIntent(R.id.previous, PlayerActivity.press(c, KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        v.setOnClickPendingIntent(R.id.play, PlayerActivity.press(c, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        v.setOnClickPendingIntent(R.id.next, PlayerActivity.press(c, KeyEvent.KEYCODE_MEDIA_NEXT));
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, views(c));
    }
}
