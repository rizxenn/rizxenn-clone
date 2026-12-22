package com.rizxenn.clone;
import android.content.Intent;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
public class RizxennVpnService extends VpnService {
    private ParcelFileDescriptor tun;
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "stop".equals(intent.getAction())) { stopVpn(); return START_NOT_STICKY; }
        Builder b = new Builder();
        b.setSession("RIZXENN VPN");
        b.addAddress("10.8.0.2", 24);
        b.addDnsServer("1.1.1.1");
        b.addRoute("0.0.0.0", 0);
        tun = b.establish();
        return START_STICKY;
    }
    private void stopVpn() {
        try { if (tun != null) tun.close(); } catch (Exception ignored) {}
        tun = null; stopSelf();
    }
    @Override public void onDestroy() { stopVpn(); super.onDestroy(); }
}
