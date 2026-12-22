package com.rizxenn.clone;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import org.json.JSONArray;
import org.json.JSONObject;

/** Akses folder lewat Storage Access Framework: hanya folder yang dipilih pengguna. */
final class FolderAccess {
    static final int REQUEST = 7301;
    private static final int FLAGS = Intent.FLAG_GRANT_READ_URI_PERMISSION
            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    static void pick(Activity a) {
        a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                .addFlags(FLAGS | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), REQUEST);
    }

    static void onResult(Activity a, int result, Intent data) {
        if (result != Activity.RESULT_OK || data == null || data.getData() == null) return;
        Uri tree = data.getData();
        a.getContentResolver().takePersistableUriPermission(tree, data.getFlags() & FLAGS);
        a.getPreferences(Activity.MODE_PRIVATE).edit().putString("tree", tree.toString()).apply();
    }

    /** cmd: dirlist, dirnew (nama), dirren (id, nama), dirdel (id). */
    static String handle(Activity a, String cmd, String json) {
        try {
            String saved = a.getPreferences(Activity.MODE_PRIVATE).getString("tree", null);
            if (cmd.equals("dirpick")) { pick(a); return ""; }
            if (saved == null) return "ERR:Belum memilih folder";
            Uri tree = Uri.parse(saved);
            ContentResolver r = a.getContentResolver();
            String rootId = DocumentsContract.getTreeDocumentId(tree);
            JSONArray args = new JSONArray(json);
            if (cmd.equals("dirlist")) {
                JSONArray out = new JSONArray();
                Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, rootId);
                try (Cursor c = r.query(children, new String[]{Document.COLUMN_DOCUMENT_ID,
                        Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE}, null, null, null)) {
                    while (c != null && c.moveToNext()) {
                        out.put(new JSONObject().put("id", c.getString(0)).put("name", c.getString(1))
                                .put("dir", Document.MIME_TYPE_DIR.equals(c.getString(2))));
                    }
                }
                return out.toString();
            }
            if (cmd.equals("dirnew")) {
                Uri root = DocumentsContract.buildDocumentUriUsingTree(tree, rootId);
                if (DocumentsContract.createDocument(r, root, Document.MIME_TYPE_DIR, args.getString(0)) == null)
                    return "ERR:Folder gagal dibuat";
                return "";
            }
            Uri item = DocumentsContract.buildDocumentUriUsingTree(tree, args.getString(0));
            if (cmd.equals("dirren")) {
                DocumentsContract.renameDocument(r, item, args.getString(1));
                return "";
            }
            if (cmd.equals("dirdel")) {
                return DocumentsContract.deleteDocument(r, item) ? "" : "ERR:Gagal menghapus";
            }
            return "ERR:Perintah tidak dikenal";
        } catch (Exception e) {
            return "ERR:" + e.getMessage();
        }
    }
}
