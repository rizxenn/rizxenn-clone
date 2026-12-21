package com.rizxenn.clone;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Ruang Bersama: desain podcast untuk memanggil semua AI.
// Satu prompt dikirim ke semua anggota aktif sekaligus (paralel),
// tiap anggota adalah akun AI dengan WebView dan sesi login sendiri.
final class RoomView {
    interface Host { void exit(); }

    private final Activity act;
    private final Store store;
    private final Host host;
    private final LinearLayout root;
    private final LinearLayout memberBox;
    private final LinearLayout logBox;
    private final FrameLayout webHolder;
    private final EditText promptInput;
    private final Map<String, WebView> webs = new HashMap<>();
    private final List<Store.Account> members = new ArrayList<>();
    private final List<Boolean> active = new ArrayList<>();

    RoomView(Activity act, Store store, Host host) {
        this.act = act;
        this.store = store;
        this.host = host;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.BG);
        root.setPadding(Ui.dp(16), Ui.dp(16), Ui.dp(16), Ui.dp(16));

        TextView title = Ui.text(act, "Ruang Bersama", 24, Ui.TEXT, true);
        root.addView(title);
        TextView sub = Ui.text(act, "Satu prompt dikirim ke semua AI yang aktif.", 14, Ui.MUTED, false);
        root.addView(sub);

        TextView label = Ui.text(act, "Anggota", 16, Ui.TEXT, true);
        label.setPadding(0, Ui.dp(16), 0, Ui.dp(8));
        root.addView(label);

        memberBox = new LinearLayout(act);
        memberBox.setOrientation(LinearLayout.VERTICAL);
        ScrollView memberScroll = new ScrollView(act);
        memberScroll.addView(memberBox);
        root.addView(memberScroll, new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(220)));

        logBox = new LinearLayout(act);
        logBox.setOrientation(LinearLayout.VERTICAL);
        ScrollView logScroll = new ScrollView(act);
        logScroll.addView(logBox);
        root.addView(logScroll, new LinearLayout.LayoutParams(Ui.MATCH, 0, 1f));

        promptInput = Ui.input(act, "Tulis prompt untuk semua AI");
        root.addView(promptInput);

        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        TextView send = Ui.button(act, "Panggil Semua AI", true);
        send.setOnClickListener(v -> broadcast());
        row.addView(send, new LinearLayout.LayoutParams(0, Ui.WRAP, 1f));
        TextView back = Ui.button(act, "Kembali", false);
        back.setOnClickListener(v -> host.exit());
        row.addView(back, new LinearLayout.LayoutParams(0, Ui.WRAP, 1f));
        root.addView(row);

        webHolder = new FrameLayout(act);
        webHolder.setVisibility(View.GONE);
        root.addView(webHolder, new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(1)));

        buildMembers();
    }

    View view() { return root; }

    private void buildMembers() {
        memberBox.removeAllViews();
        members.clear();
        active.clear();
        for (Store.Service s : store.services) {
            if (!Store.CAT_AI.equals(s.cat)) continue;
            for (Store.Account a : store.accountsOf(s.id)) {
                members.add(a);
                active.add(true);
                final int idx = members.size() - 1;
                TextView chip = Ui.button(act, "● " + s.name + " · " + a.name, true);
                chip.setOnClickListener(v -> {
                    active.set(idx, !active.get(idx));
                    chip.setText((active.get(idx) ? "● " : "○ ") + s.name + " · " + a.name);
                });
                memberBox.addView(chip);
            }
        }
        if (members.isEmpty()) {
            memberBox.addView(Ui.text(act, "Belum ada akun AI. Tambah layanan AI dulu di beranda.", 14, Ui.MUTED, false));
        }
    }

    private WebView webFor(Store.Account a) {
        WebView w = webs.get(a.id);
        if (w != null) return w;
        w = new WebView(act);
        Profiles.attach(w, a.profile);
        WebSettings ws = w.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        w.setWebViewClient(new WebViewClient());
        webHolder.addView(w, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));
        Store.Service s = store.service(a.serviceId);
        if (s != null) w.loadUrl(s.url);
        webs.put(a.id, w);
        return w;
    }

    private void log(String text) {
        TextView t = Ui.text(act, text, 14, Ui.TEXT, false);
        t.setPadding(0, Ui.dp(6), 0, Ui.dp(6));
        logBox.addView(t);
    }

    private void broadcast() {
        String prompt = promptInput.getText().toString().trim();
        if (prompt.isEmpty()) return;
        log("Kamu: " + prompt);
        int n = 0;
        for (int i = 0; i < members.size(); i++) {
            if (!active.get(i)) continue;
            Store.Account a = members.get(i);
            Store.Service s = store.service(a.serviceId);
            String name = (s == null ? "AI" : s.name) + " · " + a.name;
            log(name + " sedang mengetik...");
            WebView w = webFor(a);
            String js = "(function(){"
                    + "var t=document.querySelector('textarea,[contenteditable=\"true\"]');"
                    + "if(!t)return 'no-input';"
                    + "t.focus();document.execCommand('insertText',false,"
                    + JSONObject.quote(prompt) + ");"
                    + "setTimeout(function(){"
                    + "var b=document.querySelector('button[type=\"submit\"],button[aria-label*=\"Send\"],button[aria-label*=\"Kirim\"]');"
                    + "if(b)b.click();"
                    + "},400);return 'ok';})()";
            w.postDelayed(() -> w.evaluateJavascript(js, null), 1200);
            n++;
        }
        Ui.toast(act, "Prompt dikirim ke " + n + " AI");
        promptInput.setText("");
    }

    void destroy() {
        for (WebView w : webs.values()) w.destroy();
        webs.clear();
    }
}
