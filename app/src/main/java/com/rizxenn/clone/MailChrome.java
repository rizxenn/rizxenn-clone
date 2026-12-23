package com.rizxenn.clone;

import android.webkit.JsPromptResult;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONArray;

/** Jembatan perintah rz:mx* dari auto.js ke halaman sesi. */
public class MailChrome extends ProChrome {
    public ProActivity owner;

    public MailChrome(ProActivity owner) {
        super(owner);
        this.owner = owner;
    }

    @Override
    public boolean onJsPrompt(WebView view, String url, String message,
                              String value, JsPromptResult result) {
        if (!message.startsWith("rz:mx") || !url.startsWith("file:///android_asset/pro/")) {
            return super.onJsPrompt(view, url, message, value, result);
        }
        String out = "";
        try {
            JSONArray args = new JSONArray(value);
            if (message.equals("rz:mxtoast")) {
                Toast.makeText(owner, args.optString(0), Toast.LENGTH_LONG).show();
            } else if (message.equals("rz:mxurl")) {
                WebView page = MailActivity.page(owner);
                if (page != null) out = page.getUrl();
            } else if (message.equals("rz:mxeval")) {
                String target = args.optString(1);
                String current = MailActivity.accountId(owner);
                if (current != null && current.equals(target)) {
                    WebView page = MailActivity.page(owner);
                    if (page != null) {
                        page.evaluateJavascript(args.optString(2),
                                new MailReply(view, args.optString(0)));
                    }
                }
            }
        } catch (Exception ignored) {
        }
        result.confirm(out);
        return true;
    }
}
