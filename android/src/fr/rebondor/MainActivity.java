package fr.rebondor;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** Rebondor : le jeu HTML du dossier jeu/ servi depuis les ressources de l'appli, en plein écran. */
public class MainActivity extends Activity {
    private static final String HOTE = "appassets.androidplatform.net";
    private WebView vue;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        getWindow().setStatusBarColor(Color.parseColor("#1b2229"));
        getWindow().setNavigationBarColor(Color.parseColor("#1b2229"));
        vue = new WebView(this);
        vue.setBackgroundColor(Color.parseColor("#1b2229"));
        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setUserAgentString(r.getUserAgentString() + " RebondorApp");
        vue.setWebViewClient(new WebViewClient() {
            // les fichiers du jeu sont servis sous une adresse https fixe : la sauvegarde (localStorage) y reste attachée
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                if (!HOTE.equals(req.getUrl().getHost())) return null;
                String chemin = req.getUrl().getPath();
                if (chemin == null || chemin.equals("/")) chemin = "/index.html";
                try {
                    return new WebResourceResponse(type(chemin), null, getAssets().open("jeu" + chemin));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", null, null);
                }
            }
        });
        setContentView(vue);
        if (etat == null) vue.loadUrl("https://" + HOTE + "/index.html");
        else vue.restoreState(etat);
    }

    private static String type(String chemin) {
        if (chemin.endsWith(".html")) return "text/html";
        if (chemin.endsWith(".js")) return "text/javascript";
        if (chemin.endsWith(".png")) return "image/png";
        if (chemin.endsWith(".woff2")) return "font/woff2";
        if (chemin.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    @Override protected void onSaveInstanceState(Bundle etat) { super.onSaveInstanceState(etat); vue.saveState(etat); }
    @Override protected void onPause() { vue.onPause(); vue.pauseTimers(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); vue.onResume(); vue.resumeTimers(); }
    @Override protected void onDestroy() { vue.destroy(); super.onDestroy(); }
}
