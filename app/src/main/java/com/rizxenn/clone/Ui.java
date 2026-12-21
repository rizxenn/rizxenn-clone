package com.rizxenn.clone;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.view.inputmethod.EditorInfo;

import java.util.Locale;

// Helper tampilan: palet warna, bentuk, teks, tombol ikon.
// Semua ukuran (dp) memakai satuan dp; hasilnya sudah dikonversi ke piksel.
final class Ui {
    private Ui() {}

    static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    // Palet: biru tua dengan aksen kuning-oranye.
    static final int BG = 0xFF0B1431;
    static final int PANEL = 0xFF172750;
    static final int CARD = 0xFF111E42;
    static final int CARD_HI = 0xFF1F3166;
    static final int STROKE = 0xFF2C3F75;
    static final int TEXT = 0xFFF4F6FF;
    static final int MUTED = 0xFF9FADD6;
    static final int HINT = 0xFF6F7EAD;
    static final int AMBER = 0xFFFFC93C;
    static final int ORANGE = 0xFFFF9A1F;
    static final int CORAL = 0xFFFF6A3D;
    static final int DANGER = 0xFFFF6B6B;
    static final int ON_AMBER = 0xFF1B1405;

    private static float density = 3f;

    static void init(Context c) {
        density = c.getResources().getDisplayMetrics().density;
    }

    static int dp(float v) {
        return Math.round(v * density);
    }

    // ---------- bentuk ----------

    static GradientDrawable shape(int fill, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    static GradientDrawable outline(int fill, float radiusDp, int strokeColor, float strokeDp) {
        GradientDrawable d = shape(fill, radiusDp);
        d.setStroke(dp(strokeDp), strokeColor);
        return d;
    }

    static GradientDrawable gradient(int from, int to, float radiusDp) {
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{from, to});
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    static Drawable ripple(Drawable content, float radiusDp) {
        return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), content,
                shape(Color.WHITE, radiusDp));
    }

    // ---------- teks ----------

    static TextView text(Context c, CharSequence s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        t.setIncludeFontPadding(false);
        return t;
    }

    static TextView oneLine(TextView t) {
        t.setSingleLine(true);
        t.setEllipsize(android.text.TextUtils.TruncateAt.END);
        return t;
    }

    static EditText input(Context c, String hint) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setHintTextColor(HINT);
        e.setTextColor(TEXT);
        e.setTextSize(16);
        e.setSingleLine(true);
        e.setImeOptions(EditorInfo.IME_ACTION_DONE);
        e.setBackground(outline(CARD, 16, STROKE, 1));
        e.setPadding(dp(16), dp(14), dp(16), dp(14));
        return e;
    }

    // Tombol pil. primary = gradasi kuning-oranye, selain itu abu-biru.
    static TextView button(Context c, String label, boolean primary) {
        TextView t = text(c, label, 15, primary ? ON_AMBER : TEXT, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(18), 0, dp(18), 0);
        t.setBackground(ripple(primary ? gradient(AMBER, ORANGE, 24) : shape(CARD_HI, 24), 24));
        t.setClickable(true);
        t.setFocusable(true);
        return t;
    }

    // Tile putih dengan huruf berwarna, seperti ikon layanan di contoh desain.
    static FrameLayout tile(Context c, String name, int color, float sizeDp, float radiusDp) {
        FrameLayout f = new FrameLayout(c);
        f.setBackground(shape(0xFFF4F6FF, radiusDp));
        String letter = (name == null || name.isEmpty())
                ? "?" : name.substring(0, 1).toUpperCase(Locale.ROOT);
        TextView t = text(c, letter, sizeDp * 0.42f, color, true);
        f.addView(t, new FrameLayout.LayoutParams(WRAP, WRAP, Gravity.CENTER));
        return f;
    }

    // Tombol berisi ikon. bgColor = 0 berarti tanpa latar.
    static FrameLayout iconButton(Context c, int icon, int tint, float iconDp,
                                  int bgColor, float radiusDp, String desc) {
        FrameLayout f = new FrameLayout(c);
        Drawable bg = bgColor == 0 ? new ColorDrawable(0) : shape(bgColor, radiusDp);
        f.setBackground(ripple(bg, radiusDp));
        f.setClickable(true);
        f.setFocusable(true);
        f.setContentDescription(desc);
        f.addView(new Icon(c, icon, tint),
                new FrameLayout.LayoutParams(dp(iconDp), dp(iconDp), Gravity.CENTER));
        return f;
    }

    static Icon iconOf(View iconButton) {
        return (Icon) ((FrameLayout) iconButton).getChildAt(0);
    }

    // ---------- layout params (w,h dalam piksel; margin dalam dp) ----------

    static LinearLayout.LayoutParams lp(int w, int h) {
        return new LinearLayout.LayoutParams(w, h);
    }

    static LinearLayout.LayoutParams lp(int w, int h, float weight) {
        return new LinearLayout.LayoutParams(w, h, weight);
    }

    static LinearLayout.LayoutParams lp(int w, int h, float weight,
                                        float l, float t, float r, float b) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h, weight);
        p.setMargins(dp(l), dp(t), dp(r), dp(b));
        return p;
    }

    static LinearLayout.LayoutParams sq(float sizeDp) {
        return new LinearLayout.LayoutParams(dp(sizeDp), dp(sizeDp));
    }

    static void toast(Context c, String msg) {
        Toast.makeText(c, msg, Toast.LENGTH_SHORT).show();
    }

    // ---------- ikon (digambar dengan Canvas, kisi 24x24) ----------

    static final class Icon extends View {
        static final int BACK = 0, RELOAD = 1, MORE = 2, STAR = 3, STAR_FILL = 4, PLUS = 5,
                CLOSE = 6, SEARCH = 7, DOWN = 8, UP = 9, SEND = 10, EDIT = 11, TRASH = 12,
                LOGOUT = 13, EXTERNAL = 14, COPY = 15;

        private int type;
        private int tint;
        private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();

        Icon(Context c, int type, int tint) {
            super(c);
            this.type = type;
            this.tint = tint;
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(2f);
            stroke.setStrokeCap(Paint.Cap.ROUND);
            stroke.setStrokeJoin(Paint.Join.ROUND);
            fill.setStyle(Paint.Style.FILL);
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        }

        void set(int type, int tint) {
            this.type = type;
            this.tint = tint;
            invalidate();
        }

        @Override
        protected void onDraw(Canvas c) {
            float s = Math.min(getWidth(), getHeight()) / 24f;
            c.save();
            c.translate((getWidth() - 24f * s) / 2f, (getHeight() - 24f * s) / 2f);
            c.scale(s, s);
            stroke.setColor(tint);
            fill.setColor(tint);
            path.reset();
            switch (type) {
                case BACK:
                    path.moveTo(19, 12); path.lineTo(5, 12);
                    path.moveTo(11, 6); path.lineTo(5, 12); path.lineTo(11, 18);
                    c.drawPath(path, stroke);
                    break;
                case RELOAD: {
                    float cx = 12f, cy = 12f, r = 7f;
                    path.addArc(cx - r, cy - r, cx + r, cy + r, -45f, 270f);
                    c.drawPath(path, stroke);
                    double a = Math.toRadians(225.0);
                    float ex = cx + r * (float) Math.cos(a), ey = cy + r * (float) Math.sin(a);
                    float tx = -(float) Math.sin(a), ty = (float) Math.cos(a);
                    float nx = (float) Math.cos(a), ny = (float) Math.sin(a);
                    path.reset();
                    path.moveTo(ex + tx * 3.4f, ey + ty * 3.4f);
                    path.lineTo(ex - nx * 3.2f, ey - ny * 3.2f);
                    path.lineTo(ex + nx * 3.2f, ey + ny * 3.2f);
                    path.close();
                    c.drawPath(path, fill);
                    break;
                }
                case MORE:
                    c.drawCircle(5f, 12f, 1.9f, fill);
                    c.drawCircle(12f, 12f, 1.9f, fill);
                    c.drawCircle(19f, 12f, 1.9f, fill);
                    break;
                case STAR:
                case STAR_FILL: {
                    float cx = 12f, cy = 12.8f, outer = 9.6f, inner = 4.2f;
                    for (int i = 0; i < 10; i++) {
                        double ang = Math.toRadians(-90.0 + i * 36.0);
                        float rr = (i % 2 == 0) ? outer : inner;
                        float px = cx + rr * (float) Math.cos(ang);
                        float py = cy + rr * (float) Math.sin(ang);
                        if (i == 0) path.moveTo(px, py); else path.lineTo(px, py);
                    }
                    path.close();
                    if (type == STAR_FILL) c.drawPath(path, fill);
                    c.drawPath(path, stroke);
                    break;
                }
                case PLUS:
                    path.moveTo(12, 5); path.lineTo(12, 19);
                    path.moveTo(5, 12); path.lineTo(19, 12);
                    c.drawPath(path, stroke);
                    break;
                case CLOSE:
                    path.moveTo(6, 6); path.lineTo(18, 18);
                    path.moveTo(18, 6); path.lineTo(6, 18);
                    c.drawPath(path, stroke);
                    break;
                case SEARCH:
                    c.drawCircle(10.5f, 10.5f, 6f, stroke);
                    c.drawLine(15f, 15f, 20f, 20f, stroke);
                    break;
                case DOWN:
                    path.moveTo(6, 9); path.lineTo(12, 15); path.lineTo(18, 9);
                    c.drawPath(path, stroke);
                    break;
                case UP:
                    path.moveTo(6, 15); path.lineTo(12, 9); path.lineTo(18, 15);
                    c.drawPath(path, stroke);
                    break;
                case SEND:
                    path.moveTo(21, 3); path.lineTo(3, 10.5f); path.lineTo(10.5f, 13.5f);
                    path.lineTo(13.5f, 21); path.close();
                    path.moveTo(21, 3); path.lineTo(10.5f, 13.5f);
                    c.drawPath(path, stroke);
                    break;
                case EDIT:
                    path.moveTo(4, 20); path.lineTo(5, 15.5f); path.lineTo(16, 4.5f);
                    path.lineTo(19.5f, 8); path.lineTo(8.5f, 19); path.close();
                    path.moveTo(13.5f, 7); path.lineTo(17, 10.5f);
                    c.drawPath(path, stroke);
                    break;
                case TRASH:
                    path.moveTo(4, 7); path.lineTo(20, 7);
                    path.moveTo(9, 7); path.lineTo(9, 4); path.lineTo(15, 4); path.lineTo(15, 7);
                    path.moveTo(6, 7); path.lineTo(7, 20); path.lineTo(17, 20); path.lineTo(18, 7);
                    path.moveTo(10, 11); path.lineTo(10, 16);
                    path.moveTo(14, 11); path.lineTo(14, 16);
                    c.drawPath(path, stroke);
                    break;
                case LOGOUT:
                    path.moveTo(10, 4); path.lineTo(5, 4); path.lineTo(5, 20); path.lineTo(10, 20);
                    path.moveTo(9, 12); path.lineTo(20, 12);
                    path.moveTo(16, 8); path.lineTo(20, 12); path.lineTo(16, 16);
                    c.drawPath(path, stroke);
                    break;
                case EXTERNAL:
                    path.moveTo(18, 13); path.lineTo(18, 19); path.lineTo(5, 19);
                    path.lineTo(5, 6); path.lineTo(11, 6);
                    path.moveTo(10, 14); path.lineTo(20, 4);
                    path.moveTo(14, 4); path.lineTo(20, 4); path.lineTo(20, 10);
                    c.drawPath(path, stroke);
                    break;
                case COPY:
                    c.drawRoundRect(9f, 9f, 20f, 20f, 2.5f, 2.5f, stroke);
                    path.moveTo(15, 5); path.lineTo(6, 5); path.lineTo(5, 6);
                    path.lineTo(5, 15); path.lineTo(9, 15);
                    c.drawPath(path, stroke);
                    break;
                default:
                    break;
            }
            c.restore();
        }
    }

    // ---------- garis progres loading ----------

    static final class Progress extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float fraction = 0f;

        Progress(Context c) {
            super(c);
            setVisibility(INVISIBLE);
        }

        // pct 0..100; 100 menyembunyikan garis (tinggi tetap supaya layout tidak loncat).
        void set(int pct) {
            fraction = Math.max(0, Math.min(100, pct)) / 100f;
            setVisibility(pct >= 100 ? INVISIBLE : VISIBLE);
            invalidate();
        }

        @Override
        protected void onSizeChanged(int w, int h, int ow, int oh) {
            paint.setShader(new LinearGradient(0, 0, Math.max(1, w), 0, AMBER, CORAL,
                    Shader.TileMode.CLAMP));
        }

        @Override
        protected void onDraw(Canvas c) {
            c.drawRect(0, 0, getWidth() * fraction, getHeight(), paint);
        }
    }
}
