import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Lock,
  MessageCircle,
  MessageSquare,
  PauseCircle,
  Pin,
  PlayCircle,
  Send,
  Shield,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  assignClassModerator,
  createForumPost,
  deleteForum,
  deleteForumPost,
  getClassModerators,
  getForum,
  getForumPosts,
  revokeClassModerator,
  updateForum,
  updateForumPost,
} from '../../services/b7/b7-api';
import { connectB7Socket } from '../../services/b7/b7-socket';

const formatTime = (value) => (value
  ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  : '');

const roleLabel = (role) => ({
  admin: 'Admin',
  teacher: 'Guru',
  student: 'Siswa',
  parent: 'Orang Tua',
}[role] || role || '');

export default function ForumDetail() {
  const { topicId: forumId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const [forum, setForum] = useState(null);
  const [posts, setPosts] = useState([]);
  const [replyTarget, setReplyTarget] = useState(null);
  const [content, setContent] = useState('');
  const [editingPostId, setEditingPostId] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [error, setError] = useState('');

  const canModerate = ['admin', 'teacher'].includes(user?.role) || Boolean(forum?.canModerate);
  const canManageModerators = ['admin', 'teacher'].includes(user?.role) && Boolean(forum?.classId);

  const [showModerators, setShowModerators] = useState(false);
  const [moderators, setModerators] = useState([]);
  const [loadingMods, setLoadingMods] = useState(false);
  const [modError, setModError] = useState('');
  const [togglingModId, setTogglingModId] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getForum(forumId), getForumPosts(forumId)])
      .then(([forumData, postData]) => {
        if (!active) return;
        setForum(forumData);
        setPosts(Array.isArray(postData) ? postData : []);
        setError('');
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Gagal memuat Forum.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [forumId]);

  useEffect(() => {
    if (!token || !forumId) return undefined;
    const socket = connectB7Socket(token);
    const join = () => socket.emit('forum:join', { forumId });

    const onPostCreated = (post) => {
      if (String(post.forumId) === String(forumId)) {
        setPosts((current) => (current.some((item) => item.id === post.id) ? current : [...current, post]));
      }
    };
    const onPostUpdated = (post) => {
      if (String(post.forumId) === String(forumId)) {
        setPosts((current) => current.map((item) => (item.id === post.id ? post : item)));
      }
    };
    const onPostDeleted = ({ id }) => {
      setPosts((current) => current
        .filter((item) => item.id !== id)
        .map((item) => (item.parentPostId === id ? { ...item, parentPostId: null } : item)));
    };
    const onForumUpdated = (updated) => {
      if (String(updated.id) === String(forumId)) setForum(updated);
    };
    const onForumDeleted = ({ id }) => {
      if (String(id) === String(forumId)) navigate('/b7/forum', { replace: true });
    };
    const onSocketError = ({ message }) => setError(message || 'Koneksi Forum terputus.');

    socket.on('connect', join);
    socket.on('forum:post-created', onPostCreated);
    socket.on('forum:post-updated', onPostUpdated);
    socket.on('forum:post-deleted', onPostDeleted);
    socket.on('forum:updated', onForumUpdated);
    socket.on('forum:deleted', onForumDeleted);
    socket.on('forum:error', onSocketError);

    return () => {
      socket.emit('forum:leave', { forumId });
      socket.off('connect', join);
      socket.off('forum:post-created', onPostCreated);
      socket.off('forum:post-updated', onPostUpdated);
      socket.off('forum:post-deleted', onPostDeleted);
      socket.off('forum:updated', onForumUpdated);
      socket.off('forum:deleted', onForumDeleted);
      socket.off('forum:error', onSocketError);
      socket.disconnect();
    };
  }, [token, forumId, navigate]);

  const handleSend = async (event) => {
    event.preventDefault();
    if (!content.trim() || forum?.status === 'closed') return;
    setSending(true);
    setError('');
    try {
      const saved = await createForumPost(forumId, {
        content: content.trim(),
        parentPostId: replyTarget?.id || null,
      });
      setPosts((current) => (current.some((post) => post.id === saved.id) ? current : [...current, saved]));
      setContent('');
      setReplyTarget(null);
    } catch (requestError) {
      setError(requestError.message || 'Gagal mengirim posting.');
    } finally {
      setSending(false);
    }
  };

  const handleSaveEditPost = async (postId) => {
    if (!editingContent.trim()) return;
    setSending(true);
    setError('');
    try {
      const updated = await updateForumPost(forumId, postId, { content: editingContent.trim() });
      setPosts((current) => current.map((item) => (item.id === postId ? updated : item)));
      setEditingPostId('');
      setEditingContent('');
    } catch (err) {
      setError(err.message || 'Gagal memperbarui posting.');
    } finally {
      setSending(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Hapus postingan ini dari forum?')) return;
    setError('');
    try {
      await deleteForumPost(forumId, postId);
      setPosts((current) => current
        .filter((item) => item.id !== postId)
        .map((item) => (item.parentPostId === postId ? { ...item, parentPostId: null } : item)));
    } catch (err) {
      setError(err.message || 'Gagal menghapus posting.');
    }
  };

  const handleToggleStatus = async () => {
    if (!forum) return;
    setModerating(true);
    setError('');
    try {
      const nextStatus = forum.status === 'closed' ? 'open' : 'closed';
      const updated = await updateForum(forum.id, { status: nextStatus });
      setForum(updated);
    } catch (err) {
      setError(err.message || 'Gagal mengubah status forum.');
    } finally {
      setModerating(false);
    }
  };

  const handleTogglePin = async () => {
    if (!forum) return;
    setModerating(true);
    setError('');
    try {
      const updated = await updateForum(forum.id, { isPinned: !forum.isPinned });
      setForum(updated);
    } catch (err) {
      setError(err.message || 'Gagal mengubah status pin forum.');
    } finally {
      setModerating(false);
    }
  };

  const handleToggleMute = async () => {
    if (!forum) return;
    setModerating(true);
    setError('');
    try {
      const updated = await updateForum(forum.id, { isMuted: !forum.isMuted });
      setForum(updated);
    } catch (err) {
      setError(err.message || 'Gagal mengubah status mute siswa.');
    } finally {
      setModerating(false);
    }
  };

  const handleTogglePause = async () => {
    if (!forum) return;
    setModerating(true);
    setError('');
    try {
      const updated = await updateForum(forum.id, { isPaused: !forum.isPaused, pauseUntil: null });
      setForum(updated);
    } catch (err) {
      setError(err.message || 'Gagal mengubah status jeda diskusi.');
    } finally {
      setModerating(false);
    }
  };

  const handleDeleteForum = async () => {
    if (!forum || !window.confirm('Hapus seluruh topik forum dan semua balasannya?')) return;
    setModerating(true);
    try {
      await deleteForum(forum.id);
      navigate('/b7/forum', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal menghapus forum.');
      setModerating(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 text-center text-sm text-slate-500">
        Memuat forum...
      </main>
    );
  }

  if (!forum) {
    return (
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-10">
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || 'Forum tidak ditemukan atau Anda tidak memiliki akses ke kelas ini.'}
        </div>
        <button
          type="button"
          onClick={() => navigate('/b7/forum')}
          className="text-sm font-semibold text-[#005b64] hover:underline"
        >
          Kembali ke Daftar Forum
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/b7/forum"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#005b64] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Daftar forum
        </Link>

        <Link
          to="/b7/chat"
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#005b64] hover:bg-teal-50"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>Chat Kelas / Langsung</span>
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {forum.className}
              </span>
              <span className="rounded-md bg-cyan-50 px-2.5 py-0.5 text-xs font-semibold text-[#005b64]">
                {forum.subjectName}
              </span>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                {forum.category}
              </span>
              {forum.isPinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <Pin className="h-3 w-3" /> Disematkan
                </span>
              )}
              {forum.status === 'closed' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  <Lock className="h-3 w-3" /> Ditutup
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{forum.title}</h1>
            {forum.description && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {forum.description}
              </p>
            )}
            <p className="text-xs text-slate-500">
              Dibuat oleh {forum.creatorName} ({roleLabel(forum.creatorRole)}) · {formatTime(forum.createdAt)}
            </p>
          </div>

          {canModerate && (
            <div className="flex flex-wrap items-center gap-2">
              {canManageModerators && (
                <button
                  type="button"
                  disabled={moderating}
                  onClick={async () => {
                    setShowModerators(true);
                    setLoadingMods(true);
                    setModError('');
                    try {
                      const res = await getClassModerators(forum.classId);
                      setModerators(res.data || []);
                    } catch (err) {
                      setModError(err.message || 'Gagal memuat daftar siswa.');
                    } finally {
                      setLoadingMods(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Shield className="h-3.5 w-3.5 text-[#008994]" />
                  <span>Kelola Moderator</span>
                </button>
              )}

              <button
                type="button"
                disabled={moderating}
                onClick={handleToggleMute}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                  forum.isMuted
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {forum.isMuted ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>{forum.isMuted ? 'Unmute Siswa' : 'Mute Siswa'}</span>
              </button>

              <button
                type="button"
                disabled={moderating}
                onClick={handleTogglePause}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                  forum.isPaused
                    ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {forum.isPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
                <span>{forum.isPaused ? 'Lanjutkan Diskusi' : 'Jeda Diskusi'}</span>
              </button>

              <button
                type="button"
                disabled={moderating}
                onClick={handleToggleStatus}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {forum.status === 'closed' ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <span>{forum.status === 'closed' ? 'Buka Diskusi' : 'Hentikan Diskusi'}</span>
              </button>

              <button
                type="button"
                disabled={moderating}
                onClick={handleDeleteForum}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          )}
        </div>
      </article>

      <section className="space-y-3" aria-label="Posting forum">
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <MessageSquare className="h-4 w-4 text-[#008994]" />
          Percakapan
          <span className="text-sm font-medium text-slate-400">({posts.length})</span>
        </h2>

        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada postingan. Mulai diskusi melalui kolom pesan di bawah.
          </div>
        ) : (
          posts.map((post) => {
            const parent = post.parentPostId && posts.find((item) => item.id === post.parentPostId);
            const isOwner = String(post.userId) === String(user?.id);
            const isEditing = editingPostId === post.id;

            return (
              <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                {parent && (
                  <p className="mb-2 border-l-2 border-[#008994] pl-2.5 text-xs text-slate-500">
                    Membalas <span className="font-semibold text-slate-700">{parent.senderName}</span>: {parent.content}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-800">
                    {post.senderName}
                    <span className="ml-2 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-[#005b64]">
                      {roleLabel(post.senderRole)}
                    </span>
                  </p>
                  <time className="text-xs text-slate-400">
                    {formatTime(post.createdAt)}
                    {post.updatedAt ? ' (diedit)' : ''}
                  </time>
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={editingContent}
                      onChange={(event) => setEditingContent(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#008994]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={sending || !editingContent.trim()}
                        onClick={() => handleSaveEditPost(post.id)}
                        className="rounded-lg bg-[#005b64] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId('');
                          setEditingContent('');
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                    {post.content}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2">
                  {forum.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => setReplyTarget(post)}
                      className="text-xs font-semibold text-[#005b64] hover:underline"
                    >
                      Balas
                    </button>
                  )}

                  {isOwner && !isEditing && (forum.status === 'open' || canModerate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPostId(post.id);
                        setEditingContent(post.content);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                  )}

                  {(isOwner || canModerate) && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {forum.status === 'closed' ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-center text-sm font-medium text-slate-600">
          Diskusi ini telah dihentikan oleh guru/moderator. Balasan baru tidak dapat dikirim.
        </div>
      ) : (forum.isPaused && !canModerate) ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-center text-sm font-medium text-sky-800">
          Diskusi sedang dijeda sementara oleh guru/moderator.
        </div>
      ) : (forum.isMuted && !canModerate) ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-medium text-amber-800">
          Semua siswa sedang di-mute. Hanya guru dan moderator yang dapat mengirim pesan.
        </div>
      ) : (
        <form onSubmit={handleSend} className="sticky bottom-3 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
          {replyTarget && (
            <div className="flex items-center justify-between rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-900">
              <span className="truncate">
                Membalas {replyTarget.senderName}: {replyTarget.content.slice(0, 100)}
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="ml-2 shrink-0 font-bold"
              >
                Batal
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="Tulis tanggapan atau pertanyaan Anda..."
              className="min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#008994]"
            />
            <button
              type="submit"
              disabled={sending || !content.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#005b64] px-4 py-3 text-sm font-semibold text-white hover:bg-[#00464d] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{sending ? 'Mengirim...' : 'Kirim'}</span>
            </button>
          </div>
        </form>
      )}

      {showModerators && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModerators(false); }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Kelola Moderator Murid</h2>
                <p className="text-xs text-slate-500">Pilih murid yang diberi hak moderator untuk memoderasi diskusi kelas ini.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowModerators(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {modError}
              </div>
            )}

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {loadingMods ? (
                <p className="py-6 text-center text-sm text-slate-500">Memuat daftar siswa...</p>
              ) : moderators.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Belum ada siswa terdaftar di kelas ini.</p>
              ) : (
                moderators.map((student) => (
                  <div key={student.userId} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{student.name}</p>
                      <p className="text-xs text-slate-500">{student.nis ? `NIS: ${student.nis}` : 'Siswa'}</p>
                    </div>
                    <button
                      type="button"
                      disabled={togglingModId === student.userId}
                      onClick={async () => {
                        setTogglingModId(student.userId);
                        setModError('');
                        try {
                          if (student.isModerator) {
                            await revokeClassModerator(forum.classId, student.userId);
                          } else {
                            await assignClassModerator(forum.classId, student.userId);
                          }
                          setModerators((prev) => prev.map((m) => (
                            m.userId === student.userId ? { ...m, isModerator: !student.isModerator } : m
                          )));
                        } catch (err) {
                          setModError(err.message || 'Gagal memperbarui moderator.');
                        } finally {
                          setTogglingModId('');
                        }
                      }}
                      className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                        student.isModerator
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'bg-[#005b64] text-white hover:bg-[#00464d]'
                      }`}
                    >
                      {togglingModId === student.userId
                        ? 'Menyimpan...'
                        : student.isModerator
                          ? 'Cabut Moderator'
                          : 'Jadikan Moderator'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
