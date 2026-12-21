package com.rizxenn.clone;

import android.app.Activity;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Pengirim prompt Ruang Bersama ke banyak sesi AI sekaligus.
final class RoomBroadcast {
    private final Activity act;
    private final Store store;
    private final FrameLayout holder;
    private final Map<String, WebView> webs = new HashMap<>();

    RoomBroadcast(Activity act, Store store, FrameLayout holder) {
        this.act = act;
        this.store = store;
        this.holder = holder;
    }

    void broadcast(String prompt, List<String> ids, boolean parallel, RoomView room) {
        for (String id : ids) {
            Store.Account acc = null;
            for (Store.Account a : store.accounts) if (a.id.equals(id)) acc = a;
            if (acc == null) { room.showFailed(id, "Akun tidak ditemukan"); continue; }
            room.showTyping(id);
            WebView w = webFor(acc);
            String js = "(function(){"
                    + "var t=document.querySelector('textarea,[contenteditable=\"true\"]');"
                    + "if(!t)return 'no-input';"
                    + "t.focus();document.execCommand('insertText',false,"
                    + JSONObject.quote(prompt) + ");"
                    + "setTimeout(function(){"
                    + "var b=document.querySelector('button[type=\"submit\"],button[aria-label*=\"Send\"],button[aria-label*=\"Kirim\"]');"
                    + "if(b)b.click();},400);return 'ok';})()";
            final String fid = id;
            w.postDelayed(() -> w.evaluateJavascript(js, value -> {
                if (value != null && value.contains("no-input")) {
                    room.showFailed(fid, "Kolom prompt tidak ketemu, mungkin belum login");
                } else {
                    room.showReply(fid, "Prompt terkirim. Buka sesi akun ini untuk melihat jawabannya.");
                }
            }), 1500);
        }
    }

    private WebView webFor(Store.Account acc) {
        WebView w = webs.get(acc.id);
        if (w != null) return w;
        w = new WebView(act);
        Profiles.attach(w, acc.profile);
        WebSettings ws = w.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        w.setWebViewClient(new WebViewClient());
        w.setVisibility(View.GONE);
        holder.addView(w, new FrameLayout.LayoutParams(1, 1));
        Store.Service s = store.service(acc.serviceId);
        if (s != null) w.loadUrl(s.url);
        webs.put(acc.id, w);
        return w;
    }

    void destroy() {
        for (WebView w : webs.values()) w.destroy();
        webs.clear();
    }
}
