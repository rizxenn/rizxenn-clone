package com.rizxenn.clone;

import android.app.Activity;
import android.app.Dialog;
import android.content.pm.PackageManager;
import android.graphics.drawable.GradientDrawable;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// Layar beranda: daftar layanan, tiap layanan berisi kartu akun (Akun 1, Akun 2, ...).
final class HomeView {
    interface Host {
        void open(Store.Service service, Store.Account account);
    }

    private static final String[] TABS = {"Semua", "AI", "Sosial", "Favorit"};

    private final Activity act;
    private final Store store;
    private final Host host;
    private final LinearLayout root;
    private final LinearLayout list;
    private final TextView[] tabViews = new TextView[TABS.length];
    private final EditText search;
    private final View clearBtn;
    private int tab = 0;
    private String query = "";

    HomeView(Activity act, Store store, Host host) {
        this.act = act;
        this.store = store;
        this.host = host;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.BG);

        root.addView(buildHeader(), Ui.lp(Ui.MATCH, Ui.WRAP));

        // Kolom pencarian
        LinearLayout bar = new LinearLayout(act);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackground(Ui.shape(Ui.PANEL, 22));
        bar.setPadding(Ui.dp(16), 0, Ui.dp(8), 0);
        bar.addView(new Ui.Icon(act, Ui.Icon.SEARCH, Ui.MUTED), Ui.sq(22));
        search = new EditText(act);
        search.setHint("Cari akun…");
        search.setHintTextColor(Ui.HINT);
        search.setTextColor(Ui.TEXT);
        search.setTextSize(16);
        search.setSingleLine(true);
        search.setBackground(null);
        search.setPadding(Ui.dp(12), 0, Ui.dp(8), 0);
        search.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        search.setInputType(InputType.TYPE_CLASS_TEXT);
        bar.addView(search, Ui.lp(0, Ui.MATCH, 1));
        clearBtn = Ui.iconButton(act, Ui.Icon.CLOSE, Ui.MUTED, 18, 0, 20, "Hapus pencarian");
        clearBtn.setVisibility(View.GONE);
        bar.addView(clearBtn, Ui.sq(40));
        LinearLayout.LayoutParams bp = Ui.lp(Ui.MATCH, Ui.dp(54), 0, 20, 10, 20, 0);
        root.addView(bar, bp);

        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void afterTextChanged(Editable e) {
                query = e.toString();
                clearBtn.setVisibility(query.isEmpty() ? View.GONE : View.VISIBLE);
                refresh();
            }
        });
        search.setOnEditorActionListener((v, id, ev) -> {
            hideKeyboard();
            return true;
        });
        clearBtn.setOnClickListener(v -> search.setText(""));

        root.addView(buildTabs(), Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 12, 0, 4));

        // Daftar
        ScrollView scroll = new ScrollView(act);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setClipToPadding(false);
        list = new LinearLayout(act);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(16), Ui.dp(28));
        scroll.addView(list, new FrameLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        root.addView(scroll, Ui.lp(Ui.MATCH, 0, 1));

        styleTabs();
        refresh();
    }

    View view() {
        return root;
    }

    boolean handleBack() {
        if (!query.isEmpty()) {
            search.setText("");
            return true;
        }
        return false;
    }

    // ---------- bagian atas ----------

    private View buildHeader() {
        LinearLayout header = new LinearLayout(act);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(Ui.dp(20), Ui.dp(18), Ui.dp(20), Ui.dp(4));

        FrameLayout logo = new FrameLayout(act);
        logo.setBackground(Ui.gradient(0xFF8B5CFF, 0xFF22D3EE, 18));
        TextView r = Ui.text(act, "R", 28, Ui.BG, true);
        logo.addView(r, new FrameLayout.LayoutParams(Ui.WRAP, Ui.WRAP, Gravity.CENTER));
        header.addView(logo, Ui.sq(54));

        LinearLayout titles = new LinearLayout(act);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.addView(Ui.text(act, "RIZXENN Clone", 24, Ui.TEXT, true), Ui.lp(Ui.WRAP, Ui.WRAP));
        titles.addView(Ui.text(act, "Banyak akun, satu aplikasi.", 14, Ui.AMBER, false),
                Ui.lp(Ui.WRAP, Ui.WRAP, 0, 0, 5, 0, 0));
        titles.addView(Ui.text(act, "Versi " + versionName(), 12, Ui.MUTED, false),
                Ui.lp(Ui.WRAP, Ui.WRAP, 0, 0, 3, 0, 0));
        header.addView(titles, Ui.lp(0, Ui.WRAP, 1, 14, 0, 0, 0));
        return header;
    }

    private String versionName() {
        try {
            return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "1.0";
        }
    }

    private View buildTabs() {
        HorizontalScrollView hs = new HorizontalScrollView(act);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(Ui.dp(16), 0, Ui.dp(16), 0);
        for (int i = 0; i < TABS.length; i++) {
            final int idx = i;
            TextView t = Ui.text(act, TABS[i], 15, Ui.MUTED, true);
            t.setGravity(Gravity.CENTER);
            t.setPadding(Ui.dp(20), 0, Ui.dp(20), 0);
            t.setClickable(true);
            t.setFocusable(true);
            t.setOnClickListener(v -> {
                tab = idx;
                hideKeyboard();
                styleTabs();
                refresh();
            });
            tabViews[i] = t;
            row.addView(t, Ui.lp(Ui.WRAP, Ui.dp(46), 0, 0, 0, 4, 0));
        }
        hs.addView(row);
        return hs;
    }

    private void styleTabs() {
        for (int i = 0; i < tabViews.length; i++) {
            boolean on = i == tab;
            tabViews[i].setTextColor(on ? Ui.ON_AMBER : Ui.MUTED);
            tabViews[i].setBackground(on
                    ? Ui.ripple(Ui.gradient(0xFFFFD54A, 0xFFFFB300, 18), 18)
                    : Ui.ripple(new android.graphics.drawable.ColorDrawable(0), 18));
        }
    }

    private void hideKeyboard() {
        InputMethodManager imm = act.getSystemService(InputMethodManager.class);
        if (imm != null) imm.hideSoftInputFromWindow(search.getWindowToken(), 0);
        search.clearFocus();
    }

    // ---------- daftar ----------

    void refresh() {
        list.removeAllViews();
        String q = query.trim().toLowerCase(Locale.ROOT);
        boolean any = false;

        for (Store.Service s : store.services) {
            if (tab == 1 && !Store.CAT_AI.equals(s.cat)) continue;
            if (tab == 2 && !Store.CAT_SOCIAL.equals(s.cat)) continue;

            boolean serviceMatch = q.isEmpty() || s.name.toLowerCase(Locale.ROOT).contains(q);
            List<Store.Account> all = store.accountsOf(s.id);
            List<Store.Account> shown = new ArrayList<>();
            for (Store.Account a : all) {
                if (tab == 3 && !a.fav) continue;
                if (!serviceMatch && !a.name.toLowerCase(Locale.ROOT).contains(q)) continue;
                shown.add(a);
            }
            boolean emptyButVisible = all.isEmpty() && q.isEmpty() && tab != 3;
            if (shown.isEmpty() && !emptyButVisible) continue;

            list.addView(groupCard(s, shown, all.size()),
                    Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 0, 0, 16));
            any = true;
        }

        if (!any) list.addView(emptyState(), Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 40, 0, 24));

        TextView add = Ui.text(act, "+   Tambah layanan", 16, Ui.AMBER, true);
        add.setGravity(Gravity.CENTER);
        add.setClickable(true);
        add.setFocusable(true);
        GradientDrawable dash = Ui.shape(0, 22);
        dash.setStroke(Ui.dp(2), Ui.AMBER, Ui.dp(7), Ui.dp(5));
        add.setBackground(Ui.ripple(dash, 22));
        add.setOnClickListener(v -> addServiceSheet());
        list.addView(add, Ui.lp(Ui.MATCH, Ui.dp(58)));

        TextView tip = Ui.text(act,
                "Tips: tekan lama nama layanan untuk mengubah atau menghapusnya.",
                12, Ui.HINT, false);
        tip.setGravity(Gravity.CENTER);
        list.addView(tip, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 12, 14, 12, 0));
    }

    private View emptyState() {
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        FrameLayout ring = new FrameLayout(act);
        ring.setBackground(Ui.shape(Ui.PANEL, 36));
        ring.addView(new Ui.Icon(act, tab == 3 ? Ui.Icon.STAR : Ui.Icon.SEARCH, Ui.MUTED),
                new FrameLayout.LayoutParams(Ui.dp(32), Ui.dp(32), Gravity.CENTER));
        box.addView(ring, Ui.sq(72));
        String head = !query.trim().isEmpty() ? "Tidak ada hasil"
                : tab == 3 ? "Belum ada favorit" : "Belum ada layanan di sini";
        String sub = !query.trim().isEmpty() ? "Coba kata kunci lain."
                : tab == 3 ? "Tekan bintang pada kartu akun untuk menandai favorit."
                : "Tambahkan layanan lewat tombol di bawah.";
        box.addView(Ui.text(act, head, 18, Ui.TEXT, true), Ui.lp(Ui.WRAP, Ui.WRAP, 0, 0, 16, 0, 0));
        TextView s = Ui.text(act, sub, 14, Ui.MUTED, false);
        s.setGravity(Gravity.CENTER);
        box.addView(s, Ui.lp(Ui.WRAP, Ui.WRAP, 0, 24, 6, 24, 0));
        return box;
    }

    private View groupCard(final Store.Service s, List<Store.Account> shown, int total) {
        LinearLayout card = new LinearLayout(act);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(Ui.shape(Ui.PANEL, 28));
        card.setPadding(Ui.dp(14), Ui.dp(14), Ui.dp(14), Ui.dp(14));

        // Kepala: ikon, nama, jumlah akun, tombol tambah, panah lipat
        LinearLayout head = new LinearLayout(act);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(Ui.dp(2), Ui.dp(2), Ui.dp(2), Ui.dp(2));
        head.setClickable(true);
        head.setFocusable(true);
        head.addView(Ui.tile(act, s.name, s.color, 50, 16), Ui.sq(50));

        LinearLayout names = new LinearLayout(act);
        names.setOrientation(LinearLayout.VERTICAL);
        names.addView(Ui.oneLine(Ui.text(act, s.name, 20, Ui.TEXT, true)), Ui.lp(Ui.MATCH, Ui.WRAP));
        String meta = total == 0 ? "Belum ada akun" : total + " akun  •  " + Store.hostOf(s.url);
        names.addView(Ui.oneLine(Ui.text(act, meta, 13, Ui.MUTED, false)),
                Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 5, 0, 0));
        head.addView(names, Ui.lp(0, Ui.WRAP, 1, 14, 0, 8, 0));

        View plus = Ui.iconButton(act, Ui.Icon.PLUS, Ui.AMBER, 22, 0, 22, "Tambah akun");
        plus.setBackground(Ui.ripple(Ui.outline(0, 22, Ui.AMBER, 2), 22));
        plus.setOnClickListener(v -> {
            Store.Account a = store.addAccount(s.id);
            Ui.toast(act, a.name + " ditambahkan");
            refresh();
        });
        head.addView(plus, Ui.sq(44));
        head.addView(Ui.iconButton(act,
                        s.collapsed ? Ui.Icon.DOWN : Ui.Icon.UP, Ui.MUTED, 24, 0, 18,
                        s.collapsed ? "Buka daftar akun" : "Lipat daftar akun"),
                Ui.lp(Ui.dp(40), Ui.dp(44), 0, 2, 0, 0, 0));
        head.setOnClickListener(v -> {
            store.setCollapsed(s, !s.collapsed);
            refresh();
        });
        head.setOnLongClickListener(v -> {
            serviceMenu(s);
            return true;
        });
        // Tombol panah ikut melipat/membuka.
        head.getChildAt(3).setOnClickListener(v -> head.performClick());
        card.addView(head, Ui.lp(Ui.MATCH, Ui.WRAP));

        if (!s.collapsed) {
            if (shown.isEmpty()) {
                TextView empty = Ui.text(act, "Tekan + untuk menambah akun pertama.", 14,
                        Ui.MUTED, false);
                empty.setGravity(Gravity.CENTER);
                card.addView(empty, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 16, 0, 6));
            }
            for (int i = 0; i < shown.size(); i += 2) {
                LinearLayout row = new LinearLayout(act);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.addView(accountCard(s, shown.get(i)), Ui.lp(0, Ui.WRAP, 1, 0, 0, 5, 0));
                if (i + 1 < shown.size()) {
                    row.addView(accountCard(s, shown.get(i + 1)),
                            Ui.lp(0, Ui.WRAP, 1, 5, 0, 0, 0));
                } else {
                    row.addView(new View(act), Ui.lp(0, 1, 1, 5, 0, 0, 0));
                }
                card.addView(row, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 10, 0, 0));
            }
        }
        return card;
    }

    private View accountCard(final Store.Service s, final Store.Account a) {
        LinearLayout c = new LinearLayout(act);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(Ui.shape(Ui.CARD, 22));
        c.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(12), Ui.dp(12));

        LinearLayout top = new LinearLayout(act);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.addView(Ui.tile(act, s.name, s.color, 34, 11), Ui.sq(34));
        top.addView(Ui.oneLine(Ui.text(act, a.name, 16, Ui.TEXT, true)),
                Ui.lp(0, Ui.WRAP, 1, 10, 0, 4, 0));
        final View star = Ui.iconButton(act, a.fav ? Ui.Icon.STAR_FILL : Ui.Icon.STAR,
                a.fav ? Ui.AMBER : Ui.MUTED, 22, 0, 16,
                a.fav ? "Hapus dari favorit" : "Tandai favorit");
        star.setOnClickListener(v -> {
            store.toggleFav(a);
            refresh();
        });
        top.addView(star, Ui.sq(34));
        c.addView(top, Ui.lp(Ui.MATCH, Ui.WRAP));

        LinearLayout bottom = new LinearLayout(act);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        TextView open = Ui.text(act, "BUKA", 14, Ui.ON_AMBER, true);
        open.setLetterSpacing(0.08f);
        open.setGravity(Gravity.CENTER);
        open.setClickable(true);
        open.setFocusable(true);
        open.setBackground(Ui.ripple(Ui.gradient(Ui.CORAL, Ui.AMBER, 22), 22));
        open.setOnClickListener(v -> host.open(s, a));
        bottom.addView(open, Ui.lp(0, Ui.dp(44), 1));
        View more = Ui.iconButton(act, Ui.Icon.MORE, Ui.TEXT, 22, Ui.CARD_HI, 16,
                "Menu " + a.name);
        more.setOnClickListener(v -> accountMenu(s, a));
        bottom.addView(more, Ui.lp(Ui.dp(44), Ui.dp(44), 0, 8, 0, 0, 0));
        c.addView(bottom, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 12, 0, 0));
        return c;
    }

    // ---------- menu ----------

    private void accountMenu(final Store.Service s, final Store.Account a) {
        List<Sheets.Item> items = new ArrayList<>();
        items.add(new Sheets.Item("Buka", Ui.Icon.EXTERNAL, false, () -> host.open(s, a)));
        items.add(new Sheets.Item(a.fav ? "Hapus dari favorit" : "Tandai favorit",
                a.fav ? Ui.Icon.STAR : Ui.Icon.STAR_FILL, false, () -> {
            store.toggleFav(a);
            refresh();
        }));
        items.add(new Sheets.Item("Ganti nama", Ui.Icon.EDIT, false, () ->
                Sheets.prompt(act, "Ganti nama akun", "Nama akun", a.name, "Simpan", name -> {
                    store.renameAccount(a, name);
                    refresh();
                })));
        items.add(new Sheets.Item("Keluar dari akun ini", Ui.Icon.LOGOUT, false, () ->
                Sheets.confirm(act, "Keluar dari " + a.name + "?",
                        Profiles.supported()
                                ? "Login akun ini dihapus dari aplikasi. Akun lain tidak terpengaruh."
                                : "Perangkat ini belum mendukung sesi terpisah, jadi login semua akun ikut terhapus.",
                        "Keluar", true, () -> {
                            Profiles.clear(a.profile);
                            Ui.toast(act, "Sesi " + a.name + " dihapus");
                        })));
        items.add(new Sheets.Item("Hapus akun", Ui.Icon.TRASH, true, () ->
                Sheets.confirm(act, "Hapus " + a.name + "?",
                        "Akun beserta login-nya dihapus dari aplikasi ini.",
                        "Hapus", true, () -> {
                            Profiles.wipe(a.profile);
                            store.deleteAccount(a);
                            refresh();
                        })));
        Sheets.menu(act, a.name, s.name, items);
    }

    private void serviceMenu(final Store.Service s) {
        List<Sheets.Item> items = new ArrayList<>();
        items.add(new Sheets.Item("Ganti nama layanan", Ui.Icon.EDIT, false, () ->
                Sheets.prompt(act, "Ganti nama layanan", "Nama layanan", s.name, "Simpan", name -> {
                    store.renameService(s, name);
                    refresh();
                })));
        items.add(new Sheets.Item("Ubah alamat situs", Ui.Icon.EXTERNAL, false, () ->
                Sheets.prompt(act, "Alamat situs", "contoh: muse.ai", s.url, "Simpan", raw -> {
                    String url = Store.normalizeUrl(raw);
                    if (url == null) {
                        Ui.toast(act, "Alamat tidak valid");
                        return;
                    }
                    store.setServiceUrl(s, url);
                    refresh();
                })));
        items.add(new Sheets.Item("Hapus layanan", Ui.Icon.TRASH, true, () ->
                Sheets.confirm(act, "Hapus " + s.name + "?",
                        "Semua akun dan login di layanan ini ikut dihapus dari aplikasi.",
                        "Hapus", true, () -> {
                            for (Store.Account a : store.accountsOf(s.id)) Profiles.wipe(a.profile);
                            store.deleteService(s);
                            refresh();
                        })));
        Sheets.menu(act, s.name, Store.hostOf(s.url), items);
    }

    // ---------- tambah layanan ----------

    private void addServiceSheet() {
        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(Ui.text(act, "Tambah layanan", 20, Ui.TEXT, true), Ui.lp(Ui.MATCH, Ui.WRAP));
        col.addView(Ui.text(act, "Pilih layanan siap pakai atau masukkan alamat sendiri.", 14,
                Ui.MUTED, false), Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 6, 0, 8));

        final Dialog[] box = new Dialog[1];
        for (final Store.Preset p : Store.PRESETS) {
            LinearLayout row = new LinearLayout(act);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(Ui.dp(12), 0, Ui.dp(14), 0);
            row.setBackground(Ui.ripple(Ui.shape(Ui.CARD, 18), 18));
            row.setClickable(true);
            row.setFocusable(true);
            row.addView(Ui.tile(act, p.name, p.color, 38, 12), Ui.sq(38));
            LinearLayout names = new LinearLayout(act);
            names.setOrientation(LinearLayout.VERTICAL);
            names.addView(Ui.text(act, p.name, 16, Ui.TEXT, true), Ui.lp(Ui.MATCH, Ui.WRAP));
            names.addView(Ui.text(act, Store.hostOf(p.url), 12, Ui.MUTED, false),
                    Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 3, 0, 0));
            row.addView(names, Ui.lp(0, Ui.WRAP, 1, 12, 0, 8, 0));
            row.addView(new Ui.Icon(act, Ui.Icon.PLUS, Ui.AMBER), Ui.sq(20));
            row.setOnClickListener(v -> {
                box[0].dismiss();
                store.addService(p.name, p.url, p.cat, p.color);
                Ui.toast(act, p.name + " ditambahkan");
                refresh();
            });
            col.addView(row, Ui.lp(Ui.MATCH, Ui.dp(60), 0, 0, 8, 0, 0));
        }

        col.addView(Ui.text(act, "Situs lain", 16, Ui.TEXT, true),
                Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 22, 0, 0));
        final EditText name = Ui.input(act, "Nama layanan");
        final EditText url = Ui.input(act, "Alamat, contoh: situsku.com");
        url.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        col.addView(name, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 10, 0, 0));
        col.addView(url, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 10, 0, 0));

        // Pilihan kategori: menentukan tab tempat layanan muncul.
        final String[] cats = {Store.CAT_AI, Store.CAT_SOCIAL, Store.CAT_OTHER};
        final String[] catNames = {"AI", "Sosial", "Lainnya"};
        final int[] picked = {2};
        final TextView[] chips = new TextView[3];
        LinearLayout chipRow = new LinearLayout(act);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < 3; i++) {
            final int idx = i;
            TextView ch = Ui.text(act, catNames[i], 14, Ui.MUTED, true);
            ch.setGravity(Gravity.CENTER);
            ch.setClickable(true);
            ch.setFocusable(true);
            ch.setOnClickListener(v -> {
                picked[0] = idx;
                styleChips(chips, picked[0]);
            });
            chips[i] = ch;
            chipRow.addView(ch, Ui.lp(0, Ui.dp(40), 1, 0, 0, i < 2 ? 8 : 0, 0));
        }
        styleChips(chips, picked[0]);
        col.addView(chipRow, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 12, 0, 0));

        TextView ok = Ui.button(act, "Tambah", true);
        col.addView(ok, Ui.lp(Ui.MATCH, Ui.dp(52), 0, 0, 16, 0, 0));
        ok.setOnClickListener(v -> {
            String n = name.getText().toString().trim();
            String u = Store.normalizeUrl(url.getText().toString());
            if (n.isEmpty()) {
                Ui.toast(act, "Isi nama layanan");
                return;
            }
            if (u == null) {
                Ui.toast(act, "Alamat tidak valid");
                return;
            }
            box[0].dismiss();
            store.addService(n, u, cats[picked[0]], Store.colorFor(n));
            Ui.toast(act, n + " ditambahkan");
            refresh();
        });

        ScrollView sv = new ScrollView(act);
        sv.setVerticalScrollBarEnabled(false);
        sv.addView(col);
        box[0] = Sheets.sheet(act, sv);
        box[0].show();
    }

    private static void styleChips(TextView[] chips, int on) {
        for (int i = 0; i < chips.length; i++) {
            boolean sel = i == on;
            chips[i].setTextColor(sel ? Ui.ON_AMBER : Ui.MUTED);
            chips[i].setBackground(sel
                    ? Ui.gradient(0xFFFFD54A, 0xFFFFB300, 20)
                    : Ui.outline(Ui.CARD, 20, Ui.STROKE, 1));
        }
    }
}
