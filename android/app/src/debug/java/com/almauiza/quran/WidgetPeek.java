package com.almauiza.quran;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RemoteViews;
import java.io.FileOutputStream;

/** Test builds only: both widgets and the one-colour icon, as a home screen holds them, and a picture of them. */
public class WidgetPeek extends Activity {
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        float dp = getResources().getDisplayMetrics().density;
        LinearLayout all = new LinearLayout(this);
        all.setOrientation(LinearLayout.VERTICAL);
        all.setGravity(Gravity.CENTER);
        all.setBackgroundColor(0xFF6F8F8A);
        for (RemoteViews v : new RemoteViews[] {PlayerWidget.views(this), QuranWidget.views(this)}) {
            LinearLayout.LayoutParams at = new LinearLayout.LayoutParams((int) (300 * dp), (int) (72 * dp));
            at.setMargins(0, 0, 0, (int) (24 * dp));
            all.addView(v.apply(this, all), at);
        }
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.ic_launcher_mono);
        all.addView(icon, new LinearLayout.LayoutParams((int) (108 * dp), (int) (108 * dp)));
        setContentView(all);
        all.postDelayed(() -> save(all), 1500);
    }

    private void save(View v) {
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
        try (FileOutputStream out = openFileOutput("peek.png", MODE_PRIVATE)) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (java.io.IOException e) {
            throw new RuntimeException(e);
        }
    }
}
