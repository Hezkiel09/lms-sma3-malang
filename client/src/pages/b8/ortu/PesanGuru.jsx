import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Send,
  Info,
  ArrowLeft,
  MessageCircle,
  X
} from 'lucide-react';
import ChatPage from '../../b7/Chat';

const initialChats = [
  {
    id: 1,
    name: 'Hendra Wijaya, S.Kom.',
    role: 'Guru Informatika',
    initials: 'HW',
    messages: [
      {
        id: 1,
        sender: 'teacher',
        text: 'Pak Yusuf, Farhan izin saat pelajaran Informatika kemarin. Materinya bisa dipelajari lewat catatan teman.',
        time: '14.30'
      },
      {
        id: 2,
        sender: 'parent',
        text: 'Baik Pak Hendra, terima kasih informasinya.',
        time: '19.15'
      },
      {
        id: 3,
        sender: 'parent',
        text: 'Halo Pak, saya ingin bertanya mengenai perkembangan Farhan.',
        time: '14.01'
      }
    ]
  },
  {
    id: 2,
    name: 'Siti Rahmawati, S.Pd.',
    role: 'Guru Matematika',
    initials: 'SR',
    messages: [
      {
        id: 1,
        sender: 'teacher',
        text: 'Selamat pagi Bapak/Ibu. Saya ingin menyampaikan perkembangan belajar Farhan di kelas.',
        time: '09.15'
      }
    ]
  }
];

export default function PesanGuru() {
  return <ChatPage />;
}

export function LegacyPesanGuruMock() {
  const [chats, setChats] = useState(initialChats);
  const [activeChat, setActiveChat] = useState(1);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [showMobileChat, setShowMobileChat] = useState(false);

  const messagesEndRef = useRef(null);

  const selectedChat = chats.find(
    chat => chat.id === activeChat
  );

  const filteredChats = useMemo(() => {
    return chats.filter(chat =>
      chat.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [chats, search]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end'
    });
  }, [selectedChat?.messages]);

  const openChat = (id) => {
    setActiveChat(id);
    setShowMobileChat(true);
    setShowInfo(false);
  };

  const sendMessage = (e) => {
    e.preventDefault();

    const text = message.trim();

    if (!text || !selectedChat) return;

    const newMessage = {
      id: Date.now(),
      sender: 'parent',
      text,
      time: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    setChats(prev =>
      prev.map(chat =>
        chat.id === activeChat
          ? {
              ...chat,
              messages: [...chat.messages, newMessage]
            }
          : chat
      )
    );

    setMessage('');
  };

  const getLastMessage = (chat) => {
    return chat.messages[chat.messages.length - 1];
  };

  return (
    <main className="message-page">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');

        .message-page {
          --navy: #172b4d;
          --navy-dark: #10213d;
          --navy-soft: #eaf0f8;
          --text: #243650;
          --muted: #64748b;
          --border: #e5eaf1;
          --surface: #ffffff;
          --chat-bg: #f5f7fb;

          width: 100%;
          height: calc(100dvh - 82px);
          min-height: 0;
          padding: 0 24px 16px;
          margin: 0;

          box-sizing: border-box;
          font-family: 'Roboto', Arial, sans-serif;
          font-size: 18px;
          color: var(--text);

          overflow: hidden;
        }

        .message-page *,
        .message-page *::before,
        .message-page *::after {
          box-sizing: border-box;
          font-family: inherit;
        }

        .message-page button,
        .message-page input {
          font-size: 18px;
        }

        /* MAIN CONTAINER */

        .message-shell {
          display: grid;
          grid-template-columns: 390px minmax(0, 1fr);

          width: 100%;
          height: 100%;
          min-height: 0;
          min-width: 0;

          background: white;
          border: 1px solid var(--border);
          border-radius: 14px;

          overflow: hidden;
          resize: none;
          box-shadow: 0 3px 12px rgba(23, 43, 77, 0.04);
        }

        /* SIDEBAR */

        .message-sidebar {
          display: flex;
          flex-direction: column;

          width: 100%;
          height: 100%;
          min-width: 0;
          min-height: 0;

          background: white;
          border-right: 1px solid var(--border);
          overflow: hidden;
        }

        .sidebar-header {
          flex-shrink: 0;
          padding: 22px 20px 18px;
          border-bottom: 1px solid var(--border);
        }

        .sidebar-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 18px;
        }

        .sidebar-title h2 {
          margin: 0;
          color: var(--navy);
          font-size: 23px;
          font-weight: 700;
        }

        .message-total {
          display: flex;
          align-items: center;
          justify-content: center;

          min-width: 38px;
          height: 38px;
          padding: 0 10px;

          border-radius: 50px;
          background: var(--navy-soft);
          color: var(--navy);
          font-size: 18px;
          font-weight: 700;
        }

        .search-box {
          display: flex;
          align-items: center;
          gap: 12px;

          width: 100%;
          height: 52px;
          padding: 0 15px;

          background: #f7f9fc;
          border: 1px solid var(--border);
          border-radius: 11px;

          color: var(--muted);
          transition: border-color .2s;
        }

        .search-box:focus-within {
          border-color: var(--navy);
          background: white;
        }

        .search-box input {
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          color: var(--navy);
        }

        .search-box input::placeholder {
          color: #8290a3;
        }

        /* CONVERSATION LIST */

        .conversation-list {
          flex: 1;
          min-height: 0;

          overflow-y: auto;
          overflow-x: hidden;

          scrollbar-width: none;
          -ms-overflow-style: none;
          overscroll-behavior: contain;
        }

        .conversation-list::-webkit-scrollbar,
        .message-list::-webkit-scrollbar {
          display: none;
        }

        .conversation-item {
          display: flex;
          align-items: center;
          gap: 13px;

          width: 100%;
          padding: 20px 16px;

          border: none;
          border-bottom: 1px solid var(--border);
          border-left: 4px solid transparent;

          background: white;
          text-align: left;
          color: var(--text);

          cursor: pointer;
          transition: background .2s;
        }

        .conversation-item:hover {
          background: #f7f9fc;
        }

        .conversation-item.active {
          background: var(--navy-soft);
          border-left-color: var(--navy);
        }

        .avatar {
          display: flex;
          align-items: center;
          justify-content: center;

          width: 50px;
          height: 50px;
          flex-shrink: 0;

          border-radius: 50%;
          background: #eaf0f8;
          color: var(--navy);

          font-size: 18px;
          font-weight: 700;
        }

        .conversation-details {
          flex: 1;
          min-width: 0;
        }

        .conversation-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 7px;
        }

        .conversation-name {
          min-width: 0;
          color: var(--navy);
          font-size: 18px;
          font-weight: 700;

          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .conversation-time {
          flex-shrink: 0;
          color: var(--muted);
          font-size: 18px;
        }

        .conversation-role {
          margin-bottom: 7px;
          color: #526b91;
          font-size: 18px;
        }

        .conversation-preview {
          color: var(--muted);
          font-size: 18px;

          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* CHAT CONTENT */

        .message-content {
          display: flex;
          flex-direction: column;

          width: 100%;
          height: 100%;
          min-width: 0;
          min-height: 0;

          position: relative;
          background: var(--chat-bg);
          overflow: hidden;
        }

        .message-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;

          min-height: 82px;
          padding: 14px 22px;

          flex-shrink: 0;
          background: white;
          border-bottom: 1px solid var(--border);
        }

        .contact-info {
          display: flex;
          align-items: center;
          gap: 13px;
          min-width: 0;
        }

        .contact-text {
          min-width: 0;
        }

        .contact-text strong {
          display: block;
          color: var(--navy);
          font-size: 19px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .contact-text span {
          display: block;
          margin-top: 5px;
          color: var(--muted);
          font-size: 18px;
        }

        .header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .icon-button {
          display: flex;
          align-items: center;
          justify-content: center;

          width: 44px;
          height: 44px;
          flex-shrink: 0;

          border: none;
          border-radius: 10px;
          background: #f4f6fa;
          color: var(--navy);
          cursor: pointer;
          transition: background .2s;
        }

        .icon-button:hover {
          background: var(--navy-soft);
        }

        .back-button {
          display: none;
        }

        /* MESSAGE AREA */

        .message-list {
          flex: 1;
          min-height: 0;

          padding: 24px 26px;

          display: flex;
          flex-direction: column;
          gap: 17px;

          overflow-y: auto;
          overflow-x: hidden;

          scrollbar-width: none;
          -ms-overflow-style: none;
          overscroll-behavior: contain;

          background: var(--chat-bg);
        }

        .date-divider {
          align-self: center;
          padding: 9px 17px;
          margin-bottom: 7px;

          background: #e9eef7;
          color: var(--navy);
          border-radius: 20px;
          font-size: 18px;
        }

        .message-row {
          display: flex;
          width: 100%;
        }

        .message-row.sent {
          justify-content: flex-end;
        }

        .message-bubble {
          max-width: min(72%, 600px);
          padding: 15px 17px 11px;

          border-radius: 15px;
          font-size: 18px;
          line-height: 1.6;

          overflow-wrap: anywhere;
          box-shadow: 0 2px 5px rgba(23, 43, 77, .035);
        }

        .message-row.received .message-bubble {
          background: white;
          color: var(--text);
          border: 1px solid var(--border);
          border-bottom-left-radius: 4px;
        }

        .message-row.sent .message-bubble {
          background: var(--navy);
          color: white;
          border-bottom-right-radius: 4px;
        }

        .message-meta {
          display: block;
          margin-top: 6px;
          text-align: right;
          font-size: 18px;
          opacity: .75;
        }

        /* MESSAGE COMPOSER */

        .message-composer {
          flex-shrink: 0;
          padding: 14px 20px;

          background: white;
          border-top: 1px solid var(--border);
        }

        .composer-form {
          display: flex;
          align-items: center;
          gap: 11px;
          width: 100%;
        }

        .composer-input {
          flex: 1;
          min-width: 0;
          height: 54px;
          padding: 0 17px;

          border: 1px solid var(--border);
          border-radius: 11px;

          background: #f8fafc;
          outline: none;
          color: var(--navy);
          font-size: 18px;
        }

        .composer-input:focus {
          border-color: var(--navy);
          background: white;
        }

        .composer-input::placeholder {
          color: #8793a5;
        }

        .send-button {
          display: flex;
          align-items: center;
          justify-content: center;

          width: 54px;
          height: 54px;
          flex-shrink: 0;

          border: none;
          border-radius: 11px;

          background: var(--navy);
          color: white;
          cursor: pointer;
          transition: background .2s;
        }

        .send-button:hover {
          background: var(--navy-dark);
        }

        .send-button:disabled {
          opacity: .45;
          cursor: not-allowed;
        }

        /* INFORMATION PANEL */

        .info-panel {
          position: absolute;
          z-index: 5;
          top: 94px;
          right: 20px;

          width: min(300px, calc(100% - 40px));
          padding: 20px;

          background: white;
          border: 1px solid var(--border);
          border-radius: 12px;

          box-shadow: 0 8px 25px rgba(23,43,77,.12);
        }

        .info-panel strong {
          font-size: 19px;
          color: var(--navy);
        }

        .info-panel p {
          margin: 12px 0 0;
          color: var(--muted);
          font-size: 18px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        /* EMPTY STATE */

        .empty-state {
          flex: 1;
          min-height: 0;

          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 13px;

          padding: 25px;
          text-align: center;
          color: var(--muted);
        }

        .empty-icon {
          width: 65px;
          height: 65px;

          display: flex;
          align-items: center;
          justify-content: center;

          background: var(--navy-soft);
          color: var(--navy);
          border-radius: 50%;
        }

        .empty-state strong {
          color: var(--navy);
          font-size: 20px;
        }

        .empty-state p {
          margin: 0;
          font-size: 18px;
          line-height: 1.5;
        }

        /* TABLET */

        @media (max-width: 1000px) {
          .message-page {
            padding: 0 14px 12px;
          }

          .message-shell {
            grid-template-columns: 310px minmax(0, 1fr);
          }

          .message-list {
            padding: 20px 16px;
          }

          .message-bubble {
            max-width: 85%;
          }
        }

        /* MOBILE */

        @media (max-width: 650px) {
          .message-page {
            height: calc(100dvh - 72px);
            padding: 0 8px 8px;
          }

          .message-shell {
            display: block;
            border-radius: 12px;
          }

          .message-sidebar,
          .message-content {
            width: 100%;
            height: 100%;
          }

          .message-content {
            display: none;
          }

          .message-shell.mobile-chat-open .message-sidebar {
            display: none;
          }

          .message-shell.mobile-chat-open .message-content {
            display: flex;
          }

          .back-button {
            display: flex;
          }

          .sidebar-header {
            padding: 17px 15px;
          }

          .message-header {
            min-height: 75px;
            padding: 12px;
          }

          .message-list {
            padding: 16px 12px;
          }

          .message-bubble {
            max-width: 90%;
          }

          .message-composer {
            padding: 10px;
          }

          .composer-input,
          .send-button {
            height: 50px;
          }

          .send-button {
            width: 50px;
          }

          .conversation-item {
            padding: 16px 12px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .message-page *,
          .message-page *::before,
          .message-page *::after {
            scroll-behavior: auto !important;
            transition: none !important;
          }
        }
      `}</style>

      <div className={`message-shell ${showMobileChat ? 'mobile-chat-open' : ''}`}>

        {/* DAFTAR PERCAKAPAN */}
        <aside className="message-sidebar">

          <div className="sidebar-header">
            <div className="sidebar-title">
              <h2>Pesan</h2>
              <span className="message-total">
                {chats.length}
              </span>
            </div>

            <label className="search-box">
              <Search size={21} />
              <input
                type="search"
                placeholder="Cari guru..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>
          </div>

          <div className="conversation-list">
            {filteredChats.length ? (
              filteredChats.map(chat => {
                const last = getLastMessage(chat);

                return (
                  <button
                    type="button"
                    key={chat.id}
                    className={`conversation-item ${activeChat === chat.id ? 'active' : ''}`}
                    onClick={() => openChat(chat.id)}
                  >
                    <div className="avatar">
                      {chat.initials}
                    </div>

                    <div className="conversation-details">
                      <div className="conversation-top">
                        <span className="conversation-name">
                          {chat.name}
                        </span>

                        <span className="conversation-time">
                          {last?.time}
                        </span>
                      </div>

                      <div className="conversation-role">
                        {chat.role}
                      </div>

                      <div className="conversation-preview">
                        {last?.text || 'Belum ada pesan'}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="empty-state">
                <Search size={30} />
                <strong>Guru tidak ditemukan</strong>
                <p>Coba cari menggunakan nama lain.</p>
              </div>
            )}
          </div>

        </aside>

        {/* AREA CHAT */}
        <section className="message-content">

          {selectedChat ? (
            <>
              <header className="message-header">

                <div className="contact-info">

                  <button
                    type="button"
                    className="icon-button back-button"
                    onClick={() => setShowMobileChat(false)}
                    aria-label="Kembali"
                  >
                    <ArrowLeft size={22} />
                  </button>

                  <div className="avatar">
                    {selectedChat.initials}
                  </div>

                  <div className="contact-text">
                    <strong>{selectedChat.name}</strong>
                    <span>{selectedChat.role}</span>
                  </div>

                </div>

                <div className="header-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShowInfo(prev => !prev)}
                    aria-label="Informasi guru"
                  >
                    {showInfo ? <X size={22} /> : <Info size={22} />}
                  </button>
                </div>

              </header>

              {showInfo && (
                <div className="info-panel">
                  <strong>Informasi kontak</strong>
                  <p>{selectedChat.name}</p>
                  <p>{selectedChat.role}</p>
                </div>
              )}

              <div className="message-list">

                <div className="date-divider">
                  Hari ini
                </div>

                {selectedChat.messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`message-row ${
                      msg.sender === 'parent' ? 'sent' : 'received'
                    }`}
                  >
                    <div className="message-bubble">
                      {msg.text}

                      <span className="message-meta">
                        {msg.time}
                      </span>
                    </div>
                  </div>
                ))}

                <div ref={messagesEndRef} />

              </div>

              <div className="message-composer">
                <form
                  className="composer-form"
                  onSubmit={sendMessage}
                >
                  <input
                    type="text"
                    className="composer-input"
                    placeholder="Tulis pesan..."
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    aria-label="Tulis pesan"
                  />

                  <button
                    type="submit"
                    className="send-button"
                    disabled={!message.trim()}
                    aria-label="Kirim pesan"
                  >
                    <Send size={22} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <MessageCircle size={32} />
              </div>
              <strong>Pilih percakapan</strong>
              <p>Pilih guru untuk mulai melihat percakapan.</p>
            </div>
          )}

        </section>

      </div>
    </main>
  );
}
