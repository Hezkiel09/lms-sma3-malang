import { useEffect, useRef, useState } from 'react';
import { Search, Info, Send, FileText, Users, Paperclip, X, BookOpen} from 'lucide-react';
import { presensiSiswaApi as api } from '../../services/presensiSiswaApi';

const MAX_FILE = 5 * 1024 * 1024;
const readB64 = (f) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error('Gagal membaca file'));
    r.readAsDataURL(f);
  });

const nowLabel = () =>
  new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');

const sizeLabel = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const initialsOf = (name = '') =>
  name.replace(/,.*$/, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const timeOf = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.') : '';
const toMsg = (m) => ({
  id: m.id,
  from: m.sender === 'parent' ? 'me' : 'them',
  time: timeOf(m.created_at),
  text: m.message,
  files: m.attachment_path ? [{ name: m.attachment_name, size: m.attachment_size, url: m.attachment_url }] : [],
});

function Avatar({ initials, online, large }) {
  return (
    <span className={`ch-av ${large ? 'lg' : ''}`}>
      {initials}
      {online && <i className="ch-online" />}
    </span>
  );
}

export default function PesanGuru() {
  const [convs, setConvs] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const fileRef = useRef(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const bottomRef = useRef(null);
  const infoRef = useRef(null);

  const active = convs.find((c) => c.id === activeId);
  const totalUnread = convs.reduce((n, c) => n + c.unread, 0);
  const list = convs.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const canSend = (draft.trim().length > 0 || !!file) && !sending;

  // Memuat percakapan memanggil getChat, yang juga menandai pesan guru sebagai terbaca.
  const loadMessages = async (id) => {
    const res = await api.getChat(id);
    const messages = res.messages.map(toMsg);
    setConvs((arr) =>
      arr.map((c) => (c.id === id ? { ...c, unread: 0, messages, last_time: messages.at(-1)?.time ?? '' } : c))
    );
  };

  useEffect(() => {
    let alive = true;
    api.listChats()
      .then((contacts) => {
        if (!alive) return;
        setConvs(
          contacts.map((c) => ({
            id: c.id, name: c.name, initials: initialsOf(c.name), role: 'Guru',
            children: c.children ?? [], online: false, unread: c.unreadCount ?? 0, last_time: '', messages: [],
          }))
        );
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);

  // Cek pesan baru dari guru setiap 5 detik untuk percakapan yang sedang dibuka.
  useEffect(() => {
    if (!activeId) return undefined;
    const t = setInterval(() => loadMessages(activeId).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [activeId, active?.messages.length]);

  useEffect(() => {
    const onClick = (e) => {
      if (infoRef.current && !infoRef.current.contains(e.target)) setInfoOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setInfoOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) { setFileError(`"${f.name}" lebih dari 5 MB.`); return; }
    setFileError('');
    setFile(f);
  };

  const open = (id) => {
    setActiveId(id);
    setInfoOpen(false);
    setDraft('');
    setFile(null);
    setFileError('');
    setError('');
    loadMessages(id).catch((e) => setError(e.message));
  };

  const send = async () => {
    const text = draft.trim();
    if ((!text && !file) || sending || !activeId) return;
    setSending(true);
    try {
      const attachment = file ? { name: file.name, type: file.type, data: await readB64(file) } : undefined;
      const msg = toMsg(await api.sendChat(activeId, text, attachment));
      setConvs((arr) => {
        const target = arr.find((c) => c.id === activeId);
        return [{ ...target, last_time: msg.time, messages: [...target.messages, msg] }, ...arr.filter((c) => c.id !== activeId)];
      });
      setDraft('');
      setFile(null);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  const previewOf = (c) => {
    const last = c.messages[c.messages.length - 1];
    return last ? last.text || `Lampiran: ${last.files?.[0]?.name ?? ''}` : <em className="ch-none-msg">Buka untuk melihat pesan</em>;
  };

  return (
    <>
      <h1 className="title">Chat dengan Guru</h1>
      <p className="subtitle">Komunikasikan perkembangan dan kebutuhan belajar anak.</p>
      {error && <p className="ch-ferr">{error}</p>}

      <div className="ch-card">
        <aside className="ch-side">
          <div className="ch-side-head">
            <b>Pesan</b>
            <small>{totalUnread > 0 ? `${totalUnread} pesan belum dibaca` : 'Semua pesan sudah dibaca'}</small>
            <label className="ch-search">
              <Search size={16} />
              <input placeholder="Cari guru..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>

          <div className="ch-list">
            {list.length === 0 && <p className="ch-none">Guru tidak ditemukan.</p>}
            {list.map((c) => (
              <button
                type="button"
                key={c.id}
                className={`ch-conv ${c.id === activeId ? 'on' : ''}`}
                onClick={() => open(c.id)}
              >
                <Avatar initials={c.initials} online={c.online} />
                <span className="ch-conv-body">
                  <span className="ch-conv-top">
                    <b>{c.name}</b>
                    <small>{c.last_time}</small>
                  </span>
                  <span className="ch-conv-role">{c.role}</span>
                  <span className="ch-conv-prev">
                    <span>{previewOf(c)}</span>
                    {c.unread > 0 && <i className="ch-badge">{c.unread}</i>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="ch-main">
          {active && (
            <>
              <header className="ch-head">
                <Avatar initials={active.initials} online={active.online} />
                <div>
                  <b>{active.name}</b>
                  <small>guru</small>
                </div>

                <div className="ch-info-wrap" ref={infoRef}>
                  <button
                    type="button"
                    className={`ch-info ${infoOpen ? 'on' : ''}`}
                    aria-label="Info guru"
                    aria-expanded={infoOpen}
                    onClick={() => setInfoOpen((v) => !v)}
                  >
                    <Info size={18} />
                  </button>

                  {infoOpen && (
                    <div className="ch-infobox">
                      <div className="ch-infobox-top">
                        <Avatar initials={active.initials} online={active.online} large />
                        <b>{active.name}</b>
                        <small>guru</small>
                      </div>
                      <div className="ch-infobox-row">
                        <BookOpen size={16} />
                        <span><small>Peran</small>{active.role}</span>
                      </div>
                      <div className="ch-infobox-row">
                        <Users size={16} />
                        <span><small>Mengajar anak Anda</small>{active.children.join(', ') || '-'}</span>
                      </div>
                    </div>
                  )}
                </div>
              </header>

              <div className="ch-msgs">
                {active.messages.length === 0 ? (
                  <div className="ch-empty">
                    <Avatar initials={active.initials} online={active.online} large />
                    <b>Belum ada percakapan</b>
                    <p>Mulai dengan menyapa {active.name}. Pesanmu akan muncul di sini.</p>
                  </div>
                ) : (
                  <div className="ch-day"><span>Hari ini</span></div>
                )}

                {active.messages.map((m) => (
                  <div key={m.id} className={`ch-bubble ${m.from === 'me' ? 'me' : 'them'}`}>
                    {m.text && <p>{m.text}</p>}
                    {m.files?.map((f, i) => (
                      <a className="ch-file" key={i} href={f.url} target="_blank" rel="noreferrer">
                        <FileText size={16} />
                        <span>{f.name}<small>{sizeLabel(f.size)}</small></span>
                      </a>
                    ))}
                    <small>{m.time}</small>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <footer className="ch-compose-wrap">
                {(file || fileError) && (
                  <div className="ch-attach">
                      {file && (
                        <span className="ch-chip">
                          <FileText size={14} />
                          {file.name}
                          <button type="button" onClick={() => setFile(null)} aria-label={`Hapus ${file.name}`}><X size={14} /></button>
                        </span>
                      )}
                      {fileError && <span className="ch-ferr">{fileError}</span>}
                    </div>
                )}
                <div className="ch-compose">
                  <input ref={fileRef} type="file" hidden onChange={pickFile}
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx" />
                  <button type="button" className="ch-clip" aria-label="Lampirkan file" onClick={() => fileRef.current?.click()}>
                    <Paperclip size={20} />
                  </button>
                  <input
                    className="ch-text"
                    placeholder="Tulis pesan..."
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && send()}
                  />
                  <button type="button" className="ch-send" onClick={send} disabled={!canSend} aria-label="Kirim">
                    <Send size={20} />
                  </button>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>
    </>
  );
}