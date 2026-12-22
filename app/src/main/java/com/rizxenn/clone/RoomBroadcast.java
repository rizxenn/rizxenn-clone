package com.rizxenn.clone;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Pengirim prompt Ruang Bersama ke banyak sesi AI sekaligus.
// Mengikuti logika RoomBroadcast.kt kiriman Airizsa, diubah ke Java:
// - Mode paralel: satu prompt dikirim ke semua anggota terpilih sekaligus.
// - Mode bergiliran: anggota berikutnya menerima prompt + jawaban sebelumnya.
// - Hasil tiap anggota dilaporkan balik lewat RoomView.showTyping /
//   showReply / showFailed, dengan teks jawaban asli dari halaman AI-nya,
//   bukan sekadar tanda "terkirim".
// Selector dibuat berlapis (khusus layanan yang dikenal, lalu umum) karena
// tiap situs AI beda struktur halamannya; kalau kolom prompt atau jawaban
// tidak ketemu, yang tampil adalah alasan gagalnya, bukan jawaban karangan.
final class RoomBroadcast {
    private final Activity act;
    private final Store store;
    private final FrameLayout holder;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Map<String, WebView> webs = new HashMap<>();
    private final Map<String, Callback> pending = new HashMap<>();
    private boolean destroyed = false;

    private interface Callback {
        // reply = teks jawaban asli; null = gagal, reason berisi alasannya.
        void done(String reply, String reason);
    }

    RoomBroadcast(Activity act, Store store, FrameLayout holder) {
        this.act = act;
        this.store = store;
        this.holder = holder;
    }

    // Buka halaman tiap akun AI lebih dulu saat ruang dibuka, supaya saat
    // prompt dikirim halamannya sudah termuat dan sudah login.
    void preload(List<String> ids) {
        for (String id : ids) {
            Store.Account acc = account(id);
            if (acc != null) webFor(acc);
        }
    }

    void broadcast(String prompt, List<String> ids, boolean parallel, RoomView room) {
        List<Store.Account> targets = new ArrayList<>();
        for (String id : ids) {
            Store.Account acc = account(id);
            if (acc == null) room.showFailed(id, "Akun tidak ditemukan");
            else targets.add(acc);
        }
        if (targets.isEmpty()) return;
        if (parallel) {
            for (Store.Account acc : targets) send(acc, prompt, room, null);
        } else {
            sendChain(targets, 0, prompt, null, room);
        }
    }

    // Bergiliran: jawaban anggota sebelumnya ditempel di bawah prompt,
    // sama seperti RoomBroadcast.kt. Kalau satu gagal, rantai tetap lanjut
    // ke anggota berikutnya dengan jawaban terakhir yang berhasil, supaya
    // satu akun bermasalah tidak menghentikan semuanya.
    private void sendChain(List<Store.Account> targets, int index, String prompt,
                           String prevReply, RoomView room) {
        if (destroyed || index >= targets.size()) return;
        String text = prevReply == null ? prompt
                : prompt + "\n\nJawaban sebelumnya:\n" + prevReply;
        send(targets.get(index), text, room, (reply, reason) ->
                sendChain(targets, index + 1, prompt,
                        reply != null ? reply : prevReply, room));
    }

    private void send(Store.Account acc, String text, RoomView room, Callback after) {
        room.showTyping(acc.id);
        WebView w = webFor(acc);
        pending.put(acc.id, (reply, reason) -> {
            if (destroyed) return;
            if (reply != null && !reply.trim().isEmpty()) {
                room.showReply(acc.id, reply.trim());
            } else if (reply != null) {
                room.showFailed(acc.id,
                        "Prompt terkirim, tapi jawabannya tidak terbaca di ruang. "
                                + "Buka sesi akun ini untuk melihatnya.");
            } else {
                room.showFailed(acc.id, reason == null ? "Gagal mengirim" : reason);
            }
            if (after != null) after.done(
                    reply != null && !reply.trim().isEmpty() ? reply.trim() : null, reason);
        });
        w.evaluateJavascript(script(text), null);
    }

    private Store.Account account(String id) {
        for (Store.Account a : store.accounts) if (a.id.equals(id)) return a;
        return null;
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
        w.addJavascriptInterface(new Bridge(acc.id), "RizxennRoom");
        // Tetap di layout dengan ukuran nyata tapi tidak terlihat, supaya
        // halaman AI benar-benar me-render kolom prompt-nya.
        w.setVisibility(View.INVISIBLE);
        holder.addView(w, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        Store.Service s = store.service(acc.serviceId);
        if (s != null) w.loadUrl(s.url);
        webs.put(acc.id, w);
        return w;
    }

    // Jembatan dari halaman AI kembali ke Java.
    private final class Bridge {
        private final String id;
        Bridge(String id) { this.id = id; }

        @JavascriptInterface
        public void done(String text) {
            ui.post(() -> {
                Callback cb = pending.remove(id);
                if (cb != null) cb.done(text == null ? "" : text, null);
            });
        }

        @JavascriptInterface
        public void fail(String reason) {
            ui.post(() -> {
                Callback cb = pending.remove(id);
                if (cb != null) cb.done(null, reason);
            });
        }
    }

    // Skrip di halaman AI: tunggu kolom prompt muncul (maks. 30 detik,
    // halaman bisa masih memuat), isi prompt, tekan kirim, lalu tunggu
    // sampai AI selesai menjawab dan ambil teks jawaban terakhirnya.
    private static String script(String text) {
        return "(function(){"
                + "var prompt=" + JSONObject.quote(text) + ";"
                + "var href=location.href.toLowerCase();"
                + "if(/\\/login|\\/auth|signin|sign-in/.test(href)){"
                + "RizxennRoom.fail('Belum login di akun ini. Buka sesinya dan login dulu.');return;}"
                + "function visible(el){if(!el)return false;var r=el.getBoundingClientRect();"
                + "return r.width>0&&r.height>0;}"
                + "function pick(sels){for(var i=0;i<sels.length;i++){"
                + "var all=document.querySelectorAll(sels[i]);"
                + "for(var j=0;j<all.length;j++){if(visible(all[j]))return all[j];}}return null;}"
                + "function inputBox(){"
                + "var all=document.querySelectorAll("
                + "'textarea,[contenteditable=\"true\"],[role=\"textbox\"]');"
                + "var best=null;"
                + "for(var i=0;i<all.length;i++){var el=all[i];if(!visible(el))continue;"
                + "var hint=((el.getAttribute('placeholder')||'')+' '"
                + "+(el.getAttribute('aria-label')||'')).toLowerCase();"
                + "if(/email|password|cari|search/.test(hint))continue;"
                + "if(!best||el.getBoundingClientRect().bottom>"
                + "best.getBoundingClientRect().bottom)best=el;}"
                + "return best;}"
                + "function lastReply(){"
                + "var sels=['[data-message-author-role=\"assistant\"]',"
                + "'[data-testid*=\"assistant\"]','.font-claude-message',"
                + "'[class*=\"assistant-message\"]','[class*=\"model-response\"]',"
                + "'message-content','.prose'];"
                + "for(var i=0;i<sels.length;i++){"
                + "var all=document.querySelectorAll(sels[i]);"
                + "for(var j=all.length-1;j>=0;j--){"
                + "var t=(all[j].innerText||'').trim();"
                + "if(t&&visible(all[j]))return t;}}"
                + "var m=document.querySelector('main')||document.body;"
                + "return m?(m.innerText||'').trim().slice(-4000):'';}"
                + "function busy(){return !!pick(["
                + "'button[aria-label*=\"Stop\"]','button[aria-label*=\"Berhenti\"]',"
                + "'[data-testid=\"stop-button\"]','button[class*=\"stop\"]']);}"
                + "var before=lastReply();"
                + "var tries=0;"
                + "(function waitInput(){"
                + "var box=inputBox();"
                + "if(!box){if(++tries>60){"
                + "RizxennRoom.fail('Kolom prompt tidak ketemu. Mungkin belum login "
                + "atau halamannya belum termuat.');return;}"
                + "setTimeout(waitInput,500);return;}"
                + "box.focus();"
                + "if(box.isContentEditable){"
                + "document.execCommand('selectAll',false,null);"
                + "document.execCommand('insertText',false,prompt);"
                + "}else{"
                + "var proto=box.tagName==='TEXTAREA'"
                + "?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;"
                + "var set=Object.getOwnPropertyDescriptor(proto,'value').set;"
                + "set.call(box,prompt);"
                + "box.dispatchEvent(new Event('input',{bubbles:true}));"
                + "box.dispatchEvent(new Event('change',{bubbles:true}));}"
                + "var sendTries=0;"
                + "(function waitSend(){"
                + "var btn=pick(['button[data-testid=\"send-button\"]',"
                + "'button[aria-label*=\"Send\"]','button[aria-label*=\"Kirim\"]',"
                + "'button[type=\"submit\"]']);"
                + "if(btn&&!btn.disabled){btn.click();waitReply();return;}"
                + "if(++sendTries>20){"
                + "var o={key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true};"
                + "box.dispatchEvent(new KeyboardEvent('keydown',o));"
                + "box.dispatchEvent(new KeyboardEvent('keyup',o));"
                + "waitReply();return;}"
                + "setTimeout(waitSend,250);})();"
                + "function waitReply(){"
                + "var n=0,quiet=0,last='';"
                + "var t=setInterval(function(){"
                + "n++;"
                + "var now=lastReply();"
                + "var changed=now&&now!==before&&now!==prompt;"
                + "if(changed&&now===last&&!busy())quiet++;else quiet=0;"
                + "last=now;"
                + "if(changed&&quiet>=2){clearInterval(t);RizxennRoom.done(now);return;}"
                + "if(!changed&&!busy()&&n>180){"
                + "clearInterval(t);RizxennRoom.done('');return;}"
                + "if(n>240){clearInterval(t);"
                + "if(changed)RizxennRoom.done(now);"
                + "else RizxennRoom.fail('Waktu habis menunggu jawaban.');}"
                + "},500);}"
                + "})();"
                + "})();";
    }

    void destroy() {
        destroyed = true;
        pending.clear();
        for (WebView w : webs.values()) {
            w.removeJavascriptInterface("RizxennRoom");
            w.stopLoading();
            holder.removeView(w);
            w.destroy();
        }
        webs.clear();
    }
}
