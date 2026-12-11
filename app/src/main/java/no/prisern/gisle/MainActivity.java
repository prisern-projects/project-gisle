package no.prisern.gisle;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

public class MainActivity extends Activity {

    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";

    private WebView web;
    private long lastUpdateCheck;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        int bg = Color.parseColor("#FFF4E8"); // the app always uses its colourful light theme

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(bg);
        web = new WebView(this);
        web.setBackgroundColor(bg);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);

        // Keep the page clear of the status bar / navigation bar (edge-to-edge on Android 15+).
        root.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener() {
          @Override
          public WindowInsets onApplyWindowInsets(android.view.View v, WindowInsets insets) {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
          }
        });
        applyBars(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setTextZoom(100);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return asset(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                // Links such as "Read more on Wikipedia" open in the phone's browser.
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidApp");

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, new android.window.OnBackInvokedCallback() {
                        @Override public void onBackInvoked() { handleBack(); }
                    });
        }

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START_URL);
    }

    @SuppressWarnings("deprecation")
    void applyBars(boolean dark) {
        int bg = Color.parseColor(dark ? "#1C1230" : "#FFF4E8");
        getWindow().getDecorView().setBackgroundColor(bg);
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        if (web != null) {
            web.setBackgroundColor(bg);
            if (web.getParent() instanceof android.view.View) ((android.view.View) web.getParent()).setBackgroundColor(bg);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            android.view.View d = getWindow().getDecorView();
            int f = d.getSystemUiVisibility();
            f = dark ? (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            d.setSystemUiVisibility(f);
        }
    }

    /** Serves the bundled web files at https://appassets.androidplatform.net/assets/... */
    private WebResourceResponse asset(Uri u) {
        if (!"appassets.androidplatform.net".equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/assets/")) return null;
        path = path.substring("/assets/".length());
        String mime = "application/octet-stream";
        if (path.endsWith(".html")) mime = "text/html";
        else if (path.endsWith(".js")) mime = "text/javascript";
        else if (path.endsWith(".css")) mime = "text/css";
        else if (path.endsWith(".svg")) mime = "image/svg+xml";
        else if (path.endsWith(".png")) mime = "image/png";
        else if (path.endsWith(".json")) mime = "application/json";
        try {
            return new WebResourceResponse(mime, "UTF-8", getAssets().open(path));
        } catch (java.io.IOException e) {
            WebResourceResponse r = new WebResourceResponse("text/plain", "UTF-8", null);
            r.setStatusCodeAndReasonPhrase(404, "Not Found");
            return r;
        }
    }

    private void handleBack() {
        // Let the page close an open photo / sheet first, then go back in history.
        web.evaluateJavascript("window.onNativeBack ? window.onNativeBack() : false", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if ("true".equals(value)) return;
                if (web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // Look for a new version when the app is opened (at most every 15 minutes).
        if (System.currentTimeMillis() - lastUpdateCheck > 15 * 60 * 1000) {
            lastUpdateCheck = System.currentTimeMillis();
            Updater.check(this, new Updater.Callback() {
                @Override
                public void done(Updater.Result result) {
                    if ("available".equals(result.status)) {
                        js("window.onNativeUpdate && window.onNativeUpdate(" + JSONObject.quote(result.version) + ")");
                    }
                }
            });
        }
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        js("window.onNativeTheme && window.onNativeTheme()");
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override public void run() { web.evaluateJavascript(code, null); }
        });
    }

    /** Methods callable from JavaScript as window.AndroidApp.* */
    class Bridge {
        @JavascriptInterface
        public String version() { return BuildConfig.VERSION_NAME; }

        /** true when the phone is in dark mode (the WebView itself always reports light). */
        @JavascriptInterface
        public boolean systemDark() {
            return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                    == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface
        public void checkForUpdates() {
            lastUpdateCheck = System.currentTimeMillis();
            Updater.check(MainActivity.this, new Updater.Callback() {
                @Override
                public void done(Updater.Result result) {
                    if ("available".equals(result.status)) {
                        js("window.onNativeUpdate && window.onNativeUpdate(" + JSONObject.quote(result.version) + ")");
                    }
                    js("window.onNativeUpdateResult && window.onNativeUpdateResult(" + JSONObject.quote(result.status) + ")");
                }
            });
        }

        /**
         * GET request done natively (no CORS limits in the WebView). The answer arrives as
         * window.onNativeHttp(id, status, body); status 0 means no connection.
         */
        @JavascriptInterface
        public void http(final String id, final String url, final String headersJson) {
            new Thread(new Runnable() {
              @Override
              public void run() {
                int status = 0;
                String body = "";
                java.net.HttpURLConnection c = null;
                try {
                    c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("Accept", "application/json");
                    c.setRequestProperty("User-Agent", "Gisle/" + BuildConfig.VERSION_NAME);
                    if (headersJson != null && !headersJson.isEmpty()) {
                        JSONObject h = new JSONObject(headersJson);
                        java.util.Iterator<String> keys = h.keys();
                        while (keys.hasNext()) { String k = keys.next(); c.setRequestProperty(k, h.getString(k)); }
                    }
                    status = c.getResponseCode();
                    java.io.InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                    if (in != null) {
                        try (java.io.InputStream is = in) {
                            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                            body = bo.toString("UTF-8");
                        }
                    }
                } catch (Exception e) {
                    status = 0;
                    body = String.valueOf(e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
                js("window.onNativeHttp && window.onNativeHttp(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(body) + ")");
              }
            }).start();
        }

        /** Matches the status bar, navigation bar and window to the page's light or dark theme. */
        @JavascriptInterface
        public void setDark(final boolean dark) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { applyBars(dark); }
            });
        }

        @JavascriptInterface
        public void installUpdate() {
            Updater.install(MainActivity.this);
        }
    }
}
