package com.rizxenn.clone;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.EditText;
import android.widget.FrameLayout;

import org.json.JSONArray;

import java.lang.reflect.Field;
import java.lang.reflect.Method;

/** Tampilan 2.0 (WebView) yang menutupi beranda lama. Sesi dan Ruang AI tetap memakai kode asli. */
public class ProActivity extends MainActivity implements Runnable {
    private WebView web;
    private boolean classic;
    private String pendingOpen;
    private String pendingRoom;

    @Override
    protected void onActivityResult(int request, int result, android.content.Intent data) {
        if (request == 7002) {
            if (result == RESULT_OK) startService(new android.content.Intent(this, RizxennVpnService.class));
            return;
        }
        if (request == FolderAccess.REQUEST) {
            FolderAccess.onResult(this, result, data);
            return;
        }
        super.onActivityResult(request, result, data);
    }

    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff0b1431);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebChromeClient(new ProChrome(this));
        web.loadUrl("file:///android_asset/pro/index.html");
        addContentView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.postDelayed(this, 300);
    }

    private static Object get(Class<?> type, Object target, String name) throws Exception {
        Field f = type.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(target);
    }

    private Object main(String name) throws Exception {
        return get(MainActivity.class, this, name);
    }

    private static Store.Account find(Store store, String id) {
        for (Store.Service s : store.services) {
            for (Store.Account a : store.accountsOf(s.id)) {
                if (a.id.equals(id)) return a;
            }
        }
        return null;
    }

    private String pref(String file, String key, String fallback) {
        return getSharedPreferences(file, MODE_PRIVATE).getString(key, fallback);
    }

    String handle(String command, String json) {
        if (command.equals("vpn")) {
            String act = ""; try { act = new org.json.JSONArray(json).optString(0); } catch (Exception ignored) {}
            if ("on".equals(act)) {
                android.content.Intent prep = android.net.VpnService.prepare(this);
                if (prep != null) startActivityForResult(prep, 7002);
                else startService(new android.content.Intent(this, RizxennVpnService.class));
            } else {
                android.content.Intent i = new android.content.Intent(this, RizxennVpnService.class);
                i.setAction("stop"); startService(i);
            }
            return "ok";
        }
        if (command.startsWith("dir")) return FolderAccess.handle(this, command, json);
        if (command.startsWith("mail")) return FakeMail.handle(this, command, json);
        try {
            JSONArray args = new JSONArray(json);
            String first = args.optString(0);
            String second = args.optString(1);
            Store store = (Store) main("store");
            Store.Account account = find(store, first);
            Store.Service service = store.service(first);
            switch (command) {
                case "load": return pref("rz_pro", "s", "{}");
                case "data": return pref("rizxenn_clone", "data", "{}");
                case "history": return pref("ruang_bersama", "history", "[]");
                case "cookies": {
                    Store.Account a = find(store, first);
                    Store.Service sv = a != null ? store.service(a.serviceId) : null;
                    return (a != null && sv != null) ? Profiles.cookies(a.profile, sv.url) : "";
                }
                case "setcookies": {
                    Store.Account a = find(store, first);
                    Store.Service sv = a != null ? store.service(a.serviceId) : null;
                    if (a == null || sv == null) return "0";
                    JSONArray pairs = new JSONArray(second);
                    String[] arr = new String[pairs.length()];
                    for (int i = 0; i < pairs.length(); i++) arr[i] = pairs.optString(i);
                    return String.valueOf(Profiles.setCookies(a.profile, sv.url, arr));
                }
                case "restoredata": {
                    getSharedPreferences("rizxenn_clone", MODE_PRIVATE).edit().putString("data", first).apply();
                    if (second.length() > 2) getSharedPreferences("rz_pro", MODE_PRIVATE).edit().putString("s", second).apply();
                    break;
                }
                case "save":
                    SharedPreferences.Editor e = getSharedPreferences("rz_pro", MODE_PRIVATE).edit();
                    e.putString("s", first).apply();
                    break;
                case "open": pendingOpen = first; break;
                case "room": pendingRoom = first; break;
                case "classic": classic = true; break;
                case "exit": finish(); break;
                case "addacc": store.addAccount(first); break;
                case "addsvc":
                    store.addService(first, Store.normalizeUrl(second), args.optString(2), args.optInt(3));
                    break;
                case "rensvc": if (service != null) store.renameService(service, second); break;
                case "delsvc":
                    if (service != null) {
                        for (Store.Account a : store.accountsOf(service.id)) Profiles.wipe(a.profile);
                        store.deleteService(service);
                    }
                    break;
                case "renacc": if (account != null) store.renameAccount(account, second); break;
                case "fav": if (account != null) store.toggleFav(account); break;
                case "delacc":
                    if (account != null) {
                        Profiles.wipe(account.profile);
                        store.deleteAccount(account);
                    }
                    break;
                case "logout": if (account != null) Profiles.clear(account.profile); break;
                case "copy":
                    ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE))
                            .setPrimaryClip(ClipData.newPlainText("rizxenn", first));
                    break;
                case "share":
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, first);
                    startActivity(Intent.createChooser(send, "Bagikan"));
                    break;
                default: break;
            }
            return "";
        } catch (Exception ex) {
            return "ERR:" + ex;
        }
    }

    void js(String code) {
        web.evaluateJavascript(code, null);
    }

    private void openPending() throws Exception {
        if (pendingRoom != null) {
            String text = pendingRoom;
            pendingRoom = null;
            Method open = MainActivity.class.getDeclaredMethod("openRoom");
            open.setAccessible(true);
            open.invoke(this);
            if (text.length() > 0) {
                ((EditText) get(RoomView.class, main("room"), "input")).setText(text);
            }
        }
        if (pendingOpen != null) {
            String id = pendingOpen;
            pendingOpen = null;
            Store store = (Store) main("store");
            Store.Account account = find(store, id);
            if (account == null) return;
            Store.Service service = store.service(account.serviceId);
            if (service == null) return;
            Method open = MainActivity.class.getDeclaredMethod("openSession", Store.Service.class, Store.Account.class);
            open.setAccessible(true);
            open.invoke(this, service, account);
        }
    }

    /** Berulang tiap 300 ms: atur tampil/sembunyi dan catat waktu pemakaian. */
    @Override
    public void run() {
        try {
            openPending();
            Object session = main("session");
            Object room = main("room");
            int visibility = session != null || room != null || classic ? View.GONE : View.VISIBLE;
            if (web.getVisibility() != visibility) {
                web.setVisibility(visibility);
                if (visibility == View.VISIBLE) js("window.rzShow&&rzShow()");
            }
            if (hasWindowFocus()) {
                if (session != null) {
                    Store.Account current = (Store.Account) get(SessionView.class, session, "current");
                    if (current != null) js("rzTick('" + current.id + "')");
                } else if (room != null) {
                    js("rzTick('@room')");
                }
            }
        } catch (Exception ignored) {
            // coba lagi pada putaran berikutnya
        }
        web.postDelayed(this, 300);
    }

    @Override
    public void onBackPressed() {
        if (web.getVisibility() == View.VISIBLE) {
            js("rzBack()");
            return;
        }
        try {
            if (classic && main("session") == null && main("room") == null) {
                classic = false;
                return;
            }
        } catch (Exception ignored) {
            // lanjut ke perilaku bawaan
        }
        super.onBackPressed();
    }
}
