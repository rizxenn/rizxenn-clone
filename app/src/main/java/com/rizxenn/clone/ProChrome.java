package com.rizxenn.clone;

import android.webkit.JsPromptResult;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/** Jembatan JavaScript ke Java lewat prompt("rz:perintah", "[argumen]"). */
class ProChrome extends WebChromeClient {
    private final ProActivity act;

    ProChrome(ProActivity act) { this.act = act; }

    @Override
    public boolean onJsPrompt(WebView view, String url, String message, String value, JsPromptResult result) {
        if (!message.startsWith("rz:") || !url.startsWith("file:///android_asset/pro/")) return false;
        result.confirm(act.handle(message.substring(3), value));
        return true;
    }
}
