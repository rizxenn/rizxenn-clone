package com.rizxenn.clone;

import android.app.Activity;
import android.os.Bundle;
import android.widget.FrameLayout;

// RIZXENN Clone: satu aplikasi untuk banyak akun.
// Beranda menampilkan layanan dan akunnya; menekan BUKA membuka layar sesi
// dengan WebView yang sesinya terpisah untuk tiap akun.
public class MainActivity extends Activity {
    private Store store;
    private HomeView home;
    private SessionView session;
    private RoomView room;
    private FrameLayout host;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.init(this);
        getWindow().setStatusBarColor(Ui.BG);
        getWindow().setNavigationBarColor(Ui.BG);

        store = new Store(this);
        host = new FrameLayout(this);
        host.setBackgroundColor(Ui.BG);
        home = new HomeView(this, store, this::openSession);
        host.addView(home.view());
        android.widget.TextView roomBtn = Ui.button(this, "Ruang Bersama - Panggil Semua AI", true);
        roomBtn.setOnClickListener(v -> openRoom());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        lp.gravity = android.view.Gravity.BOTTOM | android.view.Gravity.CENTER_HORIZONTAL;
        lp.bottomMargin = Ui.dp(24);
        host.addView(roomBtn, lp);
        setContentView(host);
    }

    private void openSession(Store.Service service, Store.Account account) {
        if (session != null) session.destroy();
        session = new SessionView(this, store, service, account, this::closeSession);
        host.removeAllViews();
        host.addView(session.view());
    }

    private void openRoom() {
        if (room != null) room.destroy();
        room = new RoomView(this, store, this::closeRoom);
        host.removeAllViews();
        host.addView(room.view());
    }

    private void closeRoom() {
        if (room != null) room.destroy();
        room = null;
        host.removeAllViews();
        host.addView(home.view());
        home.refresh();
    }

    private void closeSession() {
        if (session != null) session.destroy();
        session = null;
        host.removeAllViews();
        host.addView(home.view());
        home.refresh();
    }

    @Override
    public void onBackPressed() {
        if (session != null) {
            if (!session.handleBack()) closeSession();
        } else if (!home.handleBack()) {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (session != null) session.onPause();
        Profiles.flush(); // simpan cookie supaya login tidak hilang
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (session != null) session.onResume();
    }

    @Override
    protected void onDestroy() {
        if (session != null) session.destroy();
        session = null;
        super.onDestroy();
    }
}
