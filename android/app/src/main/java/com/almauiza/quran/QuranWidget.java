package com.almauiza.quran;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/** The home screen widget: straight to reading, reciting, memorising or listening. */
public class QuranWidget extends AppWidgetProvider {
    private static final int[] VIEWS = {R.id.read, R.id.recite, R.id.hifz, R.id.listen};
    private static final String[] PLACES = {"mushaf", "recite", "hifz", "library"};

    @Override
    public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, views(c));
    }

    static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        for (int i = 0; i < VIEWS.length; i++) {
            Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(c.getString(R.string.launchUrl) + "#/2/" + PLACES[i]), c, LauncherActivity.class);
            v.setOnClickPendingIntent(VIEWS[i], PendingIntent.getActivity(c, 10 + i, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return v;
    }
}
