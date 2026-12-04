"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { COUNTRIES, PROTOCOL_FAMILIES, PROVIDERS, PROTOCOLS, TOTAL_COUNTRIES, TOTAL_PROVIDERS, TOTAL_SERVERS, countryByCode, protocolByKey, providerById } from "@/lib/catalog";
import { FAQ, I18N, LANGS, t, type Lang } from "@/lib/i18n";
import { APP_VERSION_LABEL } from "@/lib/version";
import { daysLeft, detectConfigLink, generateAccount, uid, type ChannelMessage, type ChannelSource, type HistoryEntry, type SavedAccount, type SendEntry, type Space } from "@/lib/accounts";

// ---------- persistance locale (navigateur) ----------
// Sans base de données, tout est ici. Avec Vercel Postgres, le
// serveur garde aussi une copie (envoi, Canal, rappels).
function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage plein */ }
}
const K = {
  accounts: "darkkad_accounts", spaces: "darkkad_spaces", history: "darkkad_history",
  canal: "darkkad_canal", sources: "darkkad_sources", sends: "darkkad_sends",
  favServers: "darkkad_fav_servers", lang: "darkkad_lang", theme: "darkkad_theme",
  pin: "darkkad_pin", siteToken: "darkkad_site_token", settings: "darkkad_settings",
};
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const fmtDateTime = (ms: number) => new Date(ms).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Tab = "create" | "accounts" | "spaces" | "canal" | "stats" | "history" | "settings" | "faq";

export default function Home() {
  const [lang, setLang] = useState<Lang>("fr");
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<Tab>("create");
  const [accounts, setAccounts] = useState<SavedAccount[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [canal, setCanal] = useState<ChannelMessage[]>([]);
  const [sources, setSources] = useState<ChannelSource[]>([]);
  const [sends, setSends] = useState<SendEntry[]>([]);
  const [favServers, setFavServers] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState("");

  // --- création ---
  const [providerId, setProviderId] = useState("sshs8");
  const [protocolKey, setProtocolKey] = useState("vless");
  const [continent, setContinent] = useState("Europe");
  const [countryCc, setCountryCc] = useState("FR");
  const [serverHost, setServerHost] = useState("");
  const [showFavServers, setShowFavServers] = useState(false);
  const [result, setResult] = useState<SavedAccount | null>(null);
  const [qr, setQr] = useState("");
  const [qrFull, setQrFull] = useState(false);

  // --- mes comptes ---
  const [accSearch, setAccSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [showPass, setShowPass] = useState<Record<string, boolean>>({});
  const [pin, setPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [groupDelete, setGroupDelete] = useState("");
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  // --- espaces ---
  const [spaceView, setSpaceView] = useState("all");
  const [spaceSearch, setSpaceSearch] = useState("");
  const [newSpace, setNewSpace] = useState("");

  // --- canal ---
  const [canalView, setCanalView] = useState("all");
  const [canalSearch, setCanalSearch] = useState("");
  const [canalPage, setCanalPage] = useState(1);
  const [canalSel, setCanalSel] = useState<number[]>([]);
  const [canalNoteOpen, setCanalNoteOpen] = useState(false);
  const [canalMsg, setCanalMsg] = useState("");
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceId, setNewSourceId] = useState("");

  // --- réglages ---
  const [settings, setSettings] = useState({ channelName: "MesconfigsKad", chatId: "-1005771383158" });
  const [siteToken, setSiteToken] = useState("");
  const [newPin, setNewPin] = useState("");
  const [testResult, setTestResult] = useState("");
  const [siteTokenResult, setSiteTokenResult] = useState("");

  // --- barre d'état (date, heure, Internet, IP publique, DNS du serveur) ---
  const [now, setNow] = useState(Date.now());
  const [online, setOnline] = useState<boolean | null>(null);
  const [publicIp, setPublicIp] = useState<string | null>(null);
  const [serverDns, setServerDns] = useState<string[] | null>(null);

  const provider = providerById(providerId)!;
  const protocols = PROTOCOLS.filter((p) => provider.protocols.includes(p.key));
  const protocol = protocolByKey(protocolKey) || protocols[0];
  const countries = COUNTRIES.filter((c) => c.continent === continent);
  const servers = useMemo(() => {
    let list = provider.servers.filter((s) => s.cc === countryCc);
    if (showFavServers) list = list.filter((s) => favServers.includes(s.host));
    return [...list].sort((a, b) => Number(favServers.includes(b.host)) - Number(favServers.includes(a.host)));
  }, [provider, countryCc, showFavServers, favServers]);

  useEffect(() => {
    setLang(load(K.lang, "fr")); setDark(load(K.theme, true));
    setAccounts(load(K.accounts, [])); setSpaces(load(K.spaces, []));
    setHistory(load(K.history, [])); setCanal(load(K.canal, []));
    setSources(load(K.sources, [])); setSends(load(K.sends, []));
    setFavServers(load(K.favServers, []));
    setPin(load(K.pin, "")); setSiteToken(load(K.siteToken, ""));
    setSettings(load(K.settings, { channelName: "MesconfigsKad", chatId: "-1005771383158" }));
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) save(K.accounts, accounts); }, [accounts, loaded]);
  useEffect(() => { if (loaded) save(K.spaces, spaces); }, [spaces, loaded]);
  useEffect(() => { if (loaded) save(K.history, history); }, [history, loaded]);
  useEffect(() => { if (loaded) save(K.canal, canal); }, [canal, loaded]);
  useEffect(() => { if (loaded) save(K.sources, sources); }, [sources, loaded]);
  useEffect(() => { if (loaded) save(K.sends, sends); }, [sends, loaded]);
  useEffect(() => { if (loaded) save(K.favServers, favServers); }, [favServers, loaded]);
  useEffect(() => { if (loaded) save(K.lang, lang); }, [lang, loaded]);
  useEffect(() => { if (loaded) save(K.theme, dark); }, [dark, loaded]);
  useEffect(() => { if (loaded) save(K.settings, settings); }, [settings, loaded]);
  useEffect(() => { if (loaded) save(K.siteToken, siteToken); }, [siteToken, loaded]);

  useEffect(() => {
    if (result?.link) {
      QRCode.toDataURL(result.link, { width: 640, margin: 1 }).then(setQr).catch(() => setQr(""));
    } else setQr("");
  }, [result]);

  // Horloge de la barre d'état : mise à jour chaque seconde.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // État Internet : vrai test (fetch /api/version, délai 5 s) toutes les 10 s,
  // combiné à navigator.onLine. L'IP publique et le DNS du serveur sont lus
  // une fois au chargement via /api/network (l'IP locale et les DNS de
  // l'utilisateur ne sont pas lisibles par un navigateur).
  useEffect(() => {
    let cancelled = false;
    async function checkOnline() {
      if (!navigator.onLine) { if (!cancelled) setOnline(false); return; }
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch("/api/version", { signal: ctrl.signal, cache: "no-store" });
        clearTimeout(timer);
        if (!cancelled) setOnline(res.ok);
      } catch { if (!cancelled) setOnline(false); }
    }
    async function loadNetwork() {
      try {
        const res = await fetch("/api/network", { cache: "no-store" });
        const d = await res.json();
        if (!cancelled && d.ok) {
          setPublicIp(typeof d.ip === "string" && d.ip ? d.ip : null);
          setServerDns(Array.isArray(d.dnsServers) && d.dnsServers.length ? d.dnsServers : null);
        }
      } catch { /* IP / DNS affichés « non disponible » */ }
    }
    checkOnline(); loadNetwork();
    const id = setInterval(checkOnline, 10000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  function say(msg: string) { setToast(msg); setTimeout(() => setToast(""), 3500); }
  async function copy(text: string, msg: string) {
    try { await navigator.clipboard.writeText(text); say(msg); }
    catch { say("Copie impossible : sélectionne le texte à la main."); }
  }
  function download(name: string, content: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }
  function exportAccounts(list: SavedAccount[], base: string) {
    const txt = list.map((a) => `${a.provider} — ${a.protocol}\n${a.country} • ${a.serverHost}:${a.port}\nUtilisateur : ${a.username}\nMot de passe : ${a.password}\nExpire le : ${fmtDate(a.expiresAt)}\nLien : ${a.link || "(pas de lien, saisie manuelle)"}\nNote : ${a.note || "-"}\n`).join("\n---\n");
    download(`${base}.txt`, txt);
    download(`${base}.json`, JSON.stringify(list.map((a) => ({ provider: a.provider, protocol: a.protocol, country: a.country, server: a.serverHost, port: a.port, username: a.username, password: a.password, expires: fmtDate(a.expiresAt), link: a.link, note: a.note, test: a.testStatus })), null, 2));
    say("Export téléchargé (.txt et .json) ✓");
  }

  function createAccount(preset?: { provider: string; protocol: string; country: string; serverHost: string }) {
    const p = preset?.provider || providerId;
    const pr = preset?.protocol || protocolKey;
    const cc = preset?.country || countryCc;
    const host = preset?.serverHost || serverHost || provider.servers.find((s) => s.cc === cc)?.host || provider.servers[0].host;
    const g = generateAccount(p, pr, cc, host);
    const prov = providerById(p)!;
    const acc: SavedAccount = {
      id: uid(), provider: prov.name, protocol: protocolByKey(pr)!.label, country: countryByCode(cc)?.name || cc,
      serverHost: host, port: protocolByKey(pr)!.port, username: g.username, password: g.password,
      config: g.config, link: g.link, days: prov.days, expiresAt: g.expiresAt, createdAt: Date.now(),
      favorite: false, tested: false, testStatus: "", testedAt: 0, note: "", archived: false, spaceIds: [],
    };
    setAccounts((prev) => [acc, ...prev]);
    setResult(acc);
    say("Compte créé ✓");
  }

  function deleteAccount(id: string) {
    const acc = accounts.find((a) => a.id === id);
    if (acc) setHistory((prev) => [{ id: Date.now(), provider: acc.provider, protocol: acc.protocol, country: acc.country, serverHost: acc.serverHost, createdAt: acc.createdAt, deletedAt: Date.now() }, ...prev]);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    if (result?.id === id) setResult(null);
  }
  function deleteAccountsByIds(ids: string[]) {
    const gone = accounts.filter((a) => ids.includes(a.id));
    setHistory((prev) => [...gone.map((acc) => ({ id: Date.now() + Math.random(), provider: acc.provider, protocol: acc.protocol, country: acc.country, serverHost: acc.serverHost, createdAt: acc.createdAt, deletedAt: Date.now() })), ...prev]);
    setAccounts((prev) => prev.filter((a) => !ids.includes(a.id)));
    setSelected([]);
  }
  function patchAccount(id: string, patch: Partial<SavedAccount>) {
    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    setResult((r) => (r && r.id === id ? { ...r, ...patch } : r));
  }

  async function sendViaBot(acc: SavedAccount) {
    const text = `🔐 DARK VPN — Nouveau compte\n\nFournisseur : ${acc.provider}\nProtocole : ${acc.protocol}\nPays : ${acc.country}\nServeur : ${acc.serverHost}:${acc.port}\nUtilisateur : ${acc.username}\nMot de passe : ${acc.password}\nExpire le : ${fmtDate(acc.expiresAt)}\n\nLien : ${acc.link || "(saisie manuelle)"}`;
    try {
      const res = await fetch("/api/telegram/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: settings.chatId, text, accountLabel: `${acc.provider} — ${acc.protocol} (${acc.serverHost})` }) });
      const data = await res.json();
      setSends((prev) => [{ id: Date.now(), accountLabel: `${acc.provider} — ${acc.protocol} (${acc.serverHost})`, destination: settings.chatId, method: "Bot (relais serveur)", ok: Boolean(data.ok), detail: data.ok ? "Envoyé" : (data.error || "Échec"), sentAt: Date.now() }, ...prev]);
      say(data.ok ? `Envoyé automatiquement par le bot dans ${settings.chatId} ✓` : `Échec de l'envoi par bot : ${data.error || ""}`);
    } catch { say("Échec de l'envoi par bot : pas de réponse du serveur."); }
  }
  async function testConnection() {
    setTestResult("Test en cours…");
    try {
      const res = await fetch("/api/telegram/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: settings.chatId }) });
      const d = await res.json();
      setTestResult(d.ok ? `✓ Connexion OK : le serveur joint Telegram, token valide et canal accessible. Bot @${d.bot?.username} — ${d.bot?.name}. Canal accessible : ${d.chat?.title} [${d.chat?.type}, id ${d.chat?.id}]. Aucun message de test n'a été posté.` : `✗ ${d.error || "Échec du test."}`);
    } catch { setTestResult("✗ Échec du test : pas de réponse du serveur."); }
  }
  // Test du jeton du site original (différent du jeton Telegram du bot).
  // Le jeton n'est jamais affiché ni enregistré par le test : il est
  // envoyé au serveur qui le vérifie auprès du site original, puis l'oublie.
  async function testSiteToken() {
    setSiteTokenResult(t(lang, "siteTokenTesting"));
    try {
      const res = await fetch("/api/site-token/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: siteToken }) });
      const d = await res.json();
      const key = d.status === "unverified" ? "siteTokenUnverified" : d.status === "invalid" ? "siteTokenInvalid" : d.status === "empty" ? "siteTokenEmpty" : d.status === "invalid_format" ? "siteTokenInvalidFormat" : "siteTokenUnknown";
      setSiteTokenResult(t(lang, key));
    } catch { setSiteTokenResult(t(lang, "siteTokenUnknown")); }
  }

  async function refreshCanal() {
    setCanalMsg("Lecture du canal…");
    try {
      const res = await fetch(`/api/canal?sources=${encodeURIComponent(JSON.stringify(sources.filter((s) => s.enabled && !s.isDefault).map((s) => ({ id: s.id, name: s.name, chatId: s.chatId }))))}`);
      const d = await res.json();
      if (d.ok) {
        const incoming: ChannelMessage[] = d.messages || [];
        setCanal((prev) => {
          const known = new Set(prev.map((m) => m.updateId));
          const merged = [...incoming.filter((m) => !known.has(m.updateId)), ...prev];
          return merged.sort((a, b) => b.date - a.date);
        });
        setCanalMsg(d.fetched > 0 ? `✓ ${d.fetched} nouveau(x) message(s) du canal récupéré(s) via le relais serveur` : "✓ Aucun nouveau message du canal depuis la dernière lecture.");
      } else setCanalMsg(`✗ ${d.error || "Lecture impossible : vérifie le token dans les variables d'environnement Vercel."}`);
    } catch { setCanalMsg("✗ Lecture impossible : pas de réponse du serveur."); }
  }

  const visibleAccounts = useMemo(() => {
    const q = accSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => [a.provider, a.protocol, a.country, a.serverHost, a.note].join(" ").toLowerCase().includes(q));
  }, [accounts, accSearch]);

  const expiring = accounts.filter((a) => !a.archived && daysLeft(a.expiresAt) <= 3);
  const canalFiltered = useMemo(() => {
    let list = [...canal];
    const now = new Date(); const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (canalView === "accounts") list = list.filter((m) => m.configLink);
    else if (canalView === "infos") list = list.filter((m) => !m.configLink);
    else if (canalView === "unread") list = list.filter((m) => !m.read);
    else if (canalView === "read") list = list.filter((m) => m.read);
    else if (canalView === "today") list = list.filter((m) => m.date >= startDay);
    else if (canalView === "yesterday") list = list.filter((m) => m.date >= startDay - 86400000 && m.date < startDay);
    else if (canalView === "week") list = list.filter((m) => m.date >= startDay - 6 * 86400000);
    else if (canalView === "older") list = list.filter((m) => m.date < startDay - 6 * 86400000);
    else if (canalView.startsWith("prov:")) list = list.filter((m) => m.text.includes(canalView.slice(5)));
    else if (canalView.startsWith("country:")) list = list.filter((m) => m.text.includes(canalView.slice(8)));
    else if (canalView.startsWith("proto:")) list = list.filter((m) => m.configLink.toLowerCase().startsWith(canalView.slice(6).toLowerCase()));
    else if (canalView.startsWith("src:")) list = list.filter((m) => m.sourceId === canalView.slice(4));
    const q = canalSearch.trim().toLowerCase();
    if (q) list = list.filter((m) => m.text.toLowerCase().includes(q) || m.sourceName.toLowerCase().includes(q));
    return list;
  }, [canal, canalView, canalSearch]);
  const canalPages = Math.max(1, Math.ceil(canalFiltered.length / 10));
  const canalPageItems = canalFiltered.slice((canalPage - 1) * 10, canalPage * 10);

  const spaceAccounts = useMemo(() => {
    if (spaceView === "all") return accounts;
    if (spaceView === "fav") return accounts.filter((a) => a.favorite);
    if (spaceView === "totest") return accounts.filter((a) => !a.tested);
    if (spaceView === "tested") return accounts.filter((a) => a.tested);
    if (spaceView === "soon") return accounts.filter((a) => !a.archived && daysLeft(a.expiresAt) <= 3);
    if (spaceView === "expired") return accounts.filter((a) => daysLeft(a.expiresAt) === 0 && a.expiresAt < Date.now());
    if (spaceView === "archived") return accounts.filter((a) => a.archived);
    if (spaceView.startsWith("prov:")) return accounts.filter((a) => a.provider === spaceView.slice(5));
    if (spaceView.startsWith("country:")) return accounts.filter((a) => a.country === spaceView.slice(8));
    if (spaceView.startsWith("proto:")) return accounts.filter((a) => a.protocol.includes(spaceView.slice(6)));
    if (spaceView.startsWith("space:")) return accounts.filter((a) => a.spaceIds.includes(spaceView.slice(6)));
    return accounts;
  }, [accounts, spaceView]);
  const spaceVisible = useMemo(() => {
    const q = spaceSearch.trim().toLowerCase();
    if (!q) return spaceAccounts;
    return spaceAccounts.filter((a) => [a.provider, a.protocol, a.country, a.serverHost, a.note].join(" ").toLowerCase().includes(q));
  }, [spaceAccounts, spaceSearch]);

  const dir = LANGS.find((l) => l.code === lang)?.dir || "ltr";
  const nav: { id: Tab; label: string }[] = [
    { id: "create", label: t(lang, "create") }, { id: "accounts", label: t(lang, "myAccounts") },
    { id: "spaces", label: t(lang, "spaces") }, { id: "canal", label: t(lang, "canal") },
    { id: "stats", label: t(lang, "stats") }, { id: "history", label: t(lang, "history") },
    { id: "settings", label: t(lang, "settings") }, { id: "faq", label: t(lang, "faq") },
  ];
  if (!loaded) return <main className="wrap"><p>Chargement…</p></main>;
  return (
    <div dir={dir} data-theme={dark ? "dark" : "light"} className="app">
      <header className="top">
        <div>
          <h1>🔐 DARK VPN <span className="kad">— DarkKad-vpn</span></h1>
          <p className="tag">{t(lang, "tagline")}</p>
          <p className="counts">9 {t(lang, "provider")}s · {TOTAL_SERVERS} serveurs · {TOTAL_COUNTRIES} pays</p>
        </div>
        <div className="topBtns">
          <button className="themeBtn" onClick={() => setDark(!dark)}>{dark ? `☀️ ${t(lang, "themeLight")}` : `🌙 ${t(lang, "themeDark")}`}</button>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Langue">
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </header>
      <div className="statusBar">
        <span>{new Date(now).toLocaleString(lang === "ar" ? "ar" : lang === "de" ? "de-DE" : lang === "en" ? "en-GB" : "fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
        <span className={online === false ? "dotOff" : "dotOn"}>● {online === null ? t(lang, "statusChecking") : online ? t(lang, "statusOnline") : t(lang, "statusOffline")}</span>
        <span>{t(lang, "publicIp")} : {publicIp ?? t(lang, "notAvailable")}</span>
        <span>{t(lang, "serverDns")} : {serverDns ? serverDns.join(", ") : t(lang, "notAvailable")}</span>
      </div>
      <nav className="nav">{nav.map((n) => <button key={n.id} className={tab === n.id ? "active" : ""} onClick={() => setTab(n.id)}>{n.label}</button>)}</nav>
      {toast && <div className="toast">{toast}</div>}
      <main className="wrap">
        {tab === "create" && (
          <section>
            <h2>{t(lang, "create")}</h2>
            <label>{t(lang, "provider")}</label>
            <div className="grid">{PROVIDERS.map((p) => (
              <button key={p.id} className={providerId === p.id ? "cardBtn active" : "cardBtn"} onClick={() => { setProviderId(p.id); setProtocolKey(p.protocols[0]); setServerHost(""); }}>
                <b>{p.name}</b><span>{p.days} jours · {p.servers.length} serveurs</span>
              </button>))}</div>
            <label>{t(lang, "protocol")}</label>
            <div className="grid">{protocols.map((p) => (
              <button key={p.key} className={protocolKey === p.key ? "cardBtn active" : "cardBtn"} onClick={() => setProtocolKey(p.key)}>{p.label} · {p.port}</button>))}</div>
            <label>{t(lang, "continent")}</label>
            <div className="grid">{["Europe", "Afrique", "Asie", "Amérique du Nord", "Amérique du Sud", "Océanie"].map((c) => (
              <button key={c} className={continent === c ? "cardBtn active" : "cardBtn"} onClick={() => { setContinent(c); const first = COUNTRIES.find((x) => x.continent === c); if (first) setCountryCc(first.cc); }}>{c}</button>))}</div>
            <label>{t(lang, "country")}</label>
            <div className="grid">{countries.map((c) => (
              <button key={c.cc} className={countryCc === c.cc ? "cardBtn active" : "cardBtn"} onClick={() => { setCountryCc(c.cc); setServerHost(""); }}>{c.name} ({c.cc})</button>))}</div>
            <label>{t(lang, "server")}</label>
            <div className="row">
              <button onClick={() => setShowFavServers(!showFavServers)}>{showFavServers ? `★ ${t(lang, "favServers")}` : `☆ ${t(lang, "favServers")}`}</button>
              <button onClick={() => { const list = provider.servers; if (list.length) { const s = list[Math.floor(Math.random() * list.length)]; setCountryCc(s.cc); setContinent(countryByCode(s.cc)?.continent || "Europe"); setServerHost(s.host); } }}>{t(lang, "random")}</button>
            </div>
            <div className="grid">{servers.map((s) => (
              <button key={s.host} className={serverHost === s.host ? "cardBtn active" : "cardBtn"} onClick={() => setServerHost(s.host)}>
                <span onClick={(e) => { e.stopPropagation(); setFavServers((prev) => prev.includes(s.host) ? prev.filter((x) => x !== s.host) : [...prev, s.host]); }} title="Favori">{favServers.includes(s.host) ? "★" : "☆"}</span>
                {" "}{s.host}{s.verified ? " ✓" : ""}
              </button>))}</div>
            {servers.length === 0 && <p>Aucun serveur pour ce pays chez ce fournisseur.</p>}
            <button className="primary" disabled={!serverHost && servers.length > 0} onClick={() => createAccount()}>{t(lang, "createBtn")}</button>
            {result && <ResultCard acc={result} qr={qr} lang={lang} onCopy={copy} onDownload={download} onSend={sendViaBot} onQrFull={() => setQrFull(true)} onTest={(r) => patchAccount(result.id, { tested: true, testStatus: r, testedAt: Date.now() })} />}
            {qrFull && result?.link && (
              <div className="modal" onClick={() => setQrFull(false)}>
                <div className="modalBox" onClick={(e) => e.stopPropagation()}>
                  <h3>{t(lang, "qrFull")}</h3>
                  {qr && <img src={qr} alt="QR" style={{ width: "100%", maxWidth: 640 }} />}
                  <div className="row">
                    <button onClick={() => copy(result.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>
                    <button onClick={() => { const a = document.createElement("a"); a.href = qr; a.download = "darkkad-qr.png"; a.click(); }}>{t(lang, "downloadPng")}</button>
                    <button onClick={() => setQrFull(false)}>{t(lang, "close")}</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "accounts" && (
          <section>
            <h2>📋 {t(lang, "myAccounts")}</h2>
            <p>Tes comptes créés sont sauvegardés ici : retrouve-les à tout moment, vois leur expiration, marque tes favoris, renvoie-les vers Telegram en un toucher ou supprime-les.</p>
            {expiring.length > 0 && (
              <div className="alert">⚠️ {expiring.length} {t(lang, "expiringSoon")} : {expiring.map((a) => `${a.provider} ${a.country}`).join(", ")}.</div>
            )}
            <div className="box">
              <b>⬇ {t(lang, "exportAll")}</b>
              <p>{t(lang, "exportNote")}</p>
              <button onClick={() => exportAccounts(accounts, "darkkad-mes-comptes")}>{t(lang, "exportAll")} (.txt + .json)</button>
            </div>
            <label>🔎 {t(lang, "search")} {t(lang, "myAccounts")}</label>
            <input value={accSearch} onChange={(e) => setAccSearch(e.target.value)} placeholder={t(lang, "search")} />
            <p>{visibleAccounts.length} compte(s) affiché(s) sur {accounts.length}</p>
            <div className="box">
              <b>🗑 {t(lang, "deleteSel")}</b>
              <p>{selected.length} compte(s) sélectionné(s)</p>
              <div className="row">
                <button disabled={selected.length === 0} onClick={() => { if (confirm(`${t(lang, "deleteSel")} (${selected.length}) ?`)) deleteAccountsByIds(selected); }}>{t(lang, "deleteSel")}</button>
                <select value={groupDelete} onChange={(e) => setGroupDelete(e.target.value)}>
                  <option value="">{t(lang, "deleteGroup")}</option>
                  {PROVIDERS.map((p) => <option key={p.id} value={`prov:${p.name}`}>{p.name}</option>)}
                  {COUNTRIES.map((c) => <option key={c.cc} value={`country:${c.name}`}>{c.name}</option>)}
                </select>
                <button disabled={!groupDelete} onClick={() => {
                  const [kind, val] = groupDelete.split(":");
                  const ids = accounts.filter((a) => kind === "prov" ? a.provider === val : a.country === val).map((a) => a.id);
                  if (ids.length && confirm(`Supprimer ${ids.length} compte(s) (${val}) ?`)) deleteAccountsByIds(ids);
                }}>{t(lang, "deleteGroup")}</button>
                <button onClick={() => setConfirmDeleteAll(true)}>{t(lang, "deleteAllAccounts")}</button>
              </div>
              {confirmDeleteAll && <p>Supprimer TOUS les comptes ({accounts.length}) ? <button onClick={() => { deleteAccountsByIds(accounts.map((a) => a.id)); setConfirmDeleteAll(false); }}>Oui, tout supprimer</button> <button onClick={() => setConfirmDeleteAll(false)}>Annuler</button></p>}
            </div>
            {pin && !unlocked ? (
              <div className="box">
                <b>🔒 {t(lang, "pin")}</b>
                <input type="password" inputMode="numeric" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="••••" />
                <button onClick={() => { if (pinInput === pin) setUnlocked(true); else say("Code faux."); }}>Ouvrir</button>
              </div>
            ) : visibleAccounts.length === 0 ? <p>{t(lang, "noAccount")}</p> : visibleAccounts.map((a) => (
              <AccountCard key={a.id} acc={a} lang={lang} spaces={spaces} selected={selected.includes(a.id)}
                showPass={!!showPass[a.id]}
                onToggleSelect={() => setSelected((prev) => prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id])}
                onTogglePass={() => setShowPass((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                onCopy={copy} onDownload={download} onSend={sendViaBot}
                onPatch={(p) => patchAccount(a.id, p)} onDelete={() => { if (confirm(t(lang, "confirmDeleteAccount"))) deleteAccount(a.id); }}
                onDuplicate={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onRenew={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
              />
            ))}
            <h3>Historique des envois Telegram</h3>
            {sends.length === 0 ? <p>Aucun envoi pour le moment.</p> : sends.map((s) => (
              <p key={s.id}>{fmtDateTime(s.sentAt)} — {s.accountLabel} → {s.destination} — {s.method} — {s.ok ? "✓ Envoyé" : "✗ Échec"}</p>
            ))}
          </section>
        )}

        {tab === "spaces" && (
          <section>
            <h2>📁 {t(lang, "spaces")}</h2>
            <div className="box">
              <b>Créer mon espace</b>
              <div className="row">
                <input value={newSpace} onChange={(e) => setNewSpace(e.target.value)} placeholder="Nom de l'espace — ex. Ooredoo, France, Pour le téléphone" />
                <button onClick={() => { if (!newSpace.trim()) return; setSpaces((prev) => [...prev, { id: uid(), name: newSpace.trim(), createdAt: Date.now() }]); setNewSpace(""); say("Espace créé ✓"); }}>+ Créer l'espace</button>
              </div>
            </div>
            <div className="sideMenu">
              <button className={spaceView === "all" ? "active" : ""} onClick={() => setSpaceView("all")}>Tous les comptes ({accounts.length})</button>
              <button className={spaceView === "fav" ? "active" : ""} onClick={() => setSpaceView("fav")}>Favoris ({accounts.filter((a) => a.favorite).length})</button>
              <button className={spaceView === "totest" ? "active" : ""} onClick={() => setSpaceView("totest")}>🧪 {t(lang, "toTest")} ({accounts.filter((a) => !a.tested).length})</button>
              <button className={spaceView === "tested" ? "active" : ""} onClick={() => setSpaceView("tested")}>✓ {t(lang, "tested")} ({accounts.filter((a) => a.tested).length})</button>
              <button className={spaceView === "soon" ? "active" : ""} onClick={() => setSpaceView("soon")}>Bientôt expirés ({expiring.length})</button>
              <button className={spaceView === "expired" ? "active" : ""} onClick={() => setSpaceView("expired")}>Expirés ({accounts.filter((a) => a.expiresAt < Date.now()).length})</button>
              <button className={spaceView === "archived" ? "active" : ""} onClick={() => setSpaceView("archived")}>Archives ({accounts.filter((a) => a.archived).length})</button>
              <b>Par fournisseur</b>
              {PROVIDERS.map((p) => <button key={p.id} className={spaceView === `prov:${p.name}` ? "active" : ""} onClick={() => setSpaceView(`prov:${p.name}`)}>{p.name} ({accounts.filter((a) => a.provider === p.name).length})</button>)}
              <b>Par pays</b>
              {COUNTRIES.filter((c) => accounts.some((a) => a.country === c.name)).map((c) => <button key={c.cc} className={spaceView === `country:${c.name}` ? "active" : ""} onClick={() => setSpaceView(`country:${c.name}`)}>{c.name} ({accounts.filter((a) => a.country === c.name).length})</button>)}
              <b>Par protocole</b>
              {PROTOCOL_FAMILIES.map((f) => <button key={f} className={spaceView === `proto:${f}` ? "active" : ""} onClick={() => setSpaceView(`proto:${f}`)}>{f} ({accounts.filter((a) => a.protocol.includes(f)).length})</button>)}
              <b>Mes espaces</b>
              {spaces.map((s) => (
                <span key={s.id} className="spaceRow">
                  <button className={spaceView === `space:${s.id}` ? "active" : ""} onClick={() => setSpaceView(`space:${s.id}`)}>{s.name} ({accounts.filter((a) => a.spaceIds.includes(s.id)).length})</button>
                  <button title="Supprimer l'espace (les comptes ne sont pas supprimés)" onClick={() => { if (confirm(`Supprimer l'espace « ${s.name} » ? Les comptes retournent dans « Tous les comptes ».`)) { setSpaces((prev) => prev.filter((x) => x.id !== s.id)); setAccounts((prev) => prev.map((a) => ({ ...a, spaceIds: a.spaceIds.filter((x) => x !== s.id) }))); } }}>✕</button>
                </span>
              ))}
            </div>
            <input value={spaceSearch} onChange={(e) => setSpaceSearch(e.target.value)} placeholder={t(lang, "search")} />
            <p>{spaceVisible.length} compte(s) dans cet espace.</p>
            {spaceVisible.length === 0 ? <p>Aucun compte dans cet espace.</p> : spaceVisible.map((a) => (
              <AccountCard key={a.id} acc={a} lang={lang} spaces={spaces} selected={false}
                showPass={!!showPass[a.id]}
                onToggleSelect={() => {}} onTogglePass={() => setShowPass((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                onCopy={copy} onDownload={download} onSend={sendViaBot}
                onPatch={(p) => patchAccount(a.id, p)} onDelete={() => { if (confirm(t(lang, "confirmDeleteAccount"))) deleteAccount(a.id); }}
                onDuplicate={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onRenew={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
              />
            ))}
          </section>
        )}

        {tab === "canal" && (
          <section>
            <h2>📨 {t(lang, "canal")} — {settings.channelName}</h2>
            <p>{t(lang, "canalNoteShort")} <button onClick={() => setCanalNoteOpen(!canalNoteOpen)}>{canalNoteOpen ? t(lang, "reduce") : t(lang, "learnMore")}</button></p>
            {canalNoteOpen && <p>⚠️ Limite honnête de Telegram : un bot ne peut pas relire l'ancien historique d'un canal. Les messages écrits avant — comme les « test MesconfigsKad » — ne peuvent pas être récupérés par le bot. Seuls les nouveaux messages postés dans le canal à partir de maintenant, et reçus par le bot, apparaissent ici (Telegram ne garde ces mises à jour qu'environ 24 h : actualise régulièrement). Pour tout retrouver de façon complète et fiable, « Mes comptes » et l'historique des envois restent la source de référence.</p>}
            <div className="row">
              <button className="primary" onClick={refreshCanal}>{t(lang, "refresh")}</button>
              <button onClick={() => { if (confirm("Supprimer TOUS les messages du Canal ? Seule la copie dans l'application est supprimée.")) setCanal([]); }}>{t(lang, "deleteAll")} ({canal.length})</button>
              <button disabled={canalSel.length === 0} onClick={() => { if (confirm(`Supprimer ${canalSel.length} message(s) sélectionné(s) ?`)) { setCanal((prev) => prev.filter((m) => !canalSel.includes(m.id))); setCanalSel([]); } }}>{t(lang, "deleteSel")} ({canalSel.length})</button>
            </div>
            {canalMsg && <p>{canalMsg}</p>}
            <h3>{t(lang, "sources")}</h3>
            <p>MesconfigsKad est la source par défaut. Pour ajouter un autre échange que tu suis, ajoute d'abord @kad777bot dedans (administrateur dans un canal, membre ou administrateur dans un groupe), puis ajoute la source ici et teste-la.</p>
            <div className="box">
              <b>➕ {t(lang, "addSource")}</b>
              <input value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} placeholder={t(lang, "sourceName")} />
              <input value={newSourceId} onChange={(e) => setNewSourceId(e.target.value)} placeholder={t(lang, "sourceId")} />
              <p>{t(lang, "sourceIdHint")}</p>
              <button onClick={async () => {
                if (!newSourceName.trim() || !newSourceId.trim()) return;
                const s: ChannelSource = { id: uid(), name: newSourceName.trim(), chatId: newSourceId.trim(), isDefault: false, enabled: true, createdAt: Date.now() };
                setSources((prev) => [...prev, s]);
                try {
                  const r = await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, chatId: s.chatId }) });
                  const d = await r.json(); if (!d.ok) say(d.error || "Source ajoutée localement seulement.");
                } catch { /* ajout local */ }
                setNewSourceName(""); setNewSourceId(""); say("Source ajoutée ✓");
              }}>{t(lang, "addSource")}</button>
            </div>
            {[{ id: "default", name: settings.channelName, chatId: settings.chatId, isDefault: true, enabled: true, createdAt: 0 }, ...sources].map((s) => (
              <p key={s.id}>🟢 {s.name} {s.isDefault ? "(Par défaut)" : ""} — {s.chatId} — {canal.filter((m) => (s.isDefault ? m.sourceId === "default" || m.sourceName === s.name : m.sourceId === s.id)).length} élément(s)
                {" "}<button onClick={async () => {
                  try {
                    const r = await fetch("/api/sources/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: s.chatId }) });
                    const d = await r.json(); say(d.ok ? `${d.chat?.title || s.name} [${d.chat?.type}, id ${d.chat?.id}] — ${d.message}` : `✗ ${d.error || "Test impossible."}`);
                  } catch { say("Test impossible : pas de réponse du serveur."); }
                }}>{t(lang, "testSource")}</button>
                {!s.isDefault && <button onClick={() => setSources((prev) => prev.filter((x) => x.id !== s.id))}>✕</button>}
              </p>
            ))}
            <div className="sideMenu">
              <b>{t(lang, "byType")}</b>
              <button className={canalView === "all" ? "active" : ""} onClick={() => { setCanalView("all"); setCanalPage(1); }}>{t(lang, "all")} ({canal.length})</button>
              <button className={canalView === "accounts" ? "active" : ""} onClick={() => { setCanalView("accounts"); setCanalPage(1); }}>{t(lang, "accounts")} ({canal.filter((m) => m.configLink).length})</button>
              <button className={canalView === "infos" ? "active" : ""} onClick={() => { setCanalView("infos"); setCanalPage(1); }}>{t(lang, "infos")} ({canal.filter((m) => !m.configLink).length})</button>
              <b>{t(lang, "byReading")}</b>
              <button className={canalView === "unread" ? "active" : ""} onClick={() => { setCanalView("unread"); setCanalPage(1); }}>{t(lang, "unread")} ({canal.filter((m) => !m.read).length})</button>
              <button className={canalView === "read" ? "active" : ""} onClick={() => { setCanalView("read"); setCanalPage(1); }}>{t(lang, "read")} ({canal.filter((m) => m.read).length})</button>
              <b>{t(lang, "byDate")}</b>
              {(["today", "yesterday", "week", "older"] as const).map((v) => <button key={v} className={canalView === v ? "active" : ""} onClick={() => { setCanalView(v); setCanalPage(1); }}>{t(lang, v)}</button>)}
              <b>{t(lang, "byProvider")}</b>
              {PROVIDERS.map((p) => <button key={p.id} className={canalView === `prov:${p.name}` ? "active" : ""} onClick={() => { setCanalView(`prov:${p.name}`); setCanalPage(1); }}>{p.name}</button>)}
              <b>{t(lang, "byCountry")}</b>
              {COUNTRIES.map((c) => <button key={c.cc} className={canalView === `country:${c.name}` ? "active" : ""} onClick={() => { setCanalView(`country:${c.name}`); setCanalPage(1); }}>{c.name}</button>)}
              <b>{t(lang, "byProtocol")}</b>
              {["VLESS", "VMess", "Trojan", "SSH", "Shadowsocks", "WireGuard", "OpenVPN"].map((f) => <button key={f} className={canalView === `proto:${f}` ? "active" : ""} onClick={() => { setCanalView(`proto:${f}`); setCanalPage(1); }}>{f}</button>)}
              <b>{t(lang, "bySource")}</b>
              {[{ id: "default", name: settings.channelName }, ...sources].map((s) => <button key={s.id} className={canalView === `src:${s.id}` ? "active" : ""} onClick={() => { setCanalView(`src:${s.id}`); setCanalPage(1); }}>{s.name}</button>)}
            </div>
            <input value={canalSearch} onChange={(e) => { setCanalSearch(e.target.value); setCanalPage(1); }} placeholder={t(lang, "search")} />
            <p>{canalFiltered.length} résultat(s) — {t(lang, "page")} {canalPage} / {canalPages} — 10 {t(lang, "perPage")}</p>
            {canalPageItems.length === 0 ? <p>Aucun message dans cette sous-page.</p> : canalPageItems.map((m) => (
              <article key={m.id} className="msgCard">
                <p><input type="checkbox" checked={canalSel.includes(m.id)} onChange={() => setCanalSel((prev) => prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id])} /> <b>{m.sourceName}</b> — {fmtDateTime(m.date)} {!m.read && <span className="badge">Nouveau</span>} {m.archived && <span>(Archivé)</span>}</p>
                <p style={{ whiteSpace: "pre-wrap" }}>{m.text}</p>
                {m.configLink && <p>🔗 {m.configLink.slice(0, 80)}… <button onClick={() => copy(m.configLink, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button></p>}
                {!m.configLink && <p>Aucun lien de configuration détecté dans ce message.</p>}
                <div className="row">
                  <button onClick={() => { setCanal((prev) => prev.map((x) => x.id === m.id ? { ...x, read: true } : x)); }}>Marquer lu</button>
                  <button onClick={() => { if (confirm(t(lang, "confirmDelete"))) setCanal((prev) => prev.filter((x) => x.id !== m.id)); }}>{t(lang, "delete")}</button>
                </div>
              </article>
            ))}
            <div className="row">
              <button disabled={canalPage <= 1} onClick={() => setCanalPage((p) => p - 1)}>← {t(lang, "prev")}</button>
              <button disabled={canalPage >= canalPages} onClick={() => setCanalPage((p) => p + 1)}>{t(lang, "next")} →</button>
            </div>
          </section>
        )}

        {tab === "stats" && (
          <section>
            <h2>📊 {t(lang, "stats")}</h2>
            <p>{accounts.length} compte(s) sauvegardé(s).</p>
            <ul>
              <li>Valides : {accounts.filter((a) => a.expiresAt > Date.now()).length}</li>
              <li>Expirant cette semaine : {accounts.filter((a) => daysLeft(a.expiresAt) <= 7 && a.expiresAt > Date.now()).length}</li>
              <li>Expirés : {accounts.filter((a) => a.expiresAt <= Date.now()).length}</li>
              <li>Testés : {accounts.filter((a) => a.tested).length} — dont « Ça marche » : {accounts.filter((a) => a.testStatus === "works").length}, « Ça ne marche pas » : {accounts.filter((a) => a.testStatus === "fails").length}</li>
            </ul>
            <h3>Par fournisseur</h3>
            <ul>{PROVIDERS.map((p) => <li key={p.id}>{p.name} : {accounts.filter((a) => a.provider === p.name).length}</li>)}</ul>
            <h3>Par pays</h3>
            <ul>{COUNTRIES.filter((c) => accounts.some((a) => a.country === c.name)).map((c) => <li key={c.cc}>{c.name} : {accounts.filter((a) => a.country === c.name).length}</li>)}</ul>
            <button onClick={() => exportAccounts(accounts, "darkkad-mes-comptes")}>⬇ {t(lang, "exportAll")}</button>
          </section>
        )}

        {tab === "history" && (
          <section>
            <h2>🕘 {t(lang, "history")}</h2>
            <p>Trace des comptes supprimés (sans mot de passe ni lien).</p>
            {history.length > 0 && <button onClick={() => { if (confirm("Vider tout l'historique ?")) setHistory([]); }}>{t(lang, "clearHistory")} ({history.length})</button>}
            {history.length === 0 ? <p>Aucun compte supprimé pour le moment.</p> : history.map((h) => (
              <p key={h.id}>{h.provider} — {h.protocol} — {h.country} • {h.serverHost} — {t(lang, "created")} {fmtDate(h.createdAt)} — {t(lang, "deletedOn")} {fmtDate(h.deletedAt)}</p>
            ))}
          </section>
        )}

        {tab === "settings" && (
          <section>
            <h2>⚙️ {t(lang, "settings")} — Telegram</h2>
            <label>Canal dédié</label>
            <input value={settings.channelName} onChange={(e) => setSettings((s) => ({ ...s, channelName: e.target.value }))} />
            <label>Identifiant du canal</label>
            <input value={settings.chatId} onChange={(e) => setSettings((s) => ({ ...s, chatId: e.target.value }))} placeholder="-100..." />
            <p>{t(lang, "tokenHint")}</p>
            <p>Token du bot : configuré côté serveur par la variable d'environnement <code>TELEGRAM_BOT_TOKEN</code> sur Vercel. Il n'est jamais affiché ici.</p>
            <div className="row">
              <button onClick={() => say("Réglages enregistrés ✓")}>{t(lang, "saveSettings")}</button>
              <button onClick={testConnection}>{t(lang, "testConn")}</button>
            </div>
            {testResult && <p>{testResult}</p>}
            <label>{t(lang, "siteToken")}</label>
            <input type="password" value={siteToken} onChange={(e) => setSiteToken(e.target.value)} placeholder="••••••••" />
            <p>{t(lang, "siteTokenHint")}</p>
            <div className="row">
              <button onClick={testSiteToken}>{t(lang, "testSiteToken")}</button>
            </div>
            {siteTokenResult && <p>{siteTokenResult}</p>}
            <label>{t(lang, "pin")}</label>
            <p>{t(lang, "pinHint")}</p>
            <div className="row">
              <input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder="4 à 8 chiffres" />
              <button onClick={() => { if (/^\d{4,8}$/.test(newPin)) { setPin(newPin); save(K.pin, newPin); say("Code enregistré ✓"); setNewPin(""); } else say("Le code doit avoir 4 à 8 chiffres."); }}>Enregistrer le code</button>
              {pin && <button onClick={() => { setPin(""); save(K.pin, ""); say("Code retiré."); }}>Retirer le code</button>}
            </div>
            <h3>💾 {t(lang, "backup")}</h3>
            <p>{t(lang, "backupNote")}</p>
            <div className="row">
              <button onClick={() => download("darkkad-reglages.json", JSON.stringify({ channelName: settings.channelName, chatId: settings.chatId, sources: sources.map((s) => ({ name: s.name, chatId: s.chatId })), spaces: spaces.map((s) => s.name), lang }, null, 2))}>{t(lang, "backupBtn")}</button>
              <label className="fileBtn">{t(lang, "restoreBtn")}
                <input type="file" accept=".json" hidden onChange={async (e) => {
                  const f = e.target.files?.[0]; if (!f) return;
                  try {
                    const d = JSON.parse(await f.text());
                    if (d.channelName) setSettings((s) => ({ ...s, channelName: d.channelName, chatId: d.chatId || s.chatId }));
                    if (Array.isArray(d.sources)) setSources((prev) => [...prev, ...d.sources.filter((ns: any) => !prev.some((p) => p.chatId === ns.chatId)).map((ns: any) => ({ id: uid(), name: ns.name, chatId: ns.chatId, isDefault: false, enabled: true, createdAt: Date.now() }))]);
                    if (Array.isArray(d.spaces)) setSpaces((prev) => [...prev, ...d.spaces.filter((n: string) => !prev.some((p) => p.name === n)).map((n: string) => ({ id: uid(), name: n, createdAt: Date.now() }))]);
                    say("Réglages restaurés ✓ (le token du bot n'est pas dans le fichier, il reste celui de Vercel).");
                  } catch { say("Fichier de sauvegarde invalide."); }
                }} />
              </label>
            </div>
          </section>
        )}

        {tab === "faq" && (
          <section>
            <h2>❓ {t(lang, "faq")}</h2>
            {FAQ[lang].map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}
            <p>Site original : <a href="https://darkvpn.vercel.app/" target="_blank" rel="noreferrer">darkvpn.vercel.app</a> — Bot Telegram : @kad777bot</p>
          </section>
        )}
      </main>
      <p className="warn">⚠️ {t(lang, "localWarning")}</p>
      <footer className="foot">
        <p>© 2026 DARK VPN — DarkKad-vpn · Telegram : @kad777bot · {APP_VERSION_LABEL}</p>
      </footer>
    </div>
  );
}

// ---------- carte de compte ----------
function AccountCard(props: {
  acc: SavedAccount; lang: Lang; spaces: Space[]; selected: boolean; showPass: boolean;
  onToggleSelect: () => void; onTogglePass: () => void;
  onCopy: (text: string, msg: string) => void; onDownload: (name: string, content: string) => void;
  onSend: (acc: SavedAccount) => void; onPatch: (p: Partial<SavedAccount>) => void;
  onDelete: () => void; onDuplicate: () => void; onRenew: () => void;
}) {
  const { acc, lang } = props;
  const [qr, setQr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    if (acc.link && (acc.link.startsWith("vless://") || acc.link.startsWith("vmess://") || acc.link.startsWith("trojan://") || acc.link.startsWith("ss://"))) {
      QRCode.toDataURL(acc.link, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(""));
    } else setQr("");
  }, [acc.link]);
  const left = daysLeft(acc.expiresAt);
  return (
    <article className="accCard">
      <p>
        <input type="checkbox" checked={props.selected} onChange={props.onToggleSelect} aria-label={t(lang, "select")} />
        {" "}<button className="heart" onClick={() => props.onPatch({ favorite: !acc.favorite })} title={t(lang, "favorite")}>{acc.favorite ? "❤️" : "🤍"}</button>
        {" "}<b>{acc.provider} — {acc.protocol}</b>
        {acc.tested && <span> {acc.testStatus === "works" ? "✅ Ça marche" : acc.testStatus === "fails" ? "❌ Ça ne marche pas" : "🧪 Testé"}</span>}
      </p>
      <p>{acc.country} • {acc.serverHost}:{acc.port}</p>
      <p>⏳ {left} {t(lang, "daysLeft")} — {t(lang, "expires")} : {fmtDate(acc.expiresAt)}</p>
      <p>{t(lang, "username")} : {acc.username}</p>
      <p>{t(lang, "password")} : {props.showPass ? acc.password : "••••••••"} <button onClick={props.onTogglePass}>{props.showPass ? t(lang, "hide") : t(lang, "show")}</button>
        {" "}<button onClick={() => props.onCopy(acc.password, t(lang, "passCopied"))}>{t(lang, "copyPass")}</button></p>
      {qr ? <p><img src={qr} alt="QR" width={160} /> <button onClick={() => window.open(qr, "_blank")}>{t(lang, "qrFull")}</button></p>
        : <p>SSH : pas de QR, saisie manuelle</p>}
      <label>📝 {t(lang, "note")}</label>
      <input value={acc.note} onChange={(e) => props.onPatch({ note: e.target.value })} placeholder={t(lang, "notePh")} />
      <div className="row">
        {acc.link && <button onClick={() => props.onCopy(acc.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>}
        <button onClick={() => props.onSend(acc)}>{t(lang, "sendBot")}</button>
        <button onClick={() => props.onDownload(`${acc.provider}-${acc.serverHost}.txt`, acc.config)}>⬇ .txt</button>
      </div>
      <details><summary>🧪 {t(lang, "guidePhone")}</summary>
        <ol>
          <li>Ouvre NPV Tunnel sur ton téléphone (ou v2rayNG / NekoBox).</li>
          <li>Touche « + » puis « Scanner le QR » (ou « Importer par QR »).</li>
          <li>Scanne le QR de ce compte, puis touche le compte pour te connecter.</li>
          <li>Dis ici si ça marche : boutons ci-dessous.</li>
        </ol>
      </details>
      <div className="row">
        <button onClick={() => props.onPatch({ tested: true, testStatus: "works", testedAt: Date.now() })}>✅ {t(lang, "works")}</button>
        <button onClick={() => props.onPatch({ tested: true, testStatus: "fails", testedAt: Date.now() })}>❌ {t(lang, "fails")}</button>
        <button onClick={() => props.onPatch({ tested: !acc.tested })}>{acc.tested ? t(lang, "toTest") : t(lang, "tested")}</button>
      </div>
      <div className="row">
        {left <= 7 && <button onClick={props.onRenew}>🔄 {t(lang, "renew")}</button>}
        <button onClick={props.onDuplicate}>📋 {t(lang, "duplicate")}</button>
        <button onClick={() => props.onPatch({ archived: !acc.archived })}>{acc.archived ? "Désarchiver" : t(lang, "archive")}</button>
        {!confirmDel ? <button onClick={() => setConfirmDel(true)}>🗑 {t(lang, "delete")}</button>
          : <span>{t(lang, "confirmDeleteAccount")} <button onClick={props.onDelete}>Oui, supprimer</button> <button onClick={() => setConfirmDel(false)}>Annuler</button></span>}
      </div>
      <label>📁 Déplacer vers un espace</label>
      <div className="row">
        {props.spaces.map((s) => (
          acc.spaceIds.includes(s.id)
            ? <button key={s.id} onClick={() => props.onPatch({ spaceIds: acc.spaceIds.filter((x) => x !== s.id) })}>✕ Retirer de {s.name}</button>
            : <button key={s.id} onClick={() => props.onPatch({ spaceIds: [...acc.spaceIds, s.id] })}>📁 Déplacer vers {s.name}</button>
        ))}
        {props.spaces.length === 0 && <span>Aucun espace personnalisé pour le moment.</span>}
      </div>
      {acc.testedAt > 0 && <p>Testé le {fmtDate(acc.testedAt)}</p>}
    </article>
  );
}

// ---------- carte de résultat après création ----------
function ResultCard(props: { acc: SavedAccount; qr: string; lang: Lang;
  onCopy: (text: string, msg: string) => void; onDownload: (name: string, content: string) => void;
  onSend: (acc: SavedAccount) => void; onQrFull: () => void; onTest: (r: "works" | "fails") => void; }) {
  const { acc, lang } = props;
  return (
    <div className="box result">
      <h3>✅ Compte créé : {acc.provider} — {acc.protocol}</h3>
      <p>{acc.country} • {acc.serverHost}:{acc.port} — {t(lang, "expires")} : {fmtDate(acc.expiresAt)}</p>
      <p>{t(lang, "username")} : {acc.username}</p>
      <p>{t(lang, "password")} : {acc.password}</p>
      {props.qr && <p><img src={props.qr} alt="QR" width={220} /> <button onClick={props.onQrFull}>{t(lang, "qrFull")}</button></p>}
      {!acc.link && <p>SSH : pas de QR, saisie manuelle</p>}
      {acc.link && <p style={{ overflowWrap: "anywhere" }}>{acc.link.slice(0, 120)}…</p>}
      <div className="row">
        {acc.link && <button onClick={() => props.onCopy(acc.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>}
        <button onClick={() => props.onCopy(acc.password, t(lang, "passCopied"))}>{t(lang, "copyPass")}</button>
        <button onClick={() => props.onSend(acc)}>{t(lang, "sendBot")}</button>
        <a href={`https://t.me/share/url?url=${encodeURIComponent(acc.link || acc.config)}&text=${encodeURIComponent(`DARK VPN — ${acc.provider} ${acc.protocol} ${acc.country}`)}`} target="_blank" rel="noreferrer">{t(lang, "shareClassic")}</a>
        <button onClick={() => props.onDownload(`${acc.provider}-${acc.serverHost}.txt`, acc.config)}>⬇ .txt</button>
      </div>
      <div className="row">
        <button onClick={() => props.onTest("works")}>✅ {t(lang, "works")}</button>
        <button onClick={() => props.onTest("fails")}>❌ {t(lang, "fails")}</button>
      </div>
    </div>
  );
}
