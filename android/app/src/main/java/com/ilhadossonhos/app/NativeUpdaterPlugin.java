package com.ilhadossonhos.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "NativeUpdater")
public class NativeUpdaterPlugin extends Plugin {

    private static final String EXPECTED_PACKAGE = "com.ilhadossonhos.app";
    private static final String[] ALLOWED_PREFIXES = new String[] {
        "https://github.com/richardfxs/ilha-dos-sonhos-releases/releases/",
        "https://objects.githubusercontent.com/",
        "https://release-assets.githubusercontent.com/",
        "https://ilhadossonhos.online/downloads/"
    };

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean downloading = new AtomicBoolean(false);
    private final AtomicBoolean cancelled = new AtomicBoolean(false);

    private static boolean isTrustedUrl(String url) {
        if (url == null || !url.startsWith("https://")) return false;
        for (String prefix : ALLOWED_PREFIXES) {
            if (url.startsWith(prefix)) return true;
        }
        return false;
    }

    private File getUpdatesDir() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private File getApkFile() {
        return new File(getUpdatesDir(), "ilha-dos-sonhos.apk");
    }

    public static void cleanupTempApks(Context context) {
        try {
            File dir = new File(context.getCacheDir(), "updates");
            if (dir.exists() && dir.isDirectory()) {
                File[] files = dir.listFiles();
                if (files != null) {
                    for (File f : files) {
                        f.delete();
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void emitProgress(String phase, long loadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("phase", phase);
        data.put("loadedBytes", loadedBytes);
        data.put("totalBytes", totalBytes);
        if (totalBytes > 0) {
            int pct = (int) Math.min(100L, Math.round((loadedBytes * 100.0) / totalBytes));
            data.put("percent", pct);
        } else {
            data.put("percent", JSObject.NULL);
        }
        notifyListeners("downloadProgress", data);
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled.set(true);
        JSObject res = new JSObject();
        res.put("cancelled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void downloadAndVerifyApk(PluginCall call) {
        final String urlStr = call.getString("url");
        if (!isTrustedUrl(urlStr)) {
            call.reject("Endereço de download não autorizado.");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("Já existe um download em andamento.");
            return;
        }
        cancelled.set(false);

        executor.execute(() -> {
            HttpURLConnection conn = null;
            File partFile = new File(getUpdatesDir(), "ilha-dos-sonhos.apk.part");
            File finalFile = getApkFile();
            try {
                if (partFile.exists()) partFile.delete();
                if (finalFile.exists()) finalFile.delete();

                emitProgress("preparing", 0, 0);

                String currentUrl = urlStr;
                int redirects = 0;
                while (redirects < 6) {
                    if (cancelled.get()) {
                        throw new InterruptedException("CANCELLED");
                    }
                    if (!currentUrl.startsWith("https://")) {
                        throw new SecurityException("Redirecionamento inseguro bloqueado.");
                    }
                    URL u = new URL(currentUrl);
                    conn = (HttpURLConnection) u.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(25000);
                    conn.setRequestProperty("User-Agent", "IlhaDosSonhos-Android-Updater");
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307
                        || code == 308) {
                        String next = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (next == null || !next.startsWith("https://")) {
                            throw new SecurityException("Redirecionamento inválido.");
                        }
                        currentUrl = next;
                        redirects++;
                        continue;
                    }
                    if (code != HttpURLConnection.HTTP_OK) {
                        throw new RuntimeException("Servidor retornou HTTP " + code);
                    }
                    break;
                }

                if (conn == null) {
                    throw new RuntimeException("Falha ao conectar ao servidor oficial.");
                }

                long totalBytes = conn.getContentLengthLong();
                long loadedBytes = 0;
                long lastEmit = 0;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(partFile)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        if (cancelled.get()) {
                            throw new InterruptedException("CANCELLED");
                        }
                        out.write(buffer, 0, read);
                        loadedBytes += read;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 120) {
                            emitProgress("downloading", loadedBytes, totalBytes > 0 ? totalBytes : 0);
                            lastEmit = now;
                        }
                    }
                    out.flush();
                }

                if (loadedBytes < 512 * 1024) {
                    throw new RuntimeException("Arquivo baixado incompleto ou corrompido.");
                }
                if (totalBytes > 0 && loadedBytes != totalBytes) {
                    throw new RuntimeException("Tamanho do arquivo diverge do esperado.");
                }
                if (!partFile.renameTo(finalFile)) {
                    throw new RuntimeException("Falha ao finalizar o arquivo de atualização.");
                }

                // Verify APK integrity, package identity, and prevent accidental downgrade
                PackageManager pm = getContext().getPackageManager();
                PackageInfo archiveInfo = pm.getPackageArchiveInfo(finalFile.getAbsolutePath(), 0);
                if (archiveInfo == null || archiveInfo.packageName == null) {
                    finalFile.delete();
                    throw new RuntimeException("Arquivo APK inválido ou corrompido.");
                }
                if (!EXPECTED_PACKAGE.equals(archiveInfo.packageName)) {
                    finalFile.delete();
                    throw new SecurityException("Identidade do pacote não corresponde ao Ilha dos Sonhos.");
                }

                PackageInfo installedInfo = pm.getPackageInfo(EXPECTED_PACKAGE, 0);
                long currentCode = PackageInfoCompat.getLongVersionCode(installedInfo);
                long newCode = PackageInfoCompat.getLongVersionCode(archiveInfo);
                if (newCode <= currentCode) {
                    finalFile.delete();
                    throw new SecurityException("Atualização bloqueada: a versão baixada não é mais recente que a instalada.");
                }

                emitProgress("completed", loadedBytes, totalBytes > 0 ? totalBytes : loadedBytes);

                boolean needsPerm = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !pm.canRequestPackageInstalls();

                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("needsInstallPermission", needsPerm);
                res.put("apkVersionName", archiveInfo.versionName != null ? archiveInfo.versionName : "");
                res.put("apkVersionCode", newCode);
                res.put("sizeBytes", loadedBytes);
                call.resolve(res);
            } catch (InterruptedException ie) {
                if (partFile.exists()) partFile.delete();
                if (finalFile.exists()) finalFile.delete();
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("cancelled", true);
                call.resolve(res);
            } catch (Exception ex) {
                if (partFile.exists()) partFile.delete();
                if (finalFile.exists()) finalFile.delete();
                call.reject(ex.getMessage() != null ? ex.getMessage() : "Falha ao baixar atualização.");
            } finally {
                if (conn != null) conn.disconnect();
                downloading.set(false);
            }
        });
    }

    @PluginMethod
    public void installDownloadedApk(PluginCall call) {
        try {
            File apkFile = getApkFile();
            if (!apkFile.exists() || apkFile.length() < 512 * 1024) {
                call.reject("Arquivo de atualização não encontrado. Baixe novamente.");
                return;
            }

            Context ctx = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !ctx.getPackageManager().canRequestPackageInstalls()) {
                JSObject res = new JSObject();
                res.put("launched", false);
                res.put("needsInstallPermission", true);
                call.resolve(res);
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                ctx,
                EXPECTED_PACKAGE + ".fileprovider",
                apkFile
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);

            JSObject res = new JSObject();
            res.put("launched", true);
            res.put("needsInstallPermission", false);
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("Não foi possível abrir o instalador do Android: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + EXPECTED_PACKAGE)
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            JSObject res = new JSObject();
            res.put("opened", true);
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("Não foi possível abrir as configurações de permissão.");
        }
    }
}
