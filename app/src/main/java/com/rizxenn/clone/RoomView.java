package com.rizxenn.clone;

import android.animation.ObjectAnimator;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.animation.LinearInterpolator;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Layar "Ruang Bersama" (Java murni, tanpa library tambahan).
 *
 * Pasang:
 *   RoomView room = new RoomView(context, host);
 *   room.setMembers(listAnggota);
 *   setContentView(room);                  // atau tambahkan ke container layar
 *
 * Sambungkan balasan dari RoomBroadcast ke tiga method ini:
 *   room.showTyping(id);  room.showReply(id, teks);  room.showFailed(id, alasan);
 *
 * Di manifest, Activity-nya sebaiknya memakai android:windowSoftInputMode="adjustResize".
 */
public class RoomView extends FrameLayout {

    // ---------- model & callback ----------

    public static class Member {
        public final String id, name, sub;
        public int tokenPercent = -1;   // -1 = tidak diketahui, bar disembunyikan
        public boolean active = true;

        public Member(String id, String name, String sub) {
            this.id = id; this.name = name; this.sub = sub;
        }
        String key() { return name.replaceAll("\\s+", "") + sub.replaceAll("\\D+", ""); }
        String label() { return sub.isEmpty() ? name : name + " " + sub; }
    }

    public interface Host {
        void onSend(String prompt, List<String> memberIds, int mode); // 0 paralel, 1 bergiliran, 2 tim pr.social
        void onBack();
    }

    // ---------- warna ----------

    private static final int BG = 0xFF0A1128, SURFACE = 0xFF121C3D, SURFACE2 = 0xFF1A2650,
            STROKE = 0xFF26345F, TEXT = 0xFFF2F5FF, MUTED = 0xFF9AA8D0,
            AMBER1 = 0xFFFFC933, AMBER2 = 0xFFFF9F1C, ON_AMBER = 0xFF1A1200,
            RED = 0xFFFF8A8A, GREEN = 0xFF34D399, WARN = 0xFFFFB347;
    private static final int[] PAL = {0xFFC4A8FF, 0xFFFF9EC7, 0xFF5EE6C8, 0xFF7CC4FF, 0xFF8FE388, 0xFFFFD166};

    // ---------- state ----------

    private final Host host;
    private final float d;
    private final List<Member> members = new ArrayList<>();
    private final Map<String, Card> pending = new HashMap<>();
    private LinearLayout chipRow, feed;
    private ScrollView scroll;
    private EditText input;
    private TextView subtitle, hint, send, modeParallel, modeTurn, modeTeam;
    private View emptyState;
    private int mode = 0;
    private Turn lastTurn;

    private class Turn {
        int total, done;
        TextView progress;
        final Map<String, TextView> minis = new HashMap<>();
        String time;
        void refresh() {
            progress.setText(done >= total ? "Semua menjawab · " + time : done + "/" + total + " menjawab · " + time);
        }
    }

    private class Card {
        Member m; Turn turn;
        LinearLayout bubble; TextView time;
        final List<ObjectAnimator> anims = new ArrayList<>();
        void stop() { for (ObjectAnimator a : anims) a.cancel(); anims.clear(); }
    }

    // ---------- konstruksi ----------

    public RoomView(Context c, Host host) {
        super(c);
        this.host = host;
        this.d = c.getResources().getDisplayMetrics().density;
        setBackgroundColor(BG);

        LinearLayout root = new LinearLayout(c);
        root.setOrientation(LinearLayout.VERTICAL);
        addView(root, new LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            v.setPadding(0, in.getSystemWindowInsetTop(), 0, in.getSystemWindowInsetBottom());
            return in;
        });

        root.addView(buildHeader(c));
        root.addView(buildMembers(c));
        root.addView(line(c));

        scroll = new ScrollView(c);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        feed = new LinearLayout(c);
        feed.setOrientation(LinearLayout.VERTICAL);
        feed.setPadding(dp(16), dp(14), dp(16), dp(14));
        scroll.addView(feed, new ViewGroup.LayoutParams(-1, -2));
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        emptyState = buildEmpty(c);
        feed.addView(emptyState);

        root.addView(buildComposer(c));
        post(this::requestApplyInsets);
    }

    private View buildHeader(Context c) {
        LinearLayout h = new LinearLayout(c);
        h.setOrientation(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.CENTER_VERTICAL);
        h.setPadding(dp(14), dp(12), dp(16), dp(10));

        TextView back = text(c, "‹", 28, TEXT, true);
        back.setGravity(Gravity.CENTER);
        back.setBackground(box(SURFACE, 14, STROKE));
        back.setContentDescription("Kembali");
        back.setOnClickListener(v -> host.onBack());
        h.addView(back, new LinearLayout.LayoutParams(dp(44), dp(44)));

        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(12), 0, 0, 0);
        col.addView(text(c, "Ruang Bersama", 21, TEXT, true));
        subtitle = text(c, "Belum ada anggota", 13, MUTED, false);
        col.addView(subtitle);
        h.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
        return h;
    }

    private View buildMembers(Context c) {
        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(0, dp(4), 0, dp(10));

        LinearLayout head = new LinearLayout(c);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(dp(16), 0, dp(10), 0);
        head.addView(text(c, "Anggota", 14, TEXT, true), new LinearLayout.LayoutParams(0, -2, 1f));
        head.addView(quick(c, "Semua", true));
        head.addView(quick(c, "Kosongkan", false));
        box.addView(head);

        HorizontalScrollView hs = new HorizontalScrollView(c);
        hs.setHorizontalScrollBarEnabled(false);
        chipRow = new LinearLayout(c);
        chipRow.setPadding(dp(16), dp(6), dp(16), 0);
        hs.addView(chipRow);
        box.addView(hs);
        return box;
    }

    private TextView quick(Context c, String label, boolean on) {
        TextView t = text(c, label, 13, AMBER1, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(12), 0, dp(12), 0);
        t.setMinHeight(dp(44));
        t.setOnClickListener(v -> {
            for (Member m : members) m.active = on;
            refreshChips();
        });
        return t;
    }

    private View buildEmpty(Context c) {
        LinearLayout e = new LinearLayout(c);
        e.setOrientation(LinearLayout.VERTICAL);
        e.setGravity(Gravity.CENTER_HORIZONTAL);
        e.setPadding(dp(8), dp(56), dp(8), dp(8));

        TextView icon = text(c, "✦", 34, ON_AMBER, true);
        icon.setGravity(Gravity.CENTER);
        icon.setBackground(amber(26));
        e.addView(icon, new LinearLayout.LayoutParams(dp(84), dp(84)));

        TextView t = text(c, "Panggil semua AI sekaligus", 20, TEXT, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(20), 0, dp(6));
        e.addView(t);
        TextView s = text(c, "Tulis satu prompt, semua anggota aktif menjawab di ruangan ini. Ketik @nama untuk memanggil satu AI saja.", 14, MUTED, false);
        s.setGravity(Gravity.CENTER);
        s.setLineSpacing(0, 1.25f);
        e.addView(s);

        String[][] ideas = {
                {"Absen pagi", "Selamat pagi, semua absen dan lapor kondisi."},
                {"Bandingkan", "Jelaskan singkat, lalu beri kelebihan dan kekurangannya."},
                {"Ringkas", "Ringkas dalam 3 poin."}};
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setGravity(Gravity.CENTER_HORIZONTAL);
        row.setPadding(0, dp(22), 0, 0);
        for (final String[] idea : ideas) {
            TextView chip = text(c, idea[0], 14, TEXT, true);
            chip.setGravity(Gravity.CENTER);
            chip.setBackground(box(SURFACE, 22, STROKE));
            chip.setOnClickListener(v -> { input.setText(idea[1]); input.setSelection(idea[1].length()); input.requestFocus(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(220), dp(44));
            lp.topMargin = dp(8);
            row.addView(chip, lp);
        }
        e.addView(row);
        return e;
    }

    private View buildComposer(Context c) {
        LinearLayout p = new LinearLayout(c);
        p.setOrientation(LinearLayout.VERTICAL);
        p.setBackgroundColor(0xFF0D1633);
        p.setPadding(dp(14), dp(10), dp(14), dp(12));

        LinearLayout seg = new LinearLayout(c);
        seg.setBackground(box(SURFACE, 14, STROKE));
        seg.setPadding(dp(4), dp(4), dp(4), dp(4));
        modeParallel = segment(c, "⚡ Paralel", 0);
        modeTurn = segment(c, "☰ Bergiliran", 1);
        modeTeam = segment(c, "👥 Tim", 2);
        seg.addView(modeParallel, new LinearLayout.LayoutParams(0, dp(40), 1f));
        seg.addView(modeTurn, new LinearLayout.LayoutParams(0, dp(40), 1f));
        seg.addView(modeTeam, new LinearLayout.LayoutParams(0, dp(40), 1f));
        p.addView(seg);
        paintModes();

        LinearLayout row = new LinearLayout(c);
        row.setGravity(Gravity.BOTTOM);
        row.setPadding(0, dp(10), 0, 0);

        input = new EditText(c);
        input.setHint("Tulis prompt untuk semua AI");
        input.setHintTextColor(0xFF6F7FA8);
        input.setTextColor(TEXT);
        input.setTextSize(15);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        input.setMaxLines(5);
        input.setMinHeight(dp(52));
        input.setBackground(box(SURFACE, 26, STROKE));
        input.setPadding(dp(18), dp(12), dp(18), dp(12));
        row.addView(input, new LinearLayout.LayoutParams(0, -2, 1f));

        send = text(c, "↑", 24, ON_AMBER, true);
        send.setGravity(Gravity.CENTER);
        send.setBackground(amber(26));
        send.setContentDescription("Panggil semua AI");
        send.setOnClickListener(v -> submit());
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(dp(52), dp(52));
        slp.leftMargin = dp(10);
        row.addView(send, slp);
        p.addView(row);

        hint = text(c, "", 12, MUTED, false);
        hint.setPadding(dp(6), dp(8), 0, 0);
        p.addView(hint);

        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int n) {}
            public void onTextChanged(CharSequence s, int a, int b, int n) {}
            public void afterTextChanged(Editable e) { refreshHint(); }
        });
        return p;
    }

    private TextView segment(Context c, String label, final int segMode) {
        TextView t = text(c, label, 13, MUTED, true);
        t.setGravity(Gravity.CENTER);
        t.setOnClickListener(v -> { mode = segMode; paintModes(); refreshHint(); });
        return t;
    }

    private void paintModes() {
        modeParallel.setBackground(mode == 0 ? box(0xFF3A2D0A, 10, AMBER2) : null);
        modeParallel.setTextColor(mode == 0 ? AMBER1 : MUTED);
        modeTurn.setBackground(mode == 1 ? box(0xFF3A2D0A, 10, AMBER2) : null);
        modeTurn.setTextColor(mode == 1 ? AMBER1 : MUTED);
        modeTeam.setBackground(mode == 2 ? box(0xFF3A2D0A, 10, AMBER2) : null);
        modeTeam.setTextColor(mode == 2 ? AMBER1 : MUTED);
    }

    // ---------- API untuk Activity / RoomBroadcast ----------

    public void setMembers(List<Member> list) {
        members.clear();
        members.addAll(list);
        refreshChips();
        restoreHistory();
    }

    private void saveHistory(String kind, String id, String text) {
        try {
            SharedPreferences sp = getContext().getSharedPreferences("ruang_bersama", Context.MODE_PRIVATE);
            org.json.JSONArray arr = new org.json.JSONArray(sp.getString("history", "[]"));
            org.json.JSONObject o = new org.json.JSONObject();
            o.put("kind", kind); o.put("id", id); o.put("text", text);
            arr.put(o);
            while (arr.length() > 200) arr.remove(0);
            sp.edit().putString("history", arr.toString()).apply();
        } catch (Exception ignored) {}
    }

    private void restoreHistory() {
        try {
            SharedPreferences sp = getContext().getSharedPreferences("ruang_bersama", Context.MODE_PRIVATE);
            org.json.JSONArray arr = new org.json.JSONArray(sp.getString("history", "[]"));
            if (arr.length() == 0) return;
            if (emptyState != null) { feed.removeView(emptyState); emptyState = null; }
            for (int i = 0; i < arr.length(); i++) {
                org.json.JSONObject o = arr.getJSONObject(i);
                if ("user".equals(o.optString("kind"))) {
                    addUserBubble(o.optString("text"), members);
                } else {
                    finish(o.optString("id"), o.optString("text"), false);
                }
            }
            scrollDown();
        } catch (Exception ignored) {}
    }

    public void showTyping(final String id) {
        post(() -> {
            Card card = cardFor(id);
            if (card == null) return;
            card.stop();
            card.bubble.removeAllViews();
            LinearLayout dots = new LinearLayout(getContext());
            for (int i = 0; i < 3; i++) {
                View dot = new View(getContext());
                GradientDrawable g = new GradientDrawable();
                g.setShape(GradientDrawable.OVAL);
                g.setColor(color(card.m));
                dot.setBackground(g);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(7), dp(7));
                lp.rightMargin = dp(5);
                lp.topMargin = dp(5); lp.bottomMargin = dp(5);
                dots.addView(dot, lp);
                ObjectAnimator a = ObjectAnimator.ofFloat(dot, "alpha", 0.25f, 1f);
                a.setDuration(520);
                a.setRepeatCount(ObjectAnimator.INFINITE);
                a.setRepeatMode(ObjectAnimator.REVERSE);
                a.setInterpolator(new LinearInterpolator());
                a.setStartDelay(i * 160L);
                a.start();
                card.anims.add(a);
            }
            card.bubble.addView(dots);
            scrollDown();
        });
    }

    public void showReply(final String id, final String reply) {
        saveHistory("reply", id, reply);
        post(() -> finish(id, reply, false));
    }

    public void showFailed(final String id, final String reason) {
        post(() -> finish(id, "Gagal: " + reason, true));
    }

    // ---------- kirim ----------

    private void submit() {
        String text = input.getText().toString().trim();
        if (text.isEmpty()) return;
        List<Member> targets = resolveTargets(text);
        if (targets.isEmpty()) {
            Toast.makeText(getContext(), "Aktifkan minimal satu AI", Toast.LENGTH_SHORT).show();
            return;
        }
        if (mode == 2 && targets.size() < 2) {
            Toast.makeText(getContext(), "Mode Tim butuh minimal 2 AI aktif: 1 koordinator + 1 karyawan pr.social", Toast.LENGTH_LONG).show();
            return;
        }
        input.setText("");
        if (emptyState != null) { feed.removeView(emptyState); emptyState = null; }
        addUserBubble(text, targets);
        saveHistory("user", "", text);
        List<String> ids = new ArrayList<>();
        for (Member m : targets) ids.add(m.id);
        host.onSend(text, ids, mode);
    }

    private List<Member> resolveTargets(String text) {
        List<Member> named = new ArrayList<>();
        boolean all = false;
        Matcher mt = Pattern.compile("@([\\p{L}\\p{N}]+)").matcher(text);
        while (mt.find()) {
            String k = mt.group(1);
            if (k.equalsIgnoreCase("semua")) { all = true; continue; }
            for (Member m : members) if (m.key().equalsIgnoreCase(k) && !named.contains(m)) named.add(m);
        }
        if (!named.isEmpty() && !all) return named;
        List<Member> act = new ArrayList<>();
        for (Member m : members) if (m.active) act.add(m);
        return act;
    }

    private void refreshHint() {
        if (hint == null) return;
        String text = input.getText().toString();
        List<Member> t = resolveTargets(text);
        String modeText = mode == 0 ? "bersamaan" : mode == 1 ? "bergiliran" : "Mode Tim pr.social (koordinator membagi, karyawan mengerjakan, koordinator mengecek)";
        if (t.isEmpty()) hint.setText("Belum ada AI aktif. Ketuk nama anggota di atas.");
        else hint.setText("Dikirim ke " + t.size() + " AI, " + modeText + ".");
        boolean ok = !text.trim().isEmpty();
        send.setAlpha(ok ? 1f : 0.5f);
    }

    // ---------- tampilan pesan ----------

    private void addUserBubble(String text, List<Member> targets) {
        Context c = getContext();
        LinearLayout wrap = new LinearLayout(c);
        wrap.setOrientation(LinearLayout.VERTICAL);
        wrap.setGravity(Gravity.END);

        TextView b = text(c, text, 15, ON_AMBER, false);
        b.setLineSpacing(0, 1.2f);
        b.setTextIsSelectable(true);
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{AMBER1, AMBER2});
        float r = dp(20), s = dp(6);
        g.setCornerRadii(new float[]{r, r, r, r, s, s, r, r});
        b.setBackground(g);
        b.setPadding(dp(15), dp(11), dp(15), dp(11));
        b.setMaxWidth(dp(300));
        wrap.addView(b, new LinearLayout.LayoutParams(-2, -2));

        Turn turn = new Turn();
        turn.total = targets.size();
        turn.time = now();
        LinearLayout meta = new LinearLayout(c);
        meta.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        meta.setPadding(0, dp(7), 0, 0);
        for (Member m : targets) {
            TextView mini = text(c, m.name.substring(0, 1).toUpperCase(), 10, MUTED, true);
            mini.setGravity(Gravity.CENTER);
            mini.setBackground(oval(SURFACE2, STROKE));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(22), dp(22));
            lp.rightMargin = dp(3);
            meta.addView(mini, lp);
            turn.minis.put(m.id, mini);
        }
        turn.progress = text(c, "", 12, MUTED, false);
        turn.progress.setPadding(dp(6), 0, 0, 0);
        turn.refresh();
        meta.addView(turn.progress);
        wrap.addView(meta);
        lastTurn = turn;

        addRow(wrap, Gravity.END);
    }

    private Card cardFor(String id) {
        Card existing = pending.get(id);
        if (existing != null) return existing;
        Member m = find(id);
        if (m == null) return null;
        Context c = getContext();
        Card card = new Card();
        card.m = m;
        card.turn = lastTurn;

        LinearLayout row = new LinearLayout(c);
        row.setGravity(Gravity.TOP);
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(dp(40), dp(40));
        alp.rightMargin = dp(10);
        row.addView(avatar(c, m, 40), alp);

        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout head = new LinearLayout(c);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.addView(text(c, m.name, 14, color(m), true));
        if (!m.sub.isEmpty()) {
            TextView chip = text(c, m.sub, 11, 0xFFB4BFE0, true);
            chip.setBackground(box(SURFACE2, 10, 0));
            chip.setPadding(dp(8), dp(2), dp(8), dp(2));
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(-2, -2);
            clp.leftMargin = dp(8);
            head.addView(chip, clp);
        }
        card.time = text(c, now(), 12, 0xFF8793B8, false);
        card.time.setPadding(dp(8), 0, 0, 0);
        head.addView(card.time);
        col.addView(head);

        card.bubble = new LinearLayout(c);
        card.bubble.setOrientation(LinearLayout.VERTICAL);
        card.bubble.setBackground(bubbleBg(SURFACE));
        card.bubble.setPadding(dp(14), dp(10), dp(14), dp(10));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(-2, -2);
        blp.topMargin = dp(6);
        col.addView(card.bubble, blp);

        row.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
        addRow(row, Gravity.START);
        pending.put(id, card);
        return card;
    }

    private void finish(String id, String body, boolean failed) {
        Card card = cardFor(id);
        if (card == null) return;
        pending.remove(id);
        card.stop();
        card.time.setText(now());
        Context c = getContext();
        card.bubble.removeAllViews();
        card.bubble.setBackground(bubbleBg(failed ? 0xFF3A1A24 : SURFACE));

        TextView t = text(c, body, 15, failed ? RED : TEXT, false);
        t.setLineSpacing(0, 1.25f);
        t.setTextIsSelectable(true);
        card.bubble.addView(t);

        if (!failed) {
            LinearLayout foot = new LinearLayout(c);
            foot.setGravity(Gravity.CENTER_VERTICAL);
            foot.setPadding(0, dp(6), 0, 0);
            final String copy = body;
            TextView cp = text(c, "Salin", 12, AMBER1, true);
            cp.setGravity(Gravity.CENTER);
            cp.setMinHeight(dp(36));
            cp.setOnClickListener(v -> {
                ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("jawaban", copy));
                Toast.makeText(getContext(), "Jawaban disalin", Toast.LENGTH_SHORT).show();
            });
            foot.addView(cp);
            card.bubble.addView(foot);
        }
        if (card.m.tokenPercent >= 0) card.bubble.addView(tokenBar(c, card.m.tokenPercent));

        if (card.turn != null) {
            card.turn.done++;
            TextView mini = card.turn.minis.get(id);
            if (mini != null) {
                mini.setBackground(oval(failed ? RED : color(card.m), 0));
                mini.setTextColor(ON_AMBER);
            }
            card.turn.refresh();
        }
        scrollDown();
    }

    private View tokenBar(Context c, int pct) {
        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(0, dp(4), 0, 0);
        TextView lbl = text(c, pct == 0 ? "Token habis" : "Sisa token " + pct + "%", 11.5f, MUTED, false);
        box.addView(lbl);
        LinearLayout track = new LinearLayout(c);
        track.setBackground(box(0xFF232D52, 3, 0));
        View fill = new View(c);
        fill.setBackground(box(pct == 0 ? RED : pct <= 30 ? WARN : GREEN, 3, 0));
        track.addView(fill, new LinearLayout.LayoutParams(0, dp(4), Math.max(pct, 1)));
        track.addView(new View(c), new LinearLayout.LayoutParams(0, dp(4), 100 - Math.max(pct, 1)));
        LinearLayout.LayoutParams tl = new LinearLayout.LayoutParams(-1, dp(4));
        tl.topMargin = dp(5);
        box.addView(track, tl);
        return box;
    }

    private void addRow(View v, int gravity) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(16);
        lp.gravity = gravity;
        feed.addView(v, lp);
        v.setAlpha(0f);
        v.setTranslationY(dp(10));
        v.animate().alpha(1f).translationY(0f).setDuration(220).start();
        scrollDown();
    }

    // ---------- anggota ----------

    private void refreshChips() {
        chipRow.removeAllViews();
        Context c = getContext();
        int active = 0;
        for (final Member m : members) {
            if (m.active) active++;
            LinearLayout chip = new LinearLayout(c);
            chip.setGravity(Gravity.CENTER_VERTICAL);
            chip.setPadding(dp(6), 0, dp(14), 0);
            chip.setBackground(box(m.active ? 0xFF16224A : SURFACE, 24, m.active ? color(m) : STROKE));
            chip.setAlpha(m.active ? 1f : 0.6f);
            LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(dp(34), dp(34));
            alp.rightMargin = dp(9);
            chip.addView(avatar(c, m, 34), alp);
            LinearLayout col = new LinearLayout(c);
            col.setOrientation(LinearLayout.VERTICAL);
            col.addView(text(c, m.name, 13, TEXT, true));
            String sub = m.sub;
            if (m.tokenPercent >= 0) sub = (sub.isEmpty() ? "" : sub + " · ") + (m.tokenPercent == 0 ? "habis" : m.tokenPercent + "%");
            if (!sub.isEmpty()) col.addView(text(c, sub, 11, MUTED, false));
            chip.addView(col);
            chip.setContentDescription(m.label() + (m.active ? ", aktif" : ", nonaktif"));
            chip.setOnClickListener(v -> { m.active = !m.active; refreshChips(); });
            chip.setOnLongClickListener(v -> {
                String cur = input.getText().toString();
                String add = (cur.isEmpty() || cur.endsWith(" ") ? "" : " ") + "@" + m.key() + " ";
                input.setText(cur + add);
                input.setSelection(input.getText().length());
                input.requestFocus();
                return true;
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, dp(48));
            lp.rightMargin = dp(8);
            chipRow.addView(chip, lp);
        }
        subtitle.setText(members.isEmpty() ? "Belum ada anggota" : active + " dari " + members.size() + " AI aktif");
        refreshHint();
    }

    private Member find(String id) {
        for (Member m : members) if (m.id.equals(id)) return m;
        return null;
    }

    // ---------- util tampilan ----------

    private TextView avatar(Context c, Member m, int size) {
        TextView t = text(c, m.name.substring(0, 1).toUpperCase(), size * 0.42f, color(m), true);
        t.setGravity(Gravity.CENTER);
        t.setBackground(oval((color(m) & 0x00FFFFFF) | 0x33000000, color(m)));
        return t;
    }

    private int color(Member m) { return PAL[(m.id.hashCode() & 0x7fffffff) % PAL.length]; }

    private GradientDrawable oval(int fill, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(fill);
        if (stroke != 0) g.setStroke(dp(1.5f), stroke);
        return g;
    }

    private GradientDrawable bubbleBg(int fill) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setStroke(dp(1), STROKE);
        float r = dp(18), s = dp(6);
        g.setCornerRadii(new float[]{s, s, r, r, r, r, r, r});
        return g;
    }

    private GradientDrawable box(int fill, float radiusDp, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(dp(radiusDp));
        if (stroke != 0) g.setStroke(dp(1), stroke);
        return g;
    }

    private GradientDrawable amber(float radiusDp) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{AMBER1, AMBER2});
        g.setCornerRadius(dp(radiusDp));
        return g;
    }

    private View line(Context c) {
        View v = new View(c);
        v.setBackgroundColor(0xFF18234A);
        v.setLayoutParams(new LinearLayout.LayoutParams(-1, dp(1)));
        return v;
    }

    private TextView text(Context c, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private int dp(float v) { return Math.round(v * d); }

    private String now() { return new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()); }

    private void scrollDown() { scroll.post(() -> scroll.fullScroll(View.FOCUS_DOWN)); }
}
