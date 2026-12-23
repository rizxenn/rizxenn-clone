package com.rizxenn.clone;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.view.View;
import android.webkit.WebView;
import android.widget.TextView;

/** Tombol ✉: tampil selama sesi terbuka, menunya diteruskan ke mxMenu() di auto.js. */
public class MailAssist implements View.OnClickListener,
        DialogInterface.OnClickListener, Runnable {
    public Activity act;
    public TextView button;
    public WebView ui;

    public MailAssist(Activity act, TextView button, WebView ui) {
        this.act = act;
        this.button = button;
        this.ui = ui;
    }

    @Override
    public void onClick(View v) {
        CharSequence[] items = {
                "Isi email sementara",
                "Ambil dan isi kode OTP",
                "Ganti email (buat baru)",
                "Isi Gmail saya",
                "Salin email sementara",
                "Isi otomatis: nyala / mati",
                "Isi username",
                "Isi tanggal lahir"
        };
        new AlertDialog.Builder(act)
                .setTitle("Email & OTP")
                .setItems(items, this)
                .show();
    }

    @Override
    public void onClick(DialogInterface dialog, int which) {
        try {
            String id = MailActivity.accountId(act);
            if (id == null) return;
            ui.evaluateJavascript("mxMenu(" + which + ",'" + id + "')", null);
        } catch (Exception ignored) {
        }
    }

    /** Tiap detik: tombol hanya tampil di sesi, dan mxTick() jalan untuk isi otomatis. */
    @Override
    public void run() {
        try {
            Object session = MailActivity.fget(MainActivity.class, act, "session");
            button.setVisibility(session == null ? View.GONE : View.VISIBLE);
            if (session != null) {
                button.bringToFront();
                if (act.hasWindowFocus()) {
                    String id = MailActivity.accountId(act);
                    if (id != null) {
                        ui.evaluateJavascript("window.mxTick&&mxTick('" + id + "')", null);
                    }
                }
            }
        } catch (Exception ignored) {
        }
        button.postDelayed(this, 1000);
    }
}
