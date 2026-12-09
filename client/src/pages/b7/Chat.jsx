import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  MessageCircle,
  School,
  Search,
  Send,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  deleteChatMessage,
  getChatMessages,
  getChatOverview,
  openClassChat,
  openDirectChat,
  sendChatMessage,
  toggleChatMessageReaction,
  updateChatMessage,
} from '../../services/b7/b7-api';
import { connectB7Socket } from '../../services/b7/b7-socket';

const formatTime = (value) => (value
  ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  : '');

const formatConversationTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return formatTime(date);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

const roleLabel = (role) => ({
  admin: 'Admin',
  teacher: 'Guru',
  student: 'Siswa',
  parent: 'Orang Tua',
}[role] || role || '');

export default function ChatPage() {
  const { user, token } = useAuth();
  const [overview, setOverview] = useState({ classRooms: [], directConversations: [], directContacts: [] });
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [activeTab, setActiveTab] = useState('percakapan');
  const [contactSearch, setContactSearch] = useState('');

  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [inputText, setInputText] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingText, setEditingText] = useState('');
  const [openReactionMsgId, setOpenReactionMsgId] = useState('');
  const [showInputEmoji, setShowInputEmoji] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await getChatOverview();
      setOverview({
        classRooms: data?.classRooms || [],
        directConversations: data?.directConversations || [],
        directContacts: data?.directContacts || [],
      });
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar chat.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getChatOverview()
      .then((data) => {
        if (!active) return;
        setOverview({
          classRooms: data?.classRooms || [],
          directConversations: data?.directConversations || [],
          directContacts: data?.directContacts || [],
        });
      })
      .catch((err) => {
        if (active) setError(err.message || 'Gagal memuat daftar chat.');
      })
      .finally(() => {
        if (active) setLoadingOverview(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getChatOverview()
        .then((data) => {
          if (!active) return;
          setOverview({
            classRooms: data?.classRooms || [],
            directConversations: data?.directConversations || [],
            directContacts: data?.directContacts || [],
          });
        })
        .catch((err) => {
          if (active) setError(err.message || 'Gagal memuat daftar chat.');
        })
        .finally(() => {
          if (active) setLoadingOverview(false);
        });
    };

    refresh();
    const intervalId = window.setInterval(refresh, 15000);
    const onWindowFocus = () => refresh();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const loadConversationMessages = useCallback(async (conversationId) => {
    setLoadingMessages(true);
    setError('');
    try {
      const data = await getChatMessages(conversationId);
      setActiveConversation(data.conversation);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      loadOverview();
    } catch (err) {
      setError(err.message || 'Gagal memuat pesan percakapan.');
    } finally {
      setLoadingMessages(false);
    }
  }, [loadOverview]);

  const handleOpenClassRoom = async (room) => {
    setError('');
    setLoadingMessages(true);
    try {
      const conv = room.conversationId
        ? { id: room.conversationId }
        : await openClassChat(room.classId);
      await loadConversationMessages(conv.id);
    } catch (err) {
      setError(err.message || 'Gagal membuka grup chat kelas.');
      setLoadingMessages(false);
    }
  };

  const handleOpenDirect = async (targetUserId) => {
    setError('');
    setLoadingMessages(true);
    try {
      const conv = await openDirectChat(targetUserId);
      setActiveTab('percakapan');
      await loadConversationMessages(conv.id);
    } catch (err) {
      setError(err.message || 'Gagal membuka percakapan langsung.');
      setLoadingMessages(false);
    }
  };

  const activeConvId = activeConversation?.id || '';

  useEffect(() => {
    if (!token || !activeConvId) return undefined;
    const socket = connectB7Socket(token);
    const join = () => socket.emit('chat:join', { conversationId: activeConvId });

    const onCreated = (msg) => {
      if (String(msg.conversationId) === String(activeConvId)) {
        setMessages((current) => (current.some((m) => m.id === msg.id) ? current : [...current, msg]));
      }
      loadOverview();
    };
    const onUpdated = (msg) => {
      if (String(msg.conversationId) === String(activeConvId)) {
        setMessages((current) => current.map((m) => (m.id === msg.id ? msg : m)));
      }
      loadOverview();
    };
    const onDeleted = ({ id, conversationId }) => {
      if (!conversationId || String(conversationId) === String(activeConvId)) {
        setMessages((current) => current.filter((m) => m.id !== id));
      }
      loadOverview();
    };
    const onReacted = ({ messageId, reactions }) => {
      setMessages((current) => current.map((m) => {
        if (String(m.id) !== String(messageId)) return m;
        const normalized = (reactions || []).map((r) => ({
          ...r,
          reactedByMe: Array.isArray(r.userIds) ? r.userIds.includes(String(user?.id)) : Boolean(r.reactedByMe),
        }));
        return { ...m, reactions: normalized };
      }));
    };
    const onSocketError = ({ message }) => setError(message || 'Koneksi chat terputus.');

    socket.on('connect', join);
    socket.on('chat:message-created', onCreated);
    socket.on('chat:message-updated', onUpdated);
    socket.on('chat:message-deleted', onDeleted);
    socket.on('chat:message-reacted', onReacted);
    socket.on('chat:error', onSocketError);

    return () => {
      socket.emit('chat:leave', { conversationId: activeConvId });
      socket.off('connect', join);
      socket.off('chat:message-created', onCreated);
      socket.off('chat:message-updated', onUpdated);
      socket.off('chat:message-deleted', onDeleted);
      socket.off('chat:message-reacted', onReacted);
      socket.off('chat:error', onSocketError);
      socket.disconnect();
    };
  }, [token, activeConvId, loadOverview, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (event) => {
    event.preventDefault();
    if (!activeConvId || !inputText.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const saved = await sendChatMessage(activeConvId, inputText.trim());
      setMessages((current) => (current.some((m) => m.id === saved.id) ? current : [...current, saved]));
      setInputText('');
      loadOverview();
    } catch (err) {
      setError(err.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (messageId) => {
    if (!activeConvId || !editingText.trim()) return;
    setSending(true);
    setError('');
    try {
      const updated = await updateChatMessage(activeConvId, messageId, editingText.trim());
      setMessages((current) => current.map((m) => (m.id === messageId ? updated : m)));
      setEditingId('');
      setEditingText('');
    } catch (err) {
      setError(err.message || 'Gagal memperbarui pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!activeConvId || !window.confirm('Hapus pesan ini?')) return;
    setError('');
    try {
      await deleteChatMessage(activeConvId, messageId);
      setMessages((current) => current.filter((m) => m.id !== messageId));
      loadOverview();
    } catch (err) {
      setError(err.message || 'Gagal menghapus pesan.');
    }
  };

  const filteredContacts = useMemo(() => {
    const term = contactSearch.trim().toLowerCase();
    if (!term) return overview.directContacts;
    return overview.directContacts.filter((c) => (
      `${c.name} ${c.subtitle || ''} ${roleLabel(c.role)}`.toLowerCase().includes(term)
    ));
  }, [overview.directContacts, contactSearch]);

  const canModerateActiveClassChat = activeConversation?.type === 'class'
    && ['admin', 'teacher'].includes(user?.role);

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
            Komunikasi Kelas & Langsung
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Pesan &amp; Chat</h1>
          <p className="mt-1 text-sm text-slate-500">
            Komunikasi real-time sesuai relasi kelas, guru, siswa, dan orang tua yang sah di SMANTI Connect.
          </p>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid min-h-[560px] gap-4 lg:grid-cols-[340px_1fr]">
        {/* Left Pane: Class Rooms, Active Threads, & Permitted Contacts */}
        <aside
          className={`flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden ${
            activeConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/70 p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('percakapan')}
              className={`rounded-xl py-2 text-xs font-semibold transition-colors ${
                activeTab === 'percakapan' ? 'bg-white text-[#131B9C] shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Percakapan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('kontak')}
              className={`rounded-xl py-2 text-xs font-semibold transition-colors ${
                activeTab === 'kontak' ? 'bg-white text-[#131B9C] shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Kontak ({overview.directContacts.length})
            </button>
          </div>

          {loadingOverview ? (
            <p className="p-6 text-center text-sm text-slate-500">Memuat daftar chat...</p>
          ) : activeTab === 'percakapan' ? (
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {user?.role !== 'parent' && (
                <div className="p-3 space-y-2">
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Grup Chat Kelas
                  </p>
                  {overview.classRooms.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-slate-400">
                      Belum ada kelas yang terhubung dengan akun ini.
                    </p>
                  ) : (
                    overview.classRooms.map((room) => {
                      const isSelected = activeConversation?.type === 'class'
                        && String(activeConversation?.classId) === String(room.classId);
                      return (
                        <button
                          key={room.classId}
                          type="button"
                          onClick={() => handleOpenClassRoom(room)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition-colors ${
                            isSelected ? 'bg-[#e6f4f5] text-[#131B9C]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#1D4ED8]">
                              <School className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800">
                                Grup {room.className}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {room.lastMessage?.content || 'Belum ada pesan kelas'}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="text-[11px] text-slate-400">
                              {formatConversationTime(room.lastMessage?.createdAt || room.updatedAt)}
                            </span>
                            {room.unreadCount > 0 && (
                              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[11px] font-bold text-white">
                                {room.unreadCount}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Chat Langsung
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('kontak')}
                    className="text-[8px] leading-tight font-semibold text-[#1D4ED8] hover:underline"
                  >
                    + Mulai Baru
                  </button>
                </div>

                {overview.directConversations.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-slate-400">
                    Belum ada riwayat chat langsung. Pilih kontak di tab Kontak untuk memulai.
                  </p>
                ) : (
                  overview.directConversations.map((conv) => {
                    const isSelected = String(activeConversation?.id) === String(conv.id);
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => loadConversationMessages(conv.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition-colors ${
                          isSelected ? 'bg-[#e6f4f5] text-[#131B9C]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-xs font-bold text-white">
                            {conv.title?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">{conv.title}</p>
                            <p className="truncate text-xs text-slate-500">
                              {roleLabel(conv.partnerRole)} · {conv.lastMessage?.content || 'Percakapan dimulai'}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[11px] text-slate-400">
                            {formatConversationTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[11px] font-bold text-white">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-slate-100 p-3">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={contactSearch}
                    onChange={(event) => setContactSearch(event.target.value)}
                    placeholder="Cari kontak yang terhubung..."
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#1D4ED8]"
                  />
                </label>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {filteredContacts.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    <Users className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    <p>Tidak ada kontak yang terhubung dengan kelas Anda.</p>
                  </div>
                ) : (
                  filteredContacts.map((contact) => (
                    <button
                      key={contact.userId}
                      type="button"
                      onClick={() => handleOpenDirect(contact.userId)}
                      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-50"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#131B9C]">
                        {contact.name?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{contact.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {roleLabel(contact.role)} · {contact.subtitle}
                        </p>
                      </div>
                      <UserCheck className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Right Pane: Conversation Room */}
        <section
          className={`flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden ${
            activeConversation ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1D4ED8]">
                <MessageCircle className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-800">Pilih Percakapan</h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Pilih grup chat kelas atau chat langsung dengan guru/siswa/orang tua yang terhubung di panel sebelah kiri.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveConversation(null);
                      setMessages([]);
                    }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
                    aria-label="Kembali"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-sm font-bold text-white">
                    {activeConversation.type === 'class'
                      ? <School className="h-5 w-5" />
                      : activeConversation.title?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                      {activeConversation.title}
                    </h2>
                    <p className="truncate text-xs text-slate-500">
                      {activeConversation.type === 'class'
                        ? `Chat Grup Kelas · ${activeConversation.className || ''}`
                        : `Chat Langsung · ${roleLabel(activeConversation.partnerRole)}`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-slate-50/50 p-4 space-y-3">
                {loadingMessages ? (
                  <p className="py-12 text-center text-sm text-slate-500">Memuat riwayat pesan...</p>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500">
                    Belum ada pesan dalam percakapan ini. Mulai kirim pesan di bawah.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isOwn = String(msg.senderId) === String(user?.id);
                    const isEditing = editingId === msg.id;

                    return (
                      <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                            isOwn
                              ? 'bg-[#131B9C] text-white'
                              : 'border border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          <div className={`mb-1 flex items-center gap-2 text-[11px] ${isOwn ? 'text-cyan-100' : 'text-slate-500'}`}>
                            <span className="font-bold">
                              {isOwn ? 'Anda' : `${msg.senderName} (${roleLabel(msg.senderRole)})`}
                            </span>
                            <span>· {formatTime(msg.createdAt)}{msg.updatedAt ? ' (diedit)' : ''}</span>
                          </div>

                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                value={editingText}
                                onChange={(event) => setEditingText(event.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(msg.id)}
                                  className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#131B9C]"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId('');
                                    setEditingText('');
                                  }}
                                  className="rounded bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                          )}

                          {!isEditing && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {(msg.reactions || []).map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await toggleChatMessageReaction(activeConversation.id, msg.id, r.emoji);
                                      setMessages((current) => current.map((m) => (
                                        String(m.id) === String(msg.id) ? { ...m, reactions: res.reactions || [] } : m
                                      )));
                                    } catch {
                                      // ignore transient reaction error
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] transition ${
                                    r.reactedByMe
                                      ? isOwn
                                        ? 'border-white/70 bg-white/25 text-white font-semibold'
                                        : 'border-[#1D4ED8] bg-indigo-50 text-[#131B9C] font-semibold'
                                      : isOwn
                                        ? 'border-white/30 bg-white/10 text-white/90 hover:bg-white/20'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <span>{r.emoji}</span>
                                  <span>{r.count}</span>
                                </button>
                              ))}
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => setOpenReactionMsgId((prev) => (prev === msg.id ? '' : msg.id))}
                                  className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[11px] ${
                                    isOwn
                                      ? 'border-white/30 bg-white/10 text-white/90 hover:bg-white/20'
                                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                                  }`}
                                  title="Tambah reaction"
                                >
                                  😊+
                                </button>
                                {openReactionMsgId === msg.id && (
                                  <div className={`absolute bottom-7 z-20 grid w-48 grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ${isOwn ? 'right-0' : 'left-0'}`}>
                                    {['👍', '❤️', '😂', '👏', '🔥', '🤔', '🎉', '🙏', '💯', '😮', '😢', '👌'].map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={async () => {
                                          setOpenReactionMsgId('');
                                          try {
                                            const res = await toggleChatMessageReaction(activeConversation.id, msg.id, emoji);
                                            setMessages((current) => current.map((m) => (
                                              String(m.id) === String(msg.id) ? { ...m, reactions: res.reactions || [] } : m
                                            )));
                                          } catch {
                                            // ignore transient reaction error
                                          }
                                        }}
                                        className="rounded-lg p-1 text-sm hover:bg-slate-100"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {(isOwn || canModerateActiveClassChat || user?.role === 'admin') && !isEditing && (
                            <div className={`mt-1.5 flex items-center gap-3 text-[11px] ${isOwn ? 'text-cyan-100' : 'text-slate-400'}`}>
                              {isOwn && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(msg.id);
                                    setEditingText(msg.content);
                                  }}
                                  className="inline-flex items-center gap-1 hover:underline"
                                >
                                  <Edit3 className="h-3 w-3" /> Edit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="inline-flex items-center gap-1 hover:underline"
                              >
                                <Trash2 className="h-3 w-3" /> Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 bg-white p-3">
                <input
                  value={inputText}
                  onChange={(event) => setInputText(event.target.value)}
                  maxLength={2000}
                  placeholder="Tulis pesan..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#1D4ED8]"
                />
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowInputEmoji((prev) => !prev)}
                    className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg hover:bg-slate-100"
                    title="Sisipkan emoji"
                  >
                    😊
                  </button>
                  {showInputEmoji && (
                    <div className="absolute right-0 bottom-12 z-30 grid w-56 grid-cols-5 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                      {['👍', '❤️', '😂', '👏', '🔥', '🤔', '🎉', '🙌', '😊', '😎', '😢', '😮', '🙏', '💯', '✅', '❓', '💡', '📚', '✨', '👌'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setInputText((prev) => `${prev}${emoji}`);
                            setShowInputEmoji(false);
                          }}
                          className="rounded-lg p-1.5 text-lg hover:bg-slate-100"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#131B9C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{sending ? 'Mengirim...' : 'Kirim'}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
