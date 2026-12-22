package com.rizxenn.clone;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

// Layar sesi: satu layanan, banyak akun. Tiap akun punya WebView sendiri dengan
// profil (cookie dan storage) terpisah. Ganti akun lewat chip di bawah bar atas.
final class SessionView {
    interface Host {
        void exit();
    }

    private static final class Slot {
        final Store.Account acc;
        WebView web;
        int progress = 100;
        String pendingJs;

        Slot(Store.Account acc) {
            this.acc = acc;
        }
    }

    private final Activity act;
    private final Store store;
    private final Store.Service service;
    private final Host host;
    private final Map<String, Slot> slots = new HashMap<>();

    private final LinearLayout root;
    private final FrameLayout holder;
    private final LinearLayout chips;
    private final HorizontalScrollView chipScroll;
    private final TextView titleView;
    private final TextView subView;
    private final Ui.Progress progress;
    private final View banner;
    private final LinearLayout compose;
    private final TextView composeLabel;
    private final EditText composeInput;

    private Store.Account current;

    SessionView(Activity act, Store store, Store.Service service, Store.Account start, Host host) {
        this.act = act;
        this.store = store;
        this.service = service;
        this.host = host;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.BG);

        // Bar atas
        LinearLayout bar = new LinearLayout(act);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(Ui.dp(6), Ui.dp(6), Ui.dp(6), Ui.dp(4));
        View back = Ui.iconButton(act, Ui.Icon.BACK, Ui.TEXT, 24, 0, 22, "Kembali");
        back.setOnClickListener(v -> host.exit());
        bar.addView(back, Ui.sq(44));
        LinearLayout titles = new LinearLayout(act);
        titles.setOrientation(LinearLayout.VERTICAL);
        titleView = Ui.oneLine(Ui.text(act, service.name, 18, Ui.TEXT, true));
        subView = Ui.oneLine(Ui.text(act, "", 12, Ui.MUTED, false));
        titles.addView(titleView, Ui.lp(Ui.MATCH, Ui.WRAP));
        titles.addView(subView, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 3, 0, 0));
        bar.addView(titles, Ui.lp(0, Ui.WRAP, 1, 6, 0, 6, 0));
        View reload = Ui.iconButton(act, Ui.Icon.RELOAD, Ui.TEXT, 22, 0, 22, "Muat ulang");
        reload.setOnClickListener(v -> {
            Slot s = slots.get(current.id);
            if (s != null) s.web.reload();
        });
        bar.addView(reload, Ui.sq(44));
        View more = Ui.iconButton(act, Ui.Icon.MORE, Ui.TEXT, 22, 0, 22, "Menu");
        more.setOnClickListener(v -> openMenu());
        bar.addView(more, Ui.sq(44));
        root.addView(bar, Ui.lp(Ui.MATCH, Ui.WRAP));

        progress = new Ui.Progress(act);
        root.addView(progress, Ui.lp(Ui.MATCH, Ui.dp(3)));

        // Pengalih akun
        chipScroll = new HorizontalScrollView(act);
        chipScroll.setHorizontalScrollBarEnabled(false);
        chips = new LinearLayout(act);
        chips.setOrientation(LinearLayout.HORIZONTAL);
        chips.setGravity(Gravity.CENTER_VERTICAL);
        chips.setPadding(Ui.dp(14), Ui.dp(10), Ui.dp(14), Ui.dp(10));
        chipScroll.addView(chips);
        root.addView(chipScroll, Ui.lp(Ui.MATCH, Ui.WRAP));

        // Peringatan bila perangkat belum mendukung sesi terpisah
        LinearLayout warn = new LinearLayout(act);
        warn.setOrientation(LinearLayout.HORIZONTAL);
        warn.setGravity(Gravity.CENTER_VERTICAL);
        warn.setBackgroundColor(0xFF3A2A0C);
        warn.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(6), Ui.dp(8));
        TextView wt = Ui.text(act, "Android System WebView di perangkat ini belum mendukung "
                + "sesi terpisah, jadi login antar akun bisa tercampur. Perbarui lewat Play Store.",
                12, Ui.AMBER, false);
        wt.setLineSpacing(Ui.dp(2), 1f);
        warn.addView(wt, Ui.lp(0, Ui.WRAP, 1));
        View wx = Ui.iconButton(act, Ui.Icon.CLOSE, Ui.AMBER, 16, 0, 18, "Tutup peringatan");
        wx.setOnClickListener(v -> warn.setVisibility(View.GONE));
        warn.addView(wx, Ui.sq(36));
        warn.setVisibility(View.GONE);
        banner = warn;
        root.addView(banner, Ui.lp(Ui.MATCH, Ui.WRAP));

        holder = new FrameLayout(act);
        holder.setBackgroundColor(Ui.BG);
        root.addView(holder, Ui.lp(Ui.MATCH, 0, 1));

        // Bar kirim ke semua akun
        compose = new LinearLayout(act);
        compose.setOrientation(LinearLayout.VERTICAL);
        compose.setBackground(Ui.shape(Ui.PANEL, 0));
        compose.setPadding(Ui.dp(14), Ui.dp(10), Ui.dp(14), Ui.dp(12));
        LinearLayout ch = new LinearLayout(act);
        ch.setOrientation(LinearLayout.HORIZONTAL);
        ch.setGravity(Gravity.CENTER_VERTICAL);
        composeLabel = Ui.text(act, "", 13, Ui.MUTED, true);
        ch.addView(composeLabel, Ui.lp(0, Ui.WRAP, 1));
        View cx = Ui.iconButton(act, Ui.Icon.CLOSE, Ui.MUTED, 18, 0, 18, "Tutup");
        cx.setOnClickListener(v -> hideCompose());
        ch.addView(cx, Ui.sq(34));
        compose.addView(ch, Ui.lp(Ui.MATCH, Ui.WRAP));
        composeInput = Ui.input(act, "Tulis pesan untuk semua akun…");
        composeInput.setSingleLine(false);
        composeInput.setMaxLines(4);
        composeInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        compose.addView(composeInput, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 8, 0, 0));
        LinearLayout btns = new LinearLayout(act);
        btns.setOrientation(LinearLayout.HORIZONTAL);
        TextView fillBtn = Ui.button(act, "Isi saja", false);
        TextView sendBtn = Ui.button(act, "Kirim ke semua", true);
        fillBtn.setOnClickListener(v -> broadcast(composeInput.getText().toString(), false));
        sendBtn.setOnClickListener(v -> broadcast(composeInput.getText().toString(), true));
        btns.addView(fillBtn, Ui.lp(0, Ui.dp(48), 1, 0, 0, 6, 0));
        btns.addView(sendBtn, Ui.lp(0, Ui.dp(48), 1.4f, 6, 0, 0, 0));
        compose.addView(btns, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 10, 0, 0));
        compose.setVisibility(View.GONE);
        root.addView(compose, Ui.lp(Ui.MATCH, Ui.WRAP));

        select(start);
    }

    View view() {
        return root;
    }

    // ---------- pilih akun ----------

    private void select(Store.Account acc) {
        current = acc;
        Slot s = slotFor(acc);
        for (Slot o : slots.values()) {
            o.web.setVisibility(o == s ? View.VISIBLE : View.GONE);
        }
        progress.set(s.progress);
        updateTitle();
        refreshChips();
    }

    private void updateTitle() {
        titleView.setText(service.name);
        Slot s = slots.get(current.id);
        String url = (s != null && s.web.getUrl() != null) ? s.web.getUrl() : service.url;
        subView.setText(current.name + "  •  " + Store.hostOf(url));
    }

    private void refreshChips() {
        chips.removeAllViews();
        View selected = null;
        for (final Store.Account a : store.accountsOf(service.id)) {
            boolean on = a == current;
            TextView c = Ui.text(act, (a.fav ? "★ " : "") + a.name, 15,
                    on ? Ui.ON_AMBER : Ui.TEXT, on);
            c.setGravity(Gravity.CENTER);
            c.setPadding(Ui.dp(18), 0, Ui.dp(18), 0);
            c.setClickable(true);
            c.setFocusable(true);
            c.setBackground(on
                    ? Ui.ripple(Ui.gradient(0xFFFFD54A, 0xFFFFB300, 20), 20)
                    : Ui.ripple(Ui.outline(Ui.PANEL, 20, Ui.STROKE, 1), 20));
            c.setOnClickListener(v -> {
                if (a != current) select(a);
            });
            c.setOnLongClickListener(v -> {
                accountMenu(a);
                return true;
            });
            chips.addView(c, Ui.lp(Ui.WRAP, Ui.dp(40), 0, 0, 0, 8, 0));
            if (on) selected = c;
        }
        TextView add = Ui.text(act, "+  Akun", 15, Ui.AMBER, true);
        add.setGravity(Gravity.CENTER);
        add.setPadding(Ui.dp(16), 0, Ui.dp(16), 0);
        add.setClickable(true);
        add.setFocusable(true);
        add.setBackground(Ui.ripple(Ui.outline(0, 20, Ui.AMBER, 1.5f), 20));
        add.setOnClickListener(v -> {
            Store.Account a = store.addAccount(service.id);
            Ui.toast(act, a.name + " ditambahkan");
            select(a);
        });
        chips.addView(add, Ui.lp(Ui.WRAP, Ui.dp(40)));

        final View sel = selected;
        if (sel != null) {
            chipScroll.post(() -> chipScroll.smoothScrollTo(Math.max(0, sel.getLeft() - Ui.dp(70)), 0));
        }
    }

    // ---------- WebView ----------

    private Slot slotFor(Store.Account acc) {
        Slot existing = slots.get(acc.id);
        if (existing != null) return existing;

        final Slot s = new Slot(acc);
        WebView w = new WebView(act);
        s.web = w;
        // Urutan penting: profil harus dipasang sebelum konten apa pun dimuat.
        boolean isolated = Profiles.attach(w, acc.profile);
        if (!isolated) banner.setVisibility(View.VISIBLE);

        w.setBackgroundColor(Ui.BG);
        WebSettings ws = w.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(true);

        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return handleExternal(r.getUrl());
            }

            @Override
            public void onPageStarted(WebView v, String url, Bitmap icon) {
                s.progress = 5;
                if (s.acc == current) progress.set(5);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                s.progress = 100;
                if (s.pendingJs != null) {
                    String js = s.pendingJs;
                    s.pendingJs = null;
                    v.evaluateJavascript(js, null);
                }
                if (s.acc == current) {
                    progress.set(100);
                    updateTitle();
                }
            }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb,
                    FileChooserParams params) {
                return ((MainActivity) act).showFileChooser(cb, params);
            }
            @Override
            public void onProgressChanged(WebView v, int p) {
                s.progress = p;
                if (s.acc == current) progress.set(p);
            }
        });
        w.setDownloadListener((url, ua, cd, mime, len) -> openInBrowser(url));

        w.setVisibility(View.GONE);
        holder.addView(w, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));
        slots.put(acc.id, s);
        w.loadUrl(service.url);
        return s;
    }

    // true = sudah ditangani di luar WebView. Hanya skema aman yang diteruskan.
    private boolean handleExternal(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        scheme = scheme.toLowerCase(Locale.ROOT);
        if (scheme.equals("http") || scheme.equals("https")) return false;
        if (scheme.equals("mailto") || scheme.equals("tel") || scheme.equals("sms")) {
            try {
                act.startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
                // tidak ada aplikasi yang bisa membuka
            }
        }
        return true;
    }

    private void openInBrowser(String url) {
        try {
            act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException e) {
            Ui.toast(act, "Tidak ada aplikasi untuk membuka ini");
        }
    }

    // ---------- menu ----------

    private void openMenu() {
        final Store.Account a = current;
        final Slot s = slots.get(a.id);
        List<Sheets.Item> items = new ArrayList<>();
        items.add(new Sheets.Item("Kirim ke semua akun", Ui.Icon.SEND, false, this::showCompose));
        items.add(new Sheets.Item("Muat ulang", Ui.Icon.RELOAD, false, () -> {
            if (s != null) s.web.reload();
        }));
        items.add(new Sheets.Item("Salin link halaman", Ui.Icon.COPY, false, () -> {
            String url = (s != null && s.web.getUrl() != null) ? s.web.getUrl() : service.url;
            ClipboardManager cm = act.getSystemService(ClipboardManager.class);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("link", url));
                Ui.toast(act, "Link disalin");
            }
        }));
        items.add(new Sheets.Item("Buka di browser", Ui.Icon.EXTERNAL, false, () ->
                openInBrowser((s != null && s.web.getUrl() != null) ? s.web.getUrl() : service.url)));
        items.add(new Sheets.Item("Ganti nama akun", Ui.Icon.EDIT, false, () -> renameAccount(a)));
        items.add(new Sheets.Item("Keluar dari akun ini", Ui.Icon.LOGOUT, false, () -> signOut(a)));
        items.add(new Sheets.Item("Hapus akun", Ui.Icon.TRASH, true, () -> deleteAccount(a)));
        Sheets.menu(act, a.name, service.name, items);
    }

    private void accountMenu(final Store.Account a) {
        List<Sheets.Item> items = new ArrayList<>();
        items.add(new Sheets.Item(a.fav ? "Hapus dari favorit" : "Tandai favorit",
                a.fav ? Ui.Icon.STAR : Ui.Icon.STAR_FILL, false, () -> {
            store.toggleFav(a);
            refreshChips();
        }));
        items.add(new Sheets.Item("Ganti nama akun", Ui.Icon.EDIT, false, () -> renameAccount(a)));
        items.add(new Sheets.Item("Keluar dari akun ini", Ui.Icon.LOGOUT, false, () -> signOut(a)));
        items.add(new Sheets.Item("Hapus akun", Ui.Icon.TRASH, true, () -> deleteAccount(a)));
        Sheets.menu(act, a.name, service.name, items);
    }

    private void renameAccount(final Store.Account a) {
        Sheets.prompt(act, "Ganti nama akun", "Nama akun", a.name, "Simpan", name -> {
            store.renameAccount(a, name);
            updateTitle();
            refreshChips();
        });
    }

    private void signOut(final Store.Account a) {
        Sheets.confirm(act, "Keluar dari " + a.name + "?",
                Profiles.supported()
                        ? "Login akun ini dihapus dari aplikasi. Akun lain tidak terpengaruh."
                        : "Perangkat ini belum mendukung sesi terpisah, jadi login semua akun ikut terhapus.",
                "Keluar", true, () -> {
                    Profiles.clear(a.profile);
                    Slot s = slots.get(a.id);
                    if (s != null) {
                        s.web.clearHistory();
                        s.web.loadUrl(service.url);
                    }
                    Ui.toast(act, "Sesi " + a.name + " dihapus");
                });
    }

    private void deleteAccount(final Store.Account a) {
        Sheets.confirm(act, "Hapus " + a.name + "?",
                "Akun beserta login-nya dihapus dari aplikasi ini.", "Hapus", true, () -> {
                    Slot s = slots.remove(a.id);
                    if (s != null) {
                        holder.removeView(s.web);
                        s.web.stopLoading();
                        s.web.destroy();
                    }
                    Profiles.wipe(a.profile);
                    store.deleteAccount(a);
                    List<Store.Account> rest = store.accountsOf(service.id);
                    if (rest.isEmpty()) {
                        host.exit();
                    } else if (a == current) {
                        select(rest.get(0));
                    } else {
                        refreshChips();
                    }
                });
    }

    // ---------- kirim ke semua akun ----------

    private void showCompose() {
        int n = store.accountsOf(service.id).size();
        composeLabel.setText("Kirim ke semua akun  •  " + n + " akun");
        compose.setVisibility(View.VISIBLE);
        composeInput.requestFocus();
        InputMethodManager imm = act.getSystemService(InputMethodManager.class);
        if (imm != null) imm.showSoftInput(composeInput, 0);
    }

    private void hideCompose() {
        compose.setVisibility(View.GONE);
        InputMethodManager imm = act.getSystemService(InputMethodManager.class);
        if (imm != null) imm.hideSoftInputFromWindow(composeInput.getWindowToken(), 0);
    }

    // Skrip menunggu kolom teks muncul (maks. ~10 detik), mengisi pesan,
    // lalu bila send=true menekan tombol kirim atau Enter.
    private static String script(String message, boolean send) {
        return "(function(m,s){var n=0;(function go(){"
                + "var t=document.querySelector('textarea,[contenteditable=\"true\"]');"
                + "if(!t){if(n++<40){setTimeout(go,250);}return;}"
                + "t.focus();document.execCommand('insertText',false,m);"
                + "if(!s)return;"
                + "setTimeout(function(){"
                + "var b=document.querySelector('button[type=\"submit\"],"
                + "button[aria-label*=\"Send\"],button[aria-label*=\"Kirim\"]');"
                + "if(b){b.click();}else{"
                + "var o={key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true};"
                + "t.dispatchEvent(new KeyboardEvent('keydown',o));}"
                + "},400);"
                + "})();})(" + JSONObject.quote(message) + "," + send + ");";
    }

    private void broadcast(String message, boolean send) {
        if (message == null || message.trim().isEmpty()) {
            Ui.toast(act, "Tulis pesan dulu");
            return;
        }
        String js = script(message, send);
        int n = 0;
        for (Store.Account a : store.accountsOf(service.id)) {
            boolean existed = slots.containsKey(a.id);
            Slot s = slotFor(a);
            if (existed && s.progress >= 100) {
                s.web.evaluateJavascript(js, null);
            } else {
                // Akun yang baru dibuka atau masih memuat: jalankan setelah halaman siap.
                s.pendingJs = js;
            }
            n++;
        }
        select(current); // akun yang baru dibuat disembunyikan, yang aktif tetap tampil
        Ui.toast(act, (send ? "Dikirim ke " : "Diisi ke ") + n + " akun");
        if (send) {
            composeInput.setText("");
            hideCompose();
        }
    }

    // ---------- siklus hidup ----------

    // true = tombol kembali sudah dipakai di sini (tutup bar, mundur halaman).
    boolean handleBack() {
        if (compose.getVisibility() == View.VISIBLE) {
            hideCompose();
            return true;
        }
        Slot s = slots.get(current.id);
        if (s != null && s.web.canGoBack()) {
            s.web.goBack();
            return true;
        }
        return false;
    }

    void onPause() {
        for (Slot s : slots.values()) s.web.onPause();
    }

    void onResume() {
        for (Slot s : slots.values()) s.web.onResume();
    }

    void destroy() {
        for (Slot s : slots.values()) {
            holder.removeView(s.web);
            s.web.stopLoading();
            s.web.destroy();
        }
        slots.clear();
    }
}
