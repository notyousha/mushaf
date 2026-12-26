package com.almauiza.quran;

import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.TileService;
import android.view.KeyEvent;

/** Play or pause from Quick Settings. */
public class PlayTile extends TileService {
    @Override
    public void onClick() {
        if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PlayerActivity.press(this, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        else startActivityAndCollapse(new Intent(this, PlayerActivity.class).putExtra("key", KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
