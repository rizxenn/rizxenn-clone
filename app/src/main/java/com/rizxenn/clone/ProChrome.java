package com.rizxenn.clone;

import android.webkit.JsPromptResult;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.net.Uri;
import android.webkit.ValueCallback;

/** Jembatan JavaScript ke Java lewat prompt("rz:perintah", "[argumen]"). */
class ProChrome extends WebChromeClient {
    private final ProActivity act;

    ProChrome(ProActivity act) { this.act = act; }

    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
        return act.showFileChooser(cb, params);
    }

    @Override
    public boolean onJsPrompt(WebView view, String url, String message, String value, JsPromptResult result) {
        if (!message.startsWith("rz:") || !url.startsWith("file:///android_asset/pro/")) return false;
        result.confirm(act.handle(message.substring(3), value));
        return true;
    }
}
