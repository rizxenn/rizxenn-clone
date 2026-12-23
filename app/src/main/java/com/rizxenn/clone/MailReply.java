package com.rizxenn.clone;

import android.webkit.ValueCallback;
import android.webkit.WebView;

/** Hasil menjalankan kode di halaman sesi dikirim balik ke mxDone() di auto.js. */
public class MailReply implements ValueCallback<Object> {
    public WebView ui;
    public String id;

    public MailReply(WebView ui, String id) {
        this.ui = ui;
        this.id = id;
    }

    @Override
    public void onReceiveValue(Object value) {
        ui.evaluateJavascript("mxDone(" + id + "," + String.valueOf(value) + ")", null);
    }
}
