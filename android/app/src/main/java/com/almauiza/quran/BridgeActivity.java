package com.almauiza.quran;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;

/**
 * What the web side cannot do itself, asked for by a link the reader taps (src/native/android.ts):
 * almauiza://remind?at=1230 (minutes after midnight, or -1 for none). Shows nothing but the system's own question.
 */
public class BridgeActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getData();
        int at = -2;
        try {
            if (uri != null && "remind".equals(uri.getHost())) at = Integer.parseInt(uri.getQueryParameter("at"));
        } catch (NumberFormatException notOurs) {
            at = -2;
        }
        if (at < -1 || at >= 24 * 60) {
            finish();
            return;
        }
        Reminder.set(this, at);
        if (at >= 0 && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
            return;
        }
        done(at >= 0);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) done(true);
        else {
            Toast.makeText(this, R.string.remind_refused, Toast.LENGTH_LONG).show();
            finish();
        }
    }

    private void done(boolean on) {
        Toast.makeText(this, on ? R.string.remind_on : R.string.remind_off, Toast.LENGTH_SHORT).show();
        finish();
    }
}
