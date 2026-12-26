package com.almauiza.quran;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;

/**
 * One press on the home screen player or the Quick Settings button, passed on as the key on a headset would be.
 * Nothing is drawn. It is an activity so that a press which starts no sound can open the app instead of doing nothing.
 */
public class PlayerActivity extends Activity {
    static PendingIntent press(Context c, int key) {
        Intent i = new Intent(c, PlayerActivity.class).putExtra("key", key).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, key, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private final Handler later = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        int key = getIntent().getIntExtra("key", 0);
        if (key == 0 || saved != null) {
            finish();
            return;
        }
        AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        boolean sounding = audio.isMusicActive();
        // shortcut: the key goes to whichever app played last, as a headset's does; telling them apart needs notification access.
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, key));
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, key));
        if (sounding) finish();
        else listen(audio, 12);
    }

    /** Looks for the sound four times a second; none in three seconds means there was nothing to go on with. */
    private void listen(AudioManager audio, int left) {
        later.postDelayed(() -> {
            if (!audio.isMusicActive()) {
                if (left > 1) {
                    listen(audio, left - 1);
                    return;
                }
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.launchUrl) + "#/2"), this, LauncherActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            finish();
        }, 250);
    }

    @Override
    public void finish() {
        super.finish();
        overridePendingTransition(0, 0);
    }

    @Override
    protected void onDestroy() {
        later.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
