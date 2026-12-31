package com.vansid.crayonworlds;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.window.OnBackInvokedDispatcher;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) { // also use the camera area
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        web = new WebView(this);
        web.setBackgroundColor(0xFFFFC9A3);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        WebSettings ajustes = web.getSettings();
        ajustes.setJavaScriptEnabled(true);
        ajustes.setDomStorageEnabled(true); // saves the stars
        ajustes.setTextZoom(100);
        ajustes.setSupportZoom(false);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC); // volume keys always control the music
        setContentView(web);
        // The test APK opens universe 2 without winning the 50 levels. The Google Play version is not debuggable.
        boolean prueba = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        web.loadUrl("file:///android_asset/index.html" + (prueba ? "#prueba" : ""));
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::atras);
        }
    }

    // The game goes up one screen; from the title screen, it closes.
    private void atras() {
        web.evaluateJavascript("window.atras?atras():0", r -> { if (!"1".equals(r)) finish(); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { // Android 12 and earlier
        atras();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (!foco) return;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    // pausa() stops the music: web.onPause() does not guarantee that the sound is cut.
    @Override protected void onPause() { web.evaluateJavascript("window.pausa&&pausa(true)", null); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("window.pausa&&pausa(false)", null); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
