package com.rizxenn.clone;

import android.webkit.CookieManager;
import android.webkit.WebView;

import androidx.webkit.Profile;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.HashSet;
import java.util.Set;

// Memisahkan login tiap akun memakai profil WebView (androidx.webkit, sejak 1.9.0).
// Satu profil = cookie, localStorage, dan cache sendiri. Bila WebView di perangkat
// terlalu lama dan belum mendukung profil, semua akun terpaksa berbagi satu sesi.
final class Profiles {
    private Profiles() {}

    private static Boolean supported;
    private static final Set<String> ACTIVE = new HashSet<>();
    private static boolean usedShared = false;

    static boolean supported() {
        if (supported == null) {
            try {
                supported = WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE);
            } catch (Throwable t) {
                supported = false;
            }
        }
        return supported;
    }

    // Harus dipanggil tepat setelah WebView dibuat, sebelum loadUrl pertama.
    // true = akun ini punya sesi sendiri; false = berbagi sesi bawaan.
    static boolean attach(WebView web, String name) {
        if (supported()) {
            try {
                Profile p = ProfileStore.getInstance().getOrCreateProfile(name);
                WebViewCompat.setProfile(web, name);
                CookieManager cm = p.getCookieManager();
                cm.setAcceptCookie(true);
                cm.setAcceptThirdPartyCookies(web, true);
                ACTIVE.add(name);
                return true;
            } catch (Throwable ignored) {
                // jatuh ke sesi bersama di bawah
            }
        }
        try {
            CookieManager cm = CookieManager.getInstance();
            cm.setAcceptCookie(true);
            cm.setAcceptThirdPartyCookies(web, true);
            usedShared = true;
        } catch (Throwable ignored) {
            // WebView tidak tersedia
        }
        return false;
    }

    // Simpan cookie ke disk supaya login tidak hilang saat aplikasi ditutup.
    static void flush() {
        try {
            if (supported() && !ACTIVE.isEmpty()) {
                ProfileStore store = ProfileStore.getInstance();
                for (String n : ACTIVE) {
                    Profile p = store.getProfile(n);
                    if (p != null) p.getCookieManager().flush();
                }
            }
            if (usedShared) CookieManager.getInstance().flush();
        } catch (Throwable ignored) {
            // abaikan
        }
    }

    // Keluar dari akun: hapus cookie dan penyimpanan situs untuk profil ini.
    // Pada mode sesi bersama, ini menghapus sesi semua akun.
    static void clear(String name) {
        try {
            if (supported()) {
                Profile p = ProfileStore.getInstance().getProfile(name);
                if (p != null) {
                    p.getCookieManager().removeAllCookies(null);
                    p.getCookieManager().flush();
                    p.getWebStorage().deleteAllData();
                }
            } else {
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
            }
        } catch (Throwable ignored) {
            // abaikan
        }
    }

    // Cookie sesi akun ini untuk backup terenkripsi (sinkron HP <-> Windows).
    static String cookies(String name, String url) {
        try {
            CookieManager cm;
            if (supported()) {
                Profile prof = ProfileStore.getInstance().getProfile(name);
                cm = prof != null ? prof.getCookieManager() : CookieManager.getInstance();
            } else cm = CookieManager.getInstance();
            String c = cm.getCookie(url);
            return c == null ? "" : c;
        } catch (Throwable t) { return ""; }
    }

    static int setCookies(String name, String url, String[] pairs) {
        int ok = 0;
        try {
            CookieManager cm;
            if (supported()) {
                Profile prof = ProfileStore.getInstance().getOrCreateProfile(name);
                cm = prof.getCookieManager();
            } else cm = CookieManager.getInstance();
            cm.setAcceptCookie(true);
            for (String pair : pairs) {
                if (pair == null || !pair.contains("=")) continue;
                cm.setCookie(url, pair + "; Path=/; Secure");
                ok++;
            }
            cm.flush();
        } catch (Throwable ignored) {}
        return ok;
    }

    // Dipakai saat akun dihapus. WebView akun itu harus sudah di-destroy lebih dulu.
    static void wipe(String name) {
        clear(name);
        if (!supported()) return;
        try {
            ProfileStore.getInstance().deleteProfile(name);
        } catch (Throwable ignored) {
            // Profil masih dianggap dipakai: datanya sudah dikosongkan di atas.
        }
        ACTIVE.remove(name);
    }
}
