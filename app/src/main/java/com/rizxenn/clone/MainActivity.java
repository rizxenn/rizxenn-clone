package com.rizxenn.clone;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

// RIZXENN Clone: satu aplikasi untuk banyak akun.
// Beranda menampilkan layanan dan akunnya; menekan BUKA membuka layar sesi
// dengan WebView yang sesinya terpisah untuk tiap akun.
public class MainActivity extends Activity {
    private Store store;
    private HomeView home;
    private SessionView session;
    private RoomView room;
    private RoomBroadcast roomBroadcast;
    private FrameLayout host;
    private TextView roomBtn;
    private ValueCallback<Uri[]> fileCallback;
    static final int REQ_FILE = 7001;

    boolean showFileChooser(ValueCallback<Uri[]> cb, WebChromeClient.FileChooserParams params) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = cb;
        Intent i = params.createIntent();
        i.addCategory(Intent.CATEGORY_OPENABLE);
        try {
            startActivityForResult(Intent.createChooser(i, "Pilih foto atau file"), REQ_FILE);
            return true;
        } catch (Exception e) {
            fileCallback = null;
            return false;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILE || fileCallback == null) return;
        Uri[] result = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                result = new Uri[data.getClipData().getItemCount()];
                for (int k = 0; k < result.length; k++)
                    result[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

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
        roomBtn = Ui.button(this, "Ruang Bersama - Panggil Semua AI", true);
        roomBtn.setOnClickListener(v -> openRoom());
        showHome();
        setContentView(host);
    }

    // Beranda selalu ditampilkan bersama tombol Ruang Bersama. Sebelumnya
    // tombol itu hanya ditambah sekali di onCreate, jadi setelah kembali
    // dari sesi atau dari ruang, tombolnya hilang sampai aplikasi dibuka ulang.
    private void showHome() {
        host.removeAllViews();
        host.addView(home.view());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.bottomMargin = Ui.dp(24);
        host.addView(roomBtn, lp);
        home.refresh();
    }

    private void openSession(Store.Service service, Store.Account account) {
        if (session != null) session.destroy();
        session = new SessionView(this, store, service, account, this::closeSession);
        host.removeAllViews();
        host.addView(session.view());
    }

    private void openRoom() {
        if (roomBroadcast != null) roomBroadcast.destroy();
        roomBroadcast = new RoomBroadcast(this, store, host);
        final RoomView[] ref = new RoomView[1];
        room = new RoomView(this, new RoomView.Host() {
            @Override public void onSend(String prompt, List<String> ids, boolean parallel) {
                roomBroadcast.broadcast(prompt, ids, parallel, ref[0]);
            }
            @Override public void onBack() { closeRoom(); }
        });
        ref[0] = room;
        List<RoomView.Member> members = new ArrayList<>();
        List<String> ids = new ArrayList<>();
        for (Store.Service svc : store.services) {
            if (!Store.CAT_AI.equals(svc.cat)) continue;
            for (Store.Account a : store.accountsOf(svc.id)) {
                members.add(new RoomView.Member(a.id, svc.name, a.name));
                ids.add(a.id);
            }
        }
        room.setMembers(members);
        host.removeAllViews();
        host.addView(room);
        // Muat halaman tiap akun AI sejak ruang dibuka, supaya prompt pertama
        // tidak gagal hanya karena halamannya belum termuat.
        roomBroadcast.preload(ids);
    }

    private void closeRoom() {
        if (roomBroadcast != null) roomBroadcast.destroy();
        roomBroadcast = null;
        room = null;
        showHome();
    }

    private void closeSession() {
        if (session != null) session.destroy();
        session = null;
        showHome();
    }

    @Override
    public void onBackPressed() {
        if (room != null) {
            closeRoom();
        } else if (session != null) {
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
        if (roomBroadcast != null) roomBroadcast.destroy();
        roomBroadcast = null;
        room = null;
        super.onDestroy();
    }
}
