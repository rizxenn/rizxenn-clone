package com.rizxenn.clone;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// Data layanan dan akun, disimpan di SharedPreferences sebagai JSON.
// Login tiap akun TIDAK disimpan di sini; itu ada di profil WebView (lihat Profiles).
final class Store {
    static final String CAT_AI = "ai";
    static final String CAT_SOCIAL = "social";
    static final String CAT_OTHER = "other";

    static final class Service {
        String id;
        String name;
        String url;
        String cat;
        int color;
        boolean collapsed;
    }

    static final class Account {
        String id;
        String serviceId;
        String name;
        String profile; // nama profil WebView, unik per akun
        boolean fav;
    }

    static final class Preset {
        final String name;
        final String url;
        final String cat;
        final int color;

        Preset(String name, String url, String cat, int color) {
            this.name = name;
            this.url = url;
            this.cat = cat;
            this.color = color;
        }
    }

    static final Preset[] PRESETS = {
            new Preset("Muse AI", "https://muse.ai", CAT_AI, 0xFF2563EB),
            new Preset("ChatGPT", "https://chatgpt.com", CAT_AI, 0xFF10A37F),
            new Preset("Claude", "https://claude.ai", CAT_AI, 0xFFD97757),
            new Preset("Instagram", "https://www.instagram.com", CAT_SOCIAL, 0xFFE1306C),
            new Preset("TikTok", "https://www.tiktok.com", CAT_SOCIAL, 0xFF111827),
            new Preset("Facebook", "https://m.facebook.com", CAT_SOCIAL, 0xFF1877F2),
            new Preset("X", "https://x.com", CAT_SOCIAL, 0xFF111827),
    };

    private static final int[] PALETTE = {
            0xFF2563EB, 0xFF7C3AED, 0xFF0EA5E9, 0xFFE11D48, 0xFF16A34A, 0xFFEA580C
    };

    final List<Service> services = new ArrayList<>();
    final List<Account> accounts = new ArrayList<>();

    private final SharedPreferences prefs;
    private int seq = 0;

    Store(Context c) {
        prefs = c.getSharedPreferences("rizxenn_clone", Context.MODE_PRIVATE);
        load();
        if (services.isEmpty()) {
            // Pertama kali dibuka: siapkan Muse AI dengan Akun 1, sama seperti versi lama.
            Preset p = PRESETS[0];
            addService(p.name, p.url, p.cat, p.color);
        }
    }

    // ---------- baca ----------

    List<Account> accountsOf(String serviceId) {
        List<Account> out = new ArrayList<>();
        for (Account a : accounts) if (a.serviceId.equals(serviceId)) out.add(a);
        return out;
    }

    Service service(String id) {
        for (Service s : services) if (s.id.equals(id)) return s;
        return null;
    }

    // ---------- ubah ----------

    Service addService(String name, String url, String cat, int color) {
        Service s = new Service();
        s.id = nextId("s");
        s.name = name;
        s.url = url;
        s.cat = cat;
        s.color = color;
        services.add(s);
        addAccountNoSave(s.id);
        save();
        return s;
    }

    Account addAccount(String serviceId) {
        Account a = addAccountNoSave(serviceId);
        save();
        return a;
    }

    private Account addAccountNoSave(String serviceId) {
        List<Account> existing = accountsOf(serviceId);
        int n = existing.size() + 1;
        while (nameTaken(existing, "Akun " + n)) n++;
        Account a = new Account();
        a.id = nextId("a");
        a.serviceId = serviceId;
        a.name = "Akun " + n;
        a.profile = "p_" + a.id;
        accounts.add(a);
        return a;
    }

    private static boolean nameTaken(List<Account> list, String name) {
        for (Account a : list) if (a.name.equalsIgnoreCase(name)) return true;
        return false;
    }

    void renameAccount(Account a, String name) {
        a.name = name;
        save();
    }

    void renameService(Service s, String name) {
        s.name = name;
        save();
    }

    void setServiceUrl(Service s, String url) {
        s.url = url;
        save();
    }

    void setCollapsed(Service s, boolean collapsed) {
        s.collapsed = collapsed;
        save();
    }

    void toggleFav(Account a) {
        a.fav = !a.fav;
        save();
    }

    void deleteAccount(Account a) {
        accounts.remove(a);
        save();
    }

    void deleteService(Service s) {
        for (Account a : accountsOf(s.id)) accounts.remove(a);
        services.remove(s);
        save();
    }

    // ---------- util ----------

    static int colorFor(String name) {
        return PALETTE[Math.abs(name.toLowerCase(Locale.ROOT).hashCode()) % PALETTE.length];
    }

    // Mengembalikan alamat lengkap (https://...) atau null bila tidak valid.
    static String normalizeUrl(String raw) {
        if (raw == null) return null;
        String u = raw.trim();
        if (u.isEmpty()) return null;
        if (!u.toLowerCase(Locale.ROOT).matches("^https?://.*")) u = "https://" + u;
        String host = Uri.parse(u).getHost();
        if (host == null || !host.contains(".") || host.contains(" ")) return null;
        return u;
    }

    static String hostOf(String url) {
        String h = Uri.parse(url).getHost();
        if (h == null) return url;
        return h.startsWith("www.") ? h.substring(4) : h;
    }

    private String nextId(String prefix) {
        seq++;
        return prefix + Long.toString(System.currentTimeMillis(), 36) + seq;
    }

    // ---------- simpan / muat ----------

    private void save() {
        try {
            JSONObject root = new JSONObject();
            root.put("seq", seq);
            JSONArray sa = new JSONArray();
            for (Service s : services) {
                JSONObject o = new JSONObject();
                o.put("id", s.id);
                o.put("name", s.name);
                o.put("url", s.url);
                o.put("cat", s.cat);
                o.put("color", s.color);
                o.put("collapsed", s.collapsed);
                sa.put(o);
            }
            root.put("services", sa);
            JSONArray aa = new JSONArray();
            for (Account a : accounts) {
                JSONObject o = new JSONObject();
                o.put("id", a.id);
                o.put("serviceId", a.serviceId);
                o.put("name", a.name);
                o.put("profile", a.profile);
                o.put("fav", a.fav);
                aa.put(o);
            }
            root.put("accounts", aa);
            prefs.edit().putString("data", root.toString()).apply();
        } catch (JSONException ignored) {
            // Tidak mungkin terjadi untuk tipe data di atas.
        }
    }

    private void load() {
        String raw = prefs.getString("data", null);
        if (raw == null) return;
        try {
            JSONObject root = new JSONObject(raw);
            seq = root.optInt("seq", 0);
            JSONArray sa = root.optJSONArray("services");
            if (sa != null) {
                for (int i = 0; i < sa.length(); i++) {
                    JSONObject o = sa.getJSONObject(i);
                    Service s = new Service();
                    s.id = o.getString("id");
                    s.name = o.getString("name");
                    s.url = o.getString("url");
                    s.cat = o.optString("cat", CAT_OTHER);
                    s.color = o.optInt("color", PALETTE[0]);
                    s.collapsed = o.optBoolean("collapsed", false);
                    services.add(s);
                }
            }
            JSONArray aa = root.optJSONArray("accounts");
            if (aa != null) {
                for (int i = 0; i < aa.length(); i++) {
                    JSONObject o = aa.getJSONObject(i);
                    Account a = new Account();
                    a.id = o.getString("id");
                    a.serviceId = o.getString("serviceId");
                    a.name = o.getString("name");
                    a.profile = o.getString("profile");
                    a.fav = o.optBoolean("fav", false);
                    accounts.add(a);
                }
            }
        } catch (JSONException e) {
            // Data rusak: mulai dari awal supaya aplikasi tetap bisa dibuka.
            services.clear();
            accounts.clear();
        }
    }
}
