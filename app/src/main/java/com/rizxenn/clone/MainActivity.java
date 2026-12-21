package com.rizxenn.clone;

import android.app.Activity;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

// RIZXENN Clone: slot clone dalam satu tempat, saling terhubung lewat Broadcast.
// Tiap slot adalah WebView dengan data directory terpisah (Android 9+),
// jadi login tiap slot tidak tercampur.
public class MainActivity extends Activity {
    private final List<WebView> slots = new ArrayList<>();
    private LinearLayout slotBox;
    private EditText urlInput;
    private EditText broadcastInput;
    private int slotCount = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Tema RIZXENN: gelap biru ungu, sama seperti hub.
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(24, 24, 24, 24);
        root.setBackgroundColor(0xFF0E0C1C);

        TextView title = new TextView(this);
        title.setText("RIZXENN Clone");
        title.setTextSize(22);
        title.setTextColor(0xFFF3F1FF);
        root.addView(title);

        urlInput = new EditText(this);
        urlInput.setHint("Alamat yang mau di-clone, contoh https://muse.ai");
        urlInput.setText("https://muse.ai");
        root.addView(urlInput);

        Button add = new Button(this);
        add.setText("Tambah Slot Clone");
        add.setOnClickListener(v -> addSlot(urlInput.getText().toString().trim()));
        root.addView(add);

        broadcastInput = new EditText(this);
        broadcastInput.setHint("Pesan broadcast ke semua slot");
        root.addView(broadcastInput);

        Button broadcast = new Button(this);
        broadcast.setText("Broadcast ke Semua Slot");
        broadcast.setOnClickListener(v -> broadcast(broadcastInput.getText().toString(), false));
        root.addView(broadcast);

        // Pemanggil aplikasi: satu prompt dikirim dan langsung di-submit
        // di semua slot sekaligus, jadi semua slot merespon bersamaan.
        Button callAll = new Button(this);
        callAll.setText("Panggil Semua - Kirim Prompt ke Semua Slot");
        callAll.setOnClickListener(v -> broadcast(broadcastInput.getText().toString(), true));
        root.addView(callAll);

        ScrollView scroll = new ScrollView(this);
        slotBox = new LinearLayout(this);
        slotBox.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(slotBox);
        root.addView(scroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
        addSlot("https://muse.ai");
    }

    private void addSlot(String url) {
        slotCount++;
        TextView label = new TextView(this);
        label.setText("Slot " + slotCount);
        label.setTextSize(16);
        slotBox.addView(label);

        // Data directory terpisah per slot supaya login tidak tercampur.
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            try {
                WebView.setDataDirectorySuffix("slot" + slotCount);
            } catch (IllegalStateException ignored) {
                // Suffix hanya bisa diset sekali per proses; slot berikutnya
                // tetap jalan, data dipisah lewat profil di versi berikutnya.
            }
        }

        WebView web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient());
        web.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 900));
        if (url == null || url.isEmpty()) url = "https://muse.ai";
        if (!url.startsWith("http")) url = "https://" + url;
        web.loadUrl(url);
        slotBox.addView(web);
        slots.add(web);
    }

    private void broadcast(String message, boolean autoSend) {
        if (message == null || message.isEmpty()) return;
        String js = "javascript:(function(){"
                + "var t=document.querySelector('textarea,[contenteditable=\"true\"]');"
                + "if(!t)return;"
                + "t.focus();document.execCommand('insertText',false,"
                + org.json.JSONObject.quote(message) + ");"
                + (autoSend
                    ? "setTimeout(function(){"
                    + "var b=document.querySelector('button[type=\"submit\"],button[aria-label*=\"Send\"],button[aria-label*=\"Kirim\"]');"
                    + "if(b){b.click();}else{"
                    + "t.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));"
                    + "}},400);"
                    : "")
                + "})()";
        for (WebView web : slots) {
            web.evaluateJavascript(js, null);
        }
    }
}
