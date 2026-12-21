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
        setContentView(host);
    }

    private void openSession(Store.Service service, Store.Account account) {
        if (session != null) session.destroy();
        session = new SessionView(this, store, service, account, this::closeSession);
        host.removeAllViews();
        host.addView(session.view());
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
