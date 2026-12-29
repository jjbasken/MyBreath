package io.github.jjbasken.mybreath;

import com.sun.net.httpserver.HttpServer;
import java.io.File;
import java.net.InetSocketAddress;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;

/** Runs the updater's download code against a local server. */
public class ReleaseTest {
    static int bad;
    static void ok(String n, boolean c) { if (!c) bad++; System.out.println((c ? "PASS " : "FAIL ") + n); }
    interface Job { Object run() throws Exception; }
    static boolean fails(Job j) { try { j.run(); return false; } catch (Exception e) { return true; } }

    public static void main(String[] a) throws Exception {
        Map<String, byte[]> files = new HashMap<>();
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        s.createContext("/", x -> { byte[] b = files.get(x.getRequestURI().getPath()); x.sendResponseHeaders(b == null ? 404 : 200, b == null ? -1 : b.length); if (b != null) x.getResponseBody().write(b); x.close(); });
        s.start();
        String home = "http://127.0.0.1:" + s.getAddress().getPort() + "/", info = "/latest/download/version.properties";
        File f = new File(Files.createTempDirectory("rel").toFile(), "update.apk");
        byte[] apk = new byte[100_000]; new Random(1).nextBytes(apk);
        String sha = String.format("%064x", new java.math.BigInteger(1, MessageDigest.getInstance("SHA-256").digest(apk)));
        ok("nothing published yet", Release.latest(home) == null);
        files.put(info, ("code=105\nname=3.5\ntag=v3.5\nsha256=" + sha + "\n").getBytes());
        Release r = Release.latest(home);
        ok("reads release details", r.code == 105 && r.name.equals("3.5"));
        ok("missing file is an error", fails(() -> { r.download(home, f); return 0; }) && !f.exists());
        files.put("/download/v3.5/my-breath.apk", Arrays.copyOf(apk, 99_999));
        ok("damaged download is rejected and removed", fails(() -> { r.download(home, f); return 0; }) && f.getParentFile().list().length == 0);
        files.put("/download/v3.5/my-breath.apk", apk);
        r.download(home, f);
        ok("good download is saved intact", Arrays.equals(apk, Files.readAllBytes(f.toPath())));
        files.remove("/download/v3.5/my-breath.apk");
        ok("finished download is reused", !fails(() -> { r.download(home, f); return 0; }));
        for (String t : new String[]{"code=x\nname=1\ntag=v1\nsha256=" + sha, "code=1\nname=1'+alert(1)+'\ntag=v1\nsha256=" + sha, "code=1\nname=1\ntag=../../evil\nsha256=" + sha, "code=1\nname=1\ntag=v1\nsha256=no", "<html>"}) {
            files.put(info, t.getBytes()); ok("refuses bad details: " + t.split("\nsha")[0].replace('\n', ' '), fails(() -> Release.latest(home)));
        }
        s.stop(0); System.out.println("failures: " + bad); System.exit(bad == 0 ? 0 : 1);
    }
}
