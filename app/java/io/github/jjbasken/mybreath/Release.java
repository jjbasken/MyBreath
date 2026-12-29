package io.github.jjbasken.mybreath;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Properties;

/** Finds and downloads the newest published version. Plain Java, so it can be tested off the phone. */
class Release {
    static final String HOME = "https://github.com/jjbasken/MyBreath/releases/";
    final long code;
    final String name, tag, sha256;

    private Release(Properties p) throws IOException {
        code = Long.parseLong(p.getProperty("code", "").trim());
        name = p.getProperty("name", "").trim();
        tag = p.getProperty("tag", "").trim();
        sha256 = p.getProperty("sha256", "").trim();
        if (!name.matches("[0-9.]{1,20}") || !tag.matches("v[0-9.]{1,20}") || !sha256.matches("[0-9a-f]{64}")) throw new IOException("bad release details");
    }

    /** The latest release, or null when nothing has been published yet. */
    static Release latest(String home) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        if (!fetch(home + "latest/download/version.properties", o, 10_000)) return null;
        Properties p = new Properties();
        p.load(new StringReader(new String(o.toByteArray(), StandardCharsets.UTF_8)));
        try { return new Release(p); } catch (NumberFormatException e) { throw new IOException("bad release details"); }
    }

    /** Saves the APK to f. The file only appears there once its checksum matches. */
    void download(String home, File f) throws Exception {
        if (f.exists() && sha256.equals(hash(f))) return;
        File part = new File(f.getPath() + ".part");
        try {
            try (OutputStream o = new FileOutputStream(part)) {
                if (!fetch(home + "download/" + tag + "/my-breath.apk", o, 50_000_000)) throw new IOException("missing file");
            }
            if (!sha256.equals(hash(part))) throw new IOException("checksum mismatch");
            if (!part.renameTo(f)) throw new IOException("could not save");
        } finally { part.delete(); }
    }

    private static String hash(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream i = new FileInputStream(f)) { byte[] b = new byte[16384]; for (int n; (n = i.read(b)) > 0; ) d.update(b, 0, n); }
        StringBuilder s = new StringBuilder();
        for (byte x : d.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static boolean fetch(String url, OutputStream o, int max) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "MyBreath");
        try {
            int st = c.getResponseCode();
            if (st == 404) return false;
            if (st != 200) throw new IOException("status " + st);
            try (InputStream i = c.getInputStream()) {
                byte[] b = new byte[16384];
                int all = 0;
                for (int n; (n = i.read(b)) > 0; ) { if ((all += n) > max) throw new IOException("too large"); o.write(b, 0, n); }
            }
            return true;
        } finally { c.disconnect(); }
    }
}
