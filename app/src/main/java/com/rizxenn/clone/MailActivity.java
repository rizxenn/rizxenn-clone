package com.rizxenn.clone;

import android.app.Activity;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.lang.reflect.Field;
import java.util.Map;

/** ProActivity + tombol ✉ Email & OTP yang melayang di atas halaman sesi. */
public class MailActivity extends ProActivity {

    public static Object fget(Class<?> type, Object target, String name) throws Exception {
        Field f = type.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(target);
    }

    /** Akun yang sesinya sedang dibuka, atau null bila tidak ada sesi. */
    public static String accountId(Activity act) throws Exception {
        Object session = fget(MainActivity.class, act, "session");
        if (session == null) return null;
        Object current = fget(SessionView.class, session, "current");
        if (current == null) return null;
        return ((Store.Account) current).id;
    }

    /** WebView halaman sesi akun yang sedang dibuka, atau null. */
    public static WebView page(Activity act) throws Exception {
        String id = accountId(act);
        if (id == null) return null;
        Object session = fget(MainActivity.class, act, "session");
        Map<?, ?> slots = (Map<?, ?>) fget(SessionView.class, session, "slots");
        Object slot = slots.get(id);
        if (slot == null) return null;
        return (WebView) fget(slot.getClass(), slot, "web");
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            WebView web = (WebView) fget(ProActivity.class, this, "web");
            web.setWebChromeClient(new MailChrome(this));

            TextView button = new TextView(this);
            button.setText("✉");
            button.setTextSize(22);
            button.setTextColor(0xff1a1205);
            button.setGravity(Gravity.CENTER);
            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(0xfff5a524);
            button.setBackground(bg);
            int size = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 48,
                    getResources().getDisplayMetrics());
            addContentView(button, new FrameLayout.LayoutParams(size, size,
                    Gravity.END | Gravity.CENTER_VERTICAL));

            MailAssist assist = new MailAssist(this, button, web);
            button.setOnClickListener(assist);
            button.setVisibility(View.GONE);
            button.post(assist);
        } catch (Exception e) {
            Toast.makeText(this, String.valueOf(e), Toast.LENGTH_LONG).show();
        }
    }
}
