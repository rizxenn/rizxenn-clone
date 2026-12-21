package com.rizxenn.clone;

import android.app.Dialog;
import android.content.Context;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.text.InputFilter;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.List;
import java.util.function.Consumer;

// Dialog bergaya bottom sheet: menu, konfirmasi, dan isian teks.
final class Sheets {
    private Sheets() {}

    static final class Item {
        final String label;
        final int icon;
        final boolean danger;
        final Runnable run;

        Item(String label, int icon, boolean danger, Runnable run) {
            this.label = label;
            this.icon = icon;
            this.danger = danger;
            this.run = run;
        }
    }

    // Membungkus konten dalam lembar bawah dengan sudut atas membulat.
    static Dialog sheet(Context c, View content) {
        Dialog d = new Dialog(c);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);

        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Ui.PANEL);
        float r = Ui.dp(28);
        bg.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        box.setBackground(bg);
        box.setPadding(Ui.dp(20), Ui.dp(10), Ui.dp(20), Ui.dp(22));

        View handle = new View(c);
        handle.setBackground(Ui.shape(Ui.STROKE, 3));
        LinearLayout.LayoutParams hp = Ui.lp(Ui.dp(40), Ui.dp(5), 0, 0, 0, 0, 14);
        hp.gravity = Gravity.CENTER_HORIZONTAL;
        box.addView(handle, hp);
        box.addView(content, Ui.lp(Ui.MATCH, Ui.WRAP));

        d.setContentView(box);
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setLayout(Ui.MATCH, Ui.WRAP);
            w.setGravity(Gravity.BOTTOM);
            w.setWindowAnimations(android.R.style.Animation_InputMethod);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        return d;
    }

    static void menu(Context c, String title, String subtitle, List<Item> items) {
        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(Ui.oneLine(Ui.text(c, title, 19, Ui.TEXT, true)), Ui.lp(Ui.MATCH, Ui.WRAP));
        if (subtitle != null) {
            col.addView(Ui.oneLine(Ui.text(c, subtitle, 13, Ui.MUTED, false)),
                    Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 5, 0, 0));
        }

        final Dialog[] box = new Dialog[1];
        for (final Item it : items) {
            LinearLayout row = new LinearLayout(c);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(Ui.dp(16), 0, Ui.dp(16), 0);
            row.setBackground(Ui.ripple(Ui.shape(it.danger ? 0x26FF6B6B : Ui.CARD, 16), 16));
            row.setClickable(true);
            row.setFocusable(true);
            row.addView(new Ui.Icon(c, it.icon, it.danger ? Ui.DANGER : Ui.AMBER), Ui.sq(22));
            row.addView(Ui.text(c, it.label, 16, it.danger ? Ui.DANGER : Ui.TEXT, false),
                    Ui.lp(0, Ui.WRAP, 1, 14, 0, 0, 0));
            row.setOnClickListener(v -> {
                box[0].dismiss();
                it.run.run();
            });
            col.addView(row, Ui.lp(Ui.MATCH, Ui.dp(54), 0, 0, 8, 0, 0));
        }

        ScrollView sv = new ScrollView(c);
        sv.setVerticalScrollBarEnabled(false);
        sv.addView(col);
        box[0] = sheet(c, sv);
        box[0].show();
    }

    static void confirm(Context c, String title, String message, String yesLabel,
                        boolean danger, Runnable onYes) {
        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(Ui.text(c, title, 19, Ui.TEXT, true), Ui.lp(Ui.MATCH, Ui.WRAP));
        TextView msg = Ui.text(c, message, 15, Ui.MUTED, false);
        msg.setLineSpacing(Ui.dp(3), 1f);
        col.addView(msg, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 8, 0, 0));

        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        TextView no = Ui.button(c, "Batal", false);
        TextView yes = Ui.button(c, yesLabel, true);
        if (danger) {
            yes.setBackground(Ui.ripple(Ui.shape(Ui.DANGER, 24), 24));
            yes.setTextColor(0xFF2A0A0A);
        }
        row.addView(no, Ui.lp(0, Ui.dp(50), 1, 0, 0, 6, 0));
        row.addView(yes, Ui.lp(0, Ui.dp(50), 1, 6, 0, 0, 0));
        col.addView(row, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 20, 0, 0));

        final Dialog d = sheet(c, col);
        no.setOnClickListener(v -> d.dismiss());
        yes.setOnClickListener(v -> {
            d.dismiss();
            onYes.run();
        });
        d.show();
    }

    static void prompt(Context c, String title, String hint, String initial,
                       String okLabel, Consumer<String> onOk) {
        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(Ui.text(c, title, 19, Ui.TEXT, true), Ui.lp(Ui.MATCH, Ui.WRAP));

        final EditText et = Ui.input(c, hint);
        et.setFilters(new InputFilter[]{new InputFilter.LengthFilter(30)});
        et.setText(initial);
        col.addView(et, Ui.lp(Ui.MATCH, Ui.WRAP, 0, 0, 14, 0, 0));

        TextView ok = Ui.button(c, okLabel, true);
        col.addView(ok, Ui.lp(Ui.MATCH, Ui.dp(50), 0, 0, 16, 0, 0));

        final Dialog d = sheet(c, col);
        Runnable submit = () -> {
            String v = et.getText().toString().trim();
            if (v.isEmpty()) {
                Ui.toast(c, "Isi dulu ya");
                return;
            }
            d.dismiss();
            onOk.accept(v);
        };
        ok.setOnClickListener(v -> submit.run());
        et.setOnEditorActionListener((tv, actionId, ev) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                submit.run();
                return true;
            }
            return false;
        });
        Window w = d.getWindow();
        if (w != null) {
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE
                    | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        d.show();
        et.requestFocus();
        et.selectAll();
    }
}
