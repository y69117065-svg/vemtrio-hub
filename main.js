// VEMTRIO Hub — Electron ana süreci (masaüstü oyun kütüphanesi).
// Arayüz doğrudan sitedeki /launcher sayfasıdır: site güncellenince uygulama da kendiliğinden güncellenir,
// yeni oyun / haber eklemek için uygulamayı yeniden kurmak gerekmez (veri: sitedeki launcher-data.json).
// VEMTRIO adresleri uygulama penceresinde açılır; başka siteler sistem tarayıcısına gider.
const { app, BrowserWindow, shell, dialog, net, Menu, nativeTheme, session } = require("electron");
const path = require("path"), fs = require("fs");

const SITE = "https://vemtriotr.vercel.app";
// Geliştirme: VHUB_URL=http://localhost:3000/launcher npm start (yerel siteyle dener)
const START = process.env.VHUB_URL || SITE + "/launcher";
const DEV_ORIGIN = process.env.VHUB_URL ? new URL(process.env.VHUB_URL).origin : null;
// Uygulama içinde açılabilen oyun adresleri (diğer her şey sistem tarayıcısında açılır)
const APP_HOSTS = new Set(["vemtriotr.vercel.app", "koyumuz.vercel.app", "gladyator-ludus.vercel.app"]);
const inApp = url => { try { const u = new URL(url); return (u.protocol === "https:" && APP_HOSTS.has(u.hostname)) || (!!DEV_ORIGIN && u.origin === DEV_ORIGIN); } catch (e) { return false; } };

if (!app.requestSingleInstanceLock()) app.quit();

let win;
const ICON = path.join(__dirname, "build", "icon.png");
function makeWindow(url, opts = {}) {
    const w = new BrowserWindow({
        width: 1380, height: 860, minWidth: 900, minHeight: 560, backgroundColor: "#0a0a0a", title: "VEMTRIO Hub", icon: ICON,
        titleBarStyle: "hidden", titleBarOverlay: { color: "#060708", symbolColor: "#b5bac2", height: 52 },
        autoHideMenuBar: true, show: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
        ...opts,
    });
    w.once("ready-to-show", () => w.show());
    w.webContents.setWindowOpenHandler(({ url: u }) => {
        // aynı siteden oyun: yeni uygulama penceresi · dış site: sistem tarayıcısı
        if (inApp(u)) { const c = makeWindow(u, { titleBarStyle: "default", titleBarOverlay: false, width: 1280, height: 800 }); c.setMenuBarVisibility(false); return { action: "deny" }; }
        if (/^https?:/.test(u)) shell.openExternal(u);
        return { action: "deny" };
    });
    w.webContents.on("will-navigate", (e, u) => { if (!inApp(u) && !u.startsWith("file:")) { e.preventDefault(); if (/^https?:/.test(u)) shell.openExternal(u); } });
    // İnternet yoksa: sade çevrimdışı ekranı (Tekrar dene ile geri döner)
    w.webContents.on("did-fail-load", (e, code, desc, failedUrl, isMain) => {
        if (!isMain || code === -3) return;   // -3: kullanıcı iptal etti / yönlendirme
        w.loadFile(path.join(__dirname, "offline.html"), { query: { u: failedUrl || START } });
    });
    w.loadURL(url);
    return w;
}

app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    nativeTheme.themeSource = "dark";
    // Site uygulamanın içinde olduğunu anlasın (pencere düğmelerine yer açar, "indir" butonlarını gizler)
    const ua = session.defaultSession.getUserAgent().replace(/Electron\/\S+\s?/, "") + " VEMTRIOHub/" + app.getVersion();
    session.defaultSession.setUserAgent(ua);
    win = makeWindow(START);
    win.on("closed", () => { win = null; });
    // Otomatik duman testi: VHUB_SMOKE=1 → sayfa yüklenince durumu yazdır, ekran görüntüsü al ve çık
    if (process.env.VHUB_SMOKE) win.webContents.once("did-finish-load", () => setTimeout(async () => {
        try {
            console.log("SMOKE", JSON.stringify(await win.webContents.executeJavaScript(`({inApp:document.documentElement.classList.contains("in-app"),games:document.querySelectorAll(".si").length,inst:[...document.querySelectorAll("[data-inst]")].map(b=>b.hidden),ua:navigator.userAgent.slice(-30),pad:getComputedStyle(document.querySelector(".top")).paddingRight})`)));
            const img = await win.webContents.capturePage(); fs.writeFileSync(process.env.VHUB_SMOKE, img.toPNG());
        } catch (er) { console.log("SMOKE-ERR", er.message); }
        app.quit();
    }, 4000));
    setTimeout(checkForUpdate, 6000);
});
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on("window-all-closed", () => app.quit());

// ---- güncelleme kontrolü: GitHub'daki son sürüm daha yeniyse sorar ("Sonra" denen sürüm bir daha sorulmaz) ----
// Not: oyunlar ve içerik siteden geldiği için her zaman güncel; bu sadece uygulama kabuğunun kendisi için.
const RELEASES = "https://api.github.com/repos/y69117065-svg/vemtrio-hub/releases/latest";
const newer = (a, b) => { const x = String(a).replace(/^v/, "").split(".").map(Number), y = String(b).replace(/^v/, "").split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function checkForUpdate() {
    try {
        const r = await net.fetch(RELEASES, { headers: { "User-Agent": "VEMTRIO-Hub/" + app.getVersion(), Accept: "application/vnd.github+json" } });
        if (!r.ok) return;
        const rel = await r.json(), latest = String(rel.tag_name || "").replace(/^v/, "");
        if (!latest || !newer(latest, app.getVersion()) || !win) return;
        const file = path.join(app.getPath("userData"), "update.json");
        let skip = ""; try { skip = JSON.parse(fs.readFileSync(file, "utf8")).skip || ""; } catch (e) { }
        if (skip === latest) return;
        const { response } = await dialog.showMessageBox(win, {
            type: "info", title: "VEMTRIO Hub güncellemesi", message: `Yeni sürüm hazır: v${latest}`,
            detail: `Kullandığın sürüm: v${app.getVersion()}\n\nOyunlar ve haberler zaten her açılışta günceldir; bu güncelleme uygulamanın kendisi içindir.`,
            buttons: ["İndir", "Sonra"], defaultId: 0, cancelId: 1, noLink: true,
        });
        if (response === 0) shell.openExternal(SITE + "/hub");
        else fs.writeFileSync(file, JSON.stringify({ skip: latest }));
    } catch (e) { /* çevrimdışı: sessizce geç */ }
}
