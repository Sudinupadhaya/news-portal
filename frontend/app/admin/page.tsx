"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import "./admin.css";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  LogOut,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

// Empty in production, where the site and the API share one address.
const API = `${process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"}/api`;
const TOKEN_KEY = "newsnepal-admin-token";
type Source = { id: number; name: string; website_url: string; feed_url: string; ai_processing_allowed: boolean; category: string | null; is_trusted: boolean };
type Draft = { id: number; status: string; notes: string[]; disputed: boolean; source_name: string | null; headline: string; summary: string | null; content: string; original_url: string; created_at: string };
type Published = Draft & { is_breaking: boolean; facebook_status: string | null };
type ContactMessage = { id: number; name: string; email: string; subject: string; message: string; created_at: string };
type AutomationStatus = {
  ready: boolean;
  scheduler_enabled: boolean;
  auto_publish: boolean;
  facebook_configured: boolean;
  ai_configured: boolean;
  approved_source_count: number;
  missing: string[];
};

/** Why the checks held a story back. */
function CheckNotes({ article }: { article: Pick<Draft, "notes" | "disputed"> }) {
  const notes = article.disputed ? ["अर्को स्रोतको विवरण यो समाचारसँग बाझिन्छ।", ...article.notes] : article.notes;
  if (notes.length === 0) return null;
  return <ul className="editor-notes">{notes.map(note => <li key={note}>{note}</li>)}</ul>;
}

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [blocked, setBlocked] = useState<Draft[]>([]);
  const [published, setPublished] = useState<Published[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatus | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const logout = useCallback(() => {
    window.sessionStorage.removeItem(TOKEN_KEY);
    setToken("");
    setSources([]);
    setDrafts([]);
    setBlocked([]);
    setPublished([]);
    setContactMessages([]);
  }, []);

  // Stay signed in when the page is refreshed, until the tab closes.
  useEffect(() => {
    const timeout = window.setTimeout(() => setToken(window.sessionStorage.getItem(TOKEN_KEY) ?? ""), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (init.body) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API}${path}`, { ...init, headers });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      logout();
      throw new Error("लगइनको समय सकियो। फेरि लगइन गर्नुहोस्।");
    }
    if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "अनुरोध पूरा हुन सकेन।");
    return data;
  }, [token, logout]);

  const refresh = useCallback(async () => {
    const [sourceRows, draftRows, waitingRows, blockedRows, publishedRows, contactRows, status] = await Promise.all([
      request("/admin/sources"),
      request("/admin/articles?article_status=draft&language=ne"),
      request("/admin/articles?article_status=needs_confirmation&language=ne"),
      request("/admin/articles?article_status=fact_check_failed&language=ne"),
      request("/admin/articles?article_status=published&language=ne"),
      request("/admin/contact-messages"),
      request("/admin/automation/status"),
    ]);
    setSources(sourceRows);
    setDrafts([...draftRows, ...waitingRows]);
    setBlocked(blockedRows);
    setPublished(publishedRows);
    setContactMessages(contactRows);
    setAutomationStatus(status);
  }, [request]);

  useEffect(() => {
    if (!token) return;
    const timeout = window.setTimeout(() => {
      refresh().catch((error: Error) => setNotice(error.message));
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [token, refresh]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const form = new URLSearchParams({ username, password });
      const response = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form,
      });
      const data = await response.json();
      if (response.status === 429) throw new Error("धेरै पटक प्रयास भयो। १५ मिनेटपछि फेरि प्रयास गर्नुहोस्।");
      if (!response.ok) throw new Error("Username वा password मिलेन।");
      window.sessionStorage.setItem(TOKEN_KEY, data.access_token);
      setToken(data.access_token);
      setPassword("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "लगइन गर्न सकिएन।");
    } finally {
      setBusy(false);
    }
  }

  async function addSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await request("/admin/sources", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          website_url: form.get("website_url"),
          feed_url: form.get("feed_url"),
          language: "ne",
          ai_processing_allowed: form.get("allowed") === "on",
          images_allowed: form.get("images_allowed") === "on",
          is_trusted: form.get("is_trusted") === "on",
          category_slug: form.get("category"),
        }),
      });
      formElement.reset();
      await refresh();
      setNotice("स्रोत सफलतापूर्वक थपियो।");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "स्रोत थप्न सकिएन।");
    } finally {
      setBusy(false);
    }
  }

  async function runAutomation() {
    setBusy(true);
    setNotice("");
    try {
      const result = await request("/admin/automation/run", { method: "POST" });
      await refresh();
      setNotice(`${result.created} प्रकाशित · ${result.drafts} draft · ${result.waiting} पुष्टि पर्खिँदै · ${result.duplicates} दोहोरिएको खबर जोडियो · ${result.skipped} छुट्यो · ${result.errors?.length || 0} त्रुटि`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "RSS जाँच्न सकिएन।");
    } finally {
      setBusy(false);
    }
  }

  async function post(path: string, done: string, body?: object) {
    setBusy(true);
    setNotice("");
    try {
      await request(path, {
        method: "POST",
        body: body && JSON.stringify(body),
      });
      await refresh();
      setNotice(done);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "काम पूरा हुन सकेन।");
    } finally {
      setBusy(false);
    }
  }

  const articleAction = (id: number, action: string, done: string, body?: object) =>
    post(`/admin/articles/${id}/${action}`, done, body);

  return (
    <main className="editor-shell">
      <header className="editor-header">
        <Link className="editor-brand" href="/" aria-label="NEWSNEPAL गृहपृष्ठ">
          <span className="editor-brand-name">NEWS<span>NEPAL</span></span>
        </Link>
        <div className="editor-header-right">
          <span className="editor-context">सम्पादकीय डेस्क</span>
          {token && <button className="editor-logout" onClick={logout}><LogOut size={15} /> लगआउट</button>}
          {!token && <Link className="editor-back" href="/"><ArrowLeft size={15} /> गृहपृष्ठ</Link>}
        </div>
      </header>

      {!token ? (
        <section className="editor-login-wrap">
          <div className="editor-login-card">
            <div className="editor-login-icon"><ShieldCheck size={22} /></div>
            <h1>सम्पादकीय डेस्क</h1>
            <p className="editor-login-copy">RSS स्रोत र स्वतः प्रकाशित समाचार व्यवस्थापन गर्न लगइन गर्नुहोस्।</p>
            <form className="editor-login-form" onSubmit={login}>
              <label htmlFor="admin-username">Username</label>
              <input id="admin-username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required />
              <label htmlFor="admin-password">Password</label>
              <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
              <button className="editor-primary" disabled={busy}>{busy ? "लगइन हुँदैछ…" : "सुरक्षित रूपमा लगइन गर्नुहोस्"}<ArrowUpRight size={16} /></button>
            </form>
            {notice && <p className="editor-notice editor-notice-error" role="alert"><CircleAlert size={16} />{notice}</p>}
          </div>
          <p className="editor-login-foot">यो भाग सम्पादकका लागि मात्र हो।</p>
        </section>
      ) : (
        <div className="editor-content">
          <div className="editor-breadcrumb"><Link href="/">गृहपृष्ठ</Link><span>/</span><span>सम्पादकीय डेस्क</span></div>

          <section className="editor-hero">
            <div>
              <h1>समाचार व्यवस्थापन</h1>
              <p>स्रोत, draft र प्रकाशित समाचार यहीँबाट सम्हाल्नुहोस्।</p>
            </div>
            <button className="editor-primary editor-run" onClick={runAutomation} disabled={busy}>
              <RefreshCw size={16} className={busy ? "editor-spinning" : ""} />
              {busy ? "जाँच हुँदैछ…" : "RSS जाँच्नुहोस्"}
            </button>
          </section>

          <div className="editor-guidance"><Sparkles size={17} /><p>AI ले RSS को सारांशबाट समाचार लेख्छ। संवेदनशील समाचार र विश्वसनीय नभनिएका स्रोतका समाचार दोस्रो स्रोतले पुष्टि गरेपछि मात्र आफैँ प्रकाशित हुन्छन्।</p></div>
          <section className={`automation-status ${automationStatus?.ready ? "is-ready" : "is-blocked"}`} aria-live="polite">
            <div>
              <span className="automation-status-dot" />
              <strong>{automationStatus?.ready ? "स्वतः प्रकाशन तयार" : "स्वतः प्रकाशन रोकिएको"}</strong>
            </div>
            <p>
              {automationStatus?.ready
                ? `${automationStatus.approved_source_count} approved स्रोतहरूबाट hourly scan चलिरहेको छ।`
                : `अपूर्ण सेटअप: ${automationStatus?.missing.join(", ") || "status load हुँदैछ"}`}
            </p>
          </section>
          {notice && <p className="editor-notice" role="status"><CheckCircle2 size={16} />{notice}</p>}

          <div className="editor-stats" aria-label="ड्यासबोर्ड सारांश">
            <div><span>RSS स्रोत</span><strong>{sources.length.toString().padStart(2, "0")}</strong></div>
            <div><span>जाँच्न बाँकी</span><strong>{drafts.length.toString().padStart(2, "0")}</strong></div>
            <div><span>प्रकाशन प्रक्रिया</span><strong className="editor-stat-label">{automationStatus?.auto_publish ? "स्वतः" : "सम्पादकले जाँचेपछि"}</strong></div>
          </div>

          <div className="editor-columns">
            <section className="editor-panel editor-source-panel">
              <div className="editor-panel-heading"><div><h2>समाचार स्रोत</h2></div><span className="editor-count">{sources.length}</span></div>
              <p className="editor-panel-intro">AI प्रयोगको अनुमति भएका RSS feed मात्र थप्नुहोस्।</p>
              <form className="editor-source-form" onSubmit={addSource}>
                <label htmlFor="source-name">स्रोतको नाम</label>
                <input id="source-name" name="name" placeholder="उदाहरण: Example News" required />
                <label htmlFor="source-site">वेबसाइट URL</label>
                <input id="source-site" name="website_url" type="url" placeholder="https://example.com" required />
                <label htmlFor="source-feed">RSS feed URL</label>
                <input id="source-feed" name="feed_url" type="url" placeholder="https://example.com/rss.xml" required />
                <label htmlFor="source-category">समाचार क्षेत्र</label>
                <select id="source-category" name="category" defaultValue="science" required>
                  <option value="science">विज्ञान र अनुसन्धान</option>
                  <option value="technology">प्रविधि</option>
                  <option value="health">स्वास्थ्य</option>
                  <option value="education">शिक्षा</option>
                  <option value="politics">राजनीति</option>
                  <option value="business">अर्थतन्त्र</option>
                  <option value="national">समाज</option>
                  <option value="international">विश्व</option>
                  <option value="sports">खेलकुद</option>
                  <option value="entertainment">मनोरञ्जन</option>
                </select>
                <label className="editor-consent"><input name="allowed" type="checkbox" required /><span>यो feed बाट AI summary बनाउन अनुमति छ।</span></label>
                <label className="editor-consent"><input name="images_allowed" type="checkbox" /><span>यो feed का तस्बिर पनि प्रयोग गर्ने अनुमति छ। (नभए समाचार तस्बिरबिना देखिन्छ)</span></label>
                <label className="editor-consent"><input name="is_trusted" type="checkbox" /><span>यो विश्वसनीय स्रोत हो। (यसका साधारण समाचार दोस्रो पुष्टि नपर्खी प्रकाशित हुन्छन्)</span></label>
                <button className="editor-secondary" disabled={busy}><Plus size={16} /> स्रोत थप्नुहोस्</button>
              </form>
              <div className="editor-source-list-heading">जोडिएका स्रोत</div>
              {sources.length === 0 ? <p className="editor-empty-small">अहिलेसम्म स्रोत थपिएको छैन।</p> : (
                <ul className="editor-source-list">{sources.map(source => (
                  <li key={source.id}>
                    <span className="editor-source-icon"><Newspaper size={16} /></span>
                    <span className="editor-source-meta"><strong>{source.name}</strong><small>{new URL(source.website_url).hostname}</small></span>
                    {source.ai_processing_allowed ? (
                      <button className="editor-secondary" disabled={busy} aria-pressed={source.is_trusted}
                        onClick={() => post(`/admin/sources/${source.id}/trust`, "स्रोत अद्यावधिक भयो।", { is_trusted: !source.is_trusted })}>
                        {source.is_trusted ? "विश्वसनीय" : "पुष्टि चाहिने"}
                      </button>
                    ) : <span className="editor-permission is-pending">रोकिएको</span>}
                  </li>
                ))}</ul>
              )}
            </section>

            <section className="editor-panel editor-draft-panel">
              <div className="editor-panel-heading"><div><h2>प्रकाशनअघि जाँच्नुहोस्</h2></div><span className="editor-count">{drafts.length}</span></div>
              <p className="editor-panel-intro">प्रत्येक draft को स्रोत हेर्नुहोस् र तथ्य मिलाएर प्रकाशित गर्नुहोस्।</p>
              {drafts.length === 0 ? (
                <div className="editor-empty"><div className="editor-empty-icon"><Clock3 size={21} /></div><h3>जाँच्नुपर्ने draft छैन</h3><p>अनुमति भएको स्रोत थपेपछि RSS जाँच चलाउनुहोस्। नयाँ draft यहाँ देखिनेछ।</p></div>
              ) : (
                <div className="editor-draft-list">{drafts.map(draft => (
                  <article className="editor-draft" key={draft.id}>
                    <div className="editor-draft-meta"><span><span className="editor-draft-dot" /> {draft.status === "needs_confirmation" ? "दोस्रो स्रोत पर्खिँदै" : "समीक्षा बाँकी"}{draft.source_name && ` · ${draft.source_name}`}</span><time>{new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "short", day: "2-digit", timeZone: "Asia/Kathmandu" }).format(new Date(draft.created_at))}</time></div>
                    <h3>{draft.headline}</h3>
                    {draft.summary && <p className="editor-draft-summary">{draft.summary}</p>}
                    <p className="editor-draft-content">{draft.content.replace(/\n\nSource:[\s\S]*$/, "")}</p>
                    <CheckNotes article={draft} />
                    <div className="editor-draft-actions"><a href={draft.original_url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> मूल स्रोत</a><button className="editor-publish" disabled={busy} onClick={() => articleAction(draft.id, "publish", "समाचार प्रकाशित भयो।")}><CheckCircle2 size={15} /> प्रकाशित गर्नुहोस्</button></div>
                  </article>
                ))}</div>
              )}
            </section>
          </div>
          <section className="editor-panel editor-contact-panel">
            <div className="editor-panel-heading">
              <div><h2>प्रकाशित समाचार</h2></div>
              <span className="editor-count">{published.length}</span>
            </div>
            <p className="editor-panel-intro">
              पछिल्ला ५० समाचार। यहाँको परिवर्तन साइटमा १ मिनेटभित्र देखिन्छ।
              {automationStatus && !automationStatus.facebook_configured && " Facebook मा पठाउन पहिले backend मा Page token राख्नुहोस्।"}
            </p>
            {published.length === 0 ? (
              <p className="editor-empty-small">अहिलेसम्म कुनै समाचार प्रकाशित भएको छैन।</p>
            ) : (
              <ul className="editor-published">
                {published.map(article => (
                  <li key={article.id}>
                    <Link href={`/news/${article.id}`} target="_blank">{article.headline}</Link>
                    {article.disputed && <CheckNotes article={{ ...article, notes: [] }} />}
                    <div>
                      <button className="editor-secondary" disabled={busy} aria-pressed={article.is_breaking}
                        onClick={() => articleAction(article.id, "breaking", article.is_breaking ? "ब्रेकिङ हटाइयो।" : "ब्रेकिङ बनाइयो।", { is_breaking: !article.is_breaking })}>
                        {article.is_breaking ? "ब्रेकिङ हटाउनुहोस्" : "ब्रेकिङ बनाउनुहोस्"}
                      </button>
                      {article.facebook_status === "published" ? (
                        <span className="editor-permission is-approved">Facebook मा गयो</span>
                      ) : automationStatus?.facebook_configured && (
                        <button className="editor-secondary" disabled={busy}
                          onClick={() => articleAction(article.id, "facebook", "Facebook Page मा पोस्ट भयो।")}>
                          Facebook मा पठाउनुहोस्
                        </button>
                      )}
                      <button className="editor-secondary" disabled={busy}
                        onClick={() => articleAction(article.id, "unpublish", "समाचार साइटबाट हटाएर draft मा राखियो।")}>
                        साइटबाट हटाउनुहोस्
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="editor-panel editor-contact-panel">
            <div className="editor-panel-heading">
              <div><h2>तथ्य जाँचले रोकेका समाचार</h2></div>
              <span className="editor-count">{blocked.length}</span>
            </div>
            {blocked.length === 0 ? (
              <p className="editor-empty-small">अहिलेसम्म कुनै समाचार रोकिएको छैन।</p>
            ) : (
              <ul className="editor-published">
                {blocked.map(article => (
                  <li key={article.id}>
                    <a href={article.original_url} target="_blank" rel="noreferrer">{article.headline}</a>
                    <CheckNotes article={article} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="editor-panel editor-contact-panel">
            <div className="editor-panel-heading">
              <div><h2>पाठकका सन्देश</h2></div>
              <span className="editor-count">{contactMessages.length}</span>
            </div>
            {contactMessages.length === 0 ? (
              <p className="editor-empty-small">अहिलेसम्म कुनै सन्देश आएको छैन।</p>
            ) : (
              <div className="editor-contact-list">
                {contactMessages.map(message => (
                  <article key={message.id}>
                    <div><strong>{message.name}</strong><span>{message.email}</span></div>
                    <h3>{message.subject}</h3>
                    <p>{message.message}</p>
                    <time>{new Date(message.created_at).toLocaleString("en-NP")}</time>
                  </article>
                ))}
              </div>
            )}
          </section>
          <footer className="editor-footer"><span>NEWS<span>NEPAL</span> · सम्पादकीय प्रणाली</span><span><ShieldCheck size={14} /> सुरक्षित admin क्षेत्र</span></footer>
        </div>
      )}
    </main>
  );
}
