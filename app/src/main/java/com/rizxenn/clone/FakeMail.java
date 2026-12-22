package com.rizxenn.clone;

import android.app.Activity;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Email sementara dari fake-email.pro. Hasil dikirim ke JavaScript lewat rzMail(). */
final class FakeMail {
    private static final String BASE = "https://api.fake-email.pro/v1/mailboxes";

    // Tempel kunci API di antara tanda kutip
    private static final String API_KEY = "fep_SUsBSXiI8Vv32mlg7iGlCvaKxtXId8vNgBkN5DzRdNg";

    static String handle(final ProActivity a, final String cmd, String json) {
        try {
            final JSONArray args = new JSONArray(json);
            if (cmd.equals("mailkey")) {
                a.getPreferences(Activity.MODE_PRIVATE).edit()
                        .putString("mailkey", args.getString(0).trim()).apply();
                return "";
            }
            final String key = a.getPreferences(Activity.MODE_PRIVATE).getString("mailkey", API_KEY);
            if (key.isEmpty()) return "ERR:Isi kunci API dulu";
            new Thread(() -> {
                boolean ok = false;
                String body;
                try {
                    String method = "GET", url = BASE;
                    if (cmd.equals("mailnew")) method = "POST";
                    else if (cmd.equals("mailinbox")) url += "/" + enc(args.getString(0)) + "/messages";
                    else if (cmd.equals("mailread")) url += "/" + enc(args.getString(0)) + "/messages/" + enc(args.getString(1));
                    else throw new Exception("Perintah tidak dikenal");
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestMethod(method);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("Authorization", "Bearer " + key);
                    int code = c.getResponseCode();
                    ok = code >= 200 && code < 300;
                    body = read(ok ? c.getInputStream() : c.getErrorStream());
                    if (!ok) body = "HTTP " + code + " " + body;
                    c.disconnect();
                } catch (Exception e) {
                    body = String.valueOf(e.getMessage());
                }
                final String script = "rzMail(" + JSONObject.quote(cmd) + "," + ok + "," + JSONObject.quote(body) + ")";
                a.runOnUiThread(() -> a.js(script));
            }).start();
            return "";
        } catch (Exception e) {
            return "ERR:" + e.getMessage();
        }
    }

    private static String enc(String s) {
        return android.net.Uri.encode(s);
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        try (InputStream s = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = s.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        }
    }
}
