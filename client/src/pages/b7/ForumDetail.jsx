import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Edit3,
  Lock,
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
  getForumActivity,
  getForumPosts,
  revokeClassModerator,
  toggleForumPostReaction,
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
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const classId = searchParams.get('classId') || '';
  const courseId = searchParams.get('courseId') || '';
  const subjectId = searchParams.get('subjectId') || '';
  const { user, token } = useAuth();
  const [forum, setForum] = useState(null);
  const [posts, setPosts] = useState([]);
  const returnParams = new URLSearchParams();
  const returnClassId = classId || forum?.classId || '';
  const returnCourseId = courseId || forum?.courseId || '';
  if (returnClassId) returnParams.set('classId', returnClassId);
  if (returnCourseId) returnParams.set('courseId', returnCourseId);
  if (subjectId) returnParams.set('subjectId', subjectId);
  const requestedReturnTo = location.state?.returnTo || searchParams.get('returnTo');
  const scopedForumListUrl = `/b7/forum${returnParams.size ? `?${returnParams.toString()}` : ''}`;
  const forumListUrl = requestedReturnTo?.startsWith('/') && !requestedReturnTo.startsWith('//')
    ? requestedReturnTo
    : scopedForumListUrl;
  const [replyTarget, setReplyTarget] = useState(null);
  const [content, setContent] = useState('');
  const [editingPostId, setEditingPostId] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [error, setError] = useState('');

  const isTeacherOrAdmin = ['admin', 'teacher'].includes(user?.role);
  const canModerate = isTeacherOrAdmin || Boolean(forum?.canModerate);
  const canManageModerators = isTeacherOrAdmin && Boolean(forum?.classId);

  const [showModerators, setShowModerators] = useState(false);
  const [moderators, setModerators] = useState([]);
  const [loadingMods, setLoadingMods] = useState(false);
  const [modError, setModError] = useState('');
  const [togglingModId, setTogglingModId] = useState('');

  const [showActivity, setShowActivity] = useState(false);
  const [activityData, setActivityData] = useState(null);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityError, setActivityError] = useState('');

  const [timerMinutes, setTimerMinutes] = useState('15');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [showEditTopic, setShowEditTopic] = useState(false);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicDescription, setEditTopicDescription] = useState('');
  const [savingTopic, setSavingTopic] = useState(false);
  const [editTopicError, setEditTopicError] = useState('');
  const [openReactionPostId, setOpenReactionPostId] = useState('');
  const [showInputEmoji, setShowInputEmoji] = useState(false);

  useEffect(() => {
    if (!forum?.discussionEndsAt || forum?.isPaused || forum?.status === 'closed') {
      return undefined;
    }
    const timerId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timerId);
  }, [forum?.discussionEndsAt, forum?.isPaused, forum?.status]);

  const countdownSeconds = !forum || forum.status === 'closed'
    ? null
    : forum.isPaused
      ? (forum.remainingSeconds ?? null)
      : forum.discussionEndsAt
        ? Math.max(0, Math.ceil((new Date(forum.discussionEndsAt).getTime() - nowMs) / 1000))
        : null;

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
      if (String(updated.id) === String(forumId)) {
        setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
      }
    };
    const onForumDeleted = ({ id }) => {
      if (String(id) === String(forumId)) navigate(forumListUrl, { replace: true });
    };
    const onSocketError = ({ message }) => setError(message || 'Koneksi Forum terputus.');

    socket.on('connect', join);
    socket.on('forum:post-created', onPostCreated);
    socket.on('forum:post-updated', onPostUpdated);
    const onPostReacted = ({ postId, reactions }) => {
      setPosts((current) => current.map((item) => {
        if (String(item.id) !== String(postId)) return item;
        const normalized = (reactions || []).map((r) => ({
          ...r,
          reactedByMe: Array.isArray(r.userIds) ? r.userIds.includes(String(user?.id)) : Boolean(r.reactedByMe),
        }));
        return { ...item, reactions: normalized };
      }));
    };

    socket.on('forum:post-deleted', onPostDeleted);
    socket.on('forum:post-reacted', onPostReacted);
    socket.on('forum:updated', onForumUpdated);
    socket.on('forum:deleted', onForumDeleted);
    socket.on('forum:error', onSocketError);

    return () => {
      socket.emit('forum:leave', { forumId });
      socket.off('connect', join);
      socket.off('forum:post-created', onPostCreated);
      socket.off('forum:post-updated', onPostUpdated);
      socket.off('forum:post-deleted', onPostDeleted);
      socket.off('forum:post-reacted', onPostReacted);
      socket.off('forum:updated', onForumUpdated);
      socket.off('forum:deleted', onForumDeleted);
      socket.off('forum:error', onSocketError);
      socket.disconnect();
    };
  }, [token, forumId, navigate, user?.id, forumListUrl]);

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
      setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
    } catch (err) {
      setError(err.message || 'Gagal mengubah status forum.');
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
      setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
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
      setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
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
      navigate(forumListUrl, { replace: true });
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
          onClick={() => navigate(forumListUrl)}
          className="text-sm font-semibold text-[#131B9C] hover:underline"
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
          to={forumListUrl}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#131B9C] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Daftar forum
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
              <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#131B9C]">
                {forum.subjectName}
              </span>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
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
              {countdownSeconds !== null && forum.status !== 'closed' && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  forum.isPaused
                    ? 'bg-sky-50 text-sky-700'
                    : countdownSeconds === 0
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-indigo-50 text-indigo-800'
                }`}>
                  <Clock className="h-3 w-3" />
                  {String(Math.floor(countdownSeconds / 60)).padStart(2, '0')}:
                  {String(countdownSeconds % 60).padStart(2, '0')}
                  {forum.isPaused ? ' (Dijeda)' : countdownSeconds === 0 ? ' (Waktu Habis)' : ''}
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
              <button
                type="button"
                disabled={moderating}
                onClick={() => {
                  setEditTopicTitle(forum.title || '');
                  setEditTopicDescription(forum.description || '');
                  setEditTopicError('');
                  setShowEditTopic(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Edit Topik</span>
              </button>
              {canManageModerators && (
                <>
                  <button
                    type="button"
                    disabled={moderating}
                    onClick={async () => {
                      setShowActivity(true);
                      setLoadingActivity(true);
                      setActivityError('');
                      try {
                        const res = await getForumActivity(forum.id);
                        setActivityData(res?.data || res || null);
                      } catch (err) {
                        setActivityError(err.message || 'Gagal memuat rekap keaktifan siswa.');
                      } finally {
                        setLoadingActivity(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>Rekap Keaktifan</span>
                  </button>

                  <button
                    type="button"
                    disabled={moderating}
                    onClick={async () => {
                      setShowModerators(true);
                      setLoadingMods(true);
                      setModError('');
                      try {
                        const res = await getClassModerators(forum.classId);
                        setModerators(Array.isArray(res) ? res : (res?.data || []));
                      } catch (err) {
                        setModError(err.message || 'Gagal memuat daftar siswa.');
                      } finally {
                        setLoadingMods(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Shield className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>Kelola Moderator</span>
                  </button>
                </>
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

              {isTeacherOrAdmin && (
                <button
                  type="button"
                  disabled={moderating}
                  onClick={handleDeleteForum}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              )}

              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(e.target.value)}
                  className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-0.5 text-center text-xs font-semibold text-slate-800 outline-none focus:border-[#1D4ED8]"
                />
                <span className="text-[11px] text-slate-500">menit</span>
                <button
                  type="button"
                  disabled={moderating}
                  onClick={async () => {
                    const mins = Number(timerMinutes);
                    if (!Number.isFinite(mins) || mins < 1) return;
                    setModerating(true);
                    setError('');
                    try {
                      const updated = await updateForum(forum.id, { durationMinutes: mins });
                      setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
                    } catch (err) {
                      setError(err.message || 'Gagal mengatur timer diskusi.');
                    } finally {
                      setModerating(false);
                    }
                  }}
                  className="rounded-lg bg-[#131B9C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50"
                >
                  Set Timer
                </button>
                {(forum.discussionEndsAt || forum.remainingSeconds != null) && (
                  <button
                    type="button"
                    disabled={moderating}
                    onClick={async () => {
                      setModerating(true);
                      setError('');
                      try {
                        const updated = await updateForum(forum.id, { durationMinutes: 0 });
                        setForum((prev) => ({ ...updated, canModerate: prev?.canModerate, isClassModerator: prev?.isClassModerator }));
                      } catch (err) {
                        setError(err.message || 'Gagal mereset timer diskusi.');
                      } finally {
                        setModerating(false);
                      }
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </article>

      <section className="space-y-3" aria-label="Posting forum">
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
          Percakapan
          <span className="text-sm font-medium text-slate-400">({posts.length})</span>
        </h2>

        <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4" aria-live="polite">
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
              <article
                key={post.id}
                className={`w-fit max-w-[85%] rounded-2xl border bg-white p-4 shadow-xs sm:max-w-[75%] ${
                  isOwner ? 'ml-auto border-indigo-100' : 'mr-auto border-sky-100'
                }`}
              >
                {parent && (
                  <p className="mb-2 border-l-2 border-[#1D4ED8] pl-2.5 text-xs text-slate-500">
                    Membalas <span className="font-semibold text-slate-700">{parent.senderName}</span>: {parent.content}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
                  <time className="text-xs text-slate-400">
                    {formatTime(post.createdAt)}
                    {post.updatedAt ? ' (diedit)' : ''}
                  </time>
                  <p className="text-sm font-bold text-slate-800">{post.senderName}</p>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-[#131B9C]">
                    {roleLabel(post.senderRole)}
                  </span>
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={editingContent}
                      onChange={(event) => setEditingContent(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base leading-6 outline-none focus:border-[#1D4ED8]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={sending || !editingContent.trim()}
                        onClick={() => handleSaveEditPost(post.id)}
                        className="rounded-lg bg-[#131B9C] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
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
                  <p className={`mt-3 max-w-full whitespace-pre-wrap break-words text-base leading-7 text-slate-800 ${
                    isOwner
                      ? 'ml-auto text-right'
                      : 'text-left'
                  }`}>
                    {post.content}
                  </p>
                )}

                <div className={`mt-2.5 flex flex-wrap items-center gap-1.5 ${isOwner ? 'justify-end' : 'justify-start'}`}>
                  {(post.reactions || []).map((r) => (
                    <button
                      key={r.emoji}
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await toggleForumPostReaction(forum.id, post.id, r.emoji);
                          setPosts((current) => current.map((item) => (
                            String(item.id) === String(post.id) ? { ...item, reactions: res.reactions || [] } : item
                          )));
                        } catch {
                          // ignore transient reaction error
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                        r.reactedByMe
                          ? 'border-[#1D4ED8] bg-indigo-50 text-[#131B9C] font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{r.emoji}</span>
                      <span>{r.count}</span>
                    </button>
                  ))}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenReactionPostId((prev) => (prev === post.id ? '' : post.id))}
                      className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-50"
                      title="Tambah reaction"
                    >
                      😊+
                    </button>
                    {openReactionPostId === post.id && (
                      <div className="absolute left-0 bottom-7 z-20 grid w-48 grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        {['👍', '❤️', '😂', '👏', '🔥', '🤔', '🎉', '🙏', '💯', '😮', '😢', '👌'].map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={async () => {
                              setOpenReactionPostId('');
                              try {
                                const res = await toggleForumPostReaction(forum.id, post.id, emoji);
                                setPosts((current) => current.map((item) => (
                                  String(item.id) === String(post.id) ? { ...item, reactions: res.reactions || [] } : item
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

                <div className={`mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2 ${isOwner ? 'justify-end' : 'justify-start'}`}>
                  {forum.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => setReplyTarget(post)}
                      className="text-xs font-semibold text-[#131B9C] hover:underline"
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

                  {(isOwner || isTeacherOrAdmin) && (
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
        </div>
      </section>

      <div className="sticky bottom-3 z-20 mt-auto bg-white/95 pb-2 pt-2 backdrop-blur">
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
        <form onSubmit={handleSend} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
          {replyTarget && (
            <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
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
              id="forum-message-input"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter'
                  && !event.shiftKey
                  && !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  if (!sending && content.trim()) event.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={2000}
              rows={2}
              placeholder="Tulis tanggapan atau pertanyaan Anda..."
              className="h-16 min-h-16 max-h-24 flex-1 resize-none overflow-y-auto rounded-xl border border-slate-200 px-3 py-2.5 text-base leading-6 outline-none focus:border-[#1D4ED8]"
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowInputEmoji((prev) => !prev)}
                className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg hover:bg-slate-100"
                title="Sisipkan emoji"
              >
                😊
              </button>
              {showInputEmoji && (
                <div className="absolute right-0 bottom-14 z-30 grid w-56 grid-cols-5 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  {['👍', '❤️', '😂', '👏', '🔥', '🤔', '🎉', '🙌', '😊', '😎', '😢', '😮', '🙏', '💯', '✅', '❓', '💡', '📚', '✨', '👌'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setContent((prev) => `${prev}${emoji}`);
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
              disabled={sending || !content.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#131B9C] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{sending ? 'Mengirim...' : 'Kirim'}</span>
            </button>
          </div>
        </form>
        )}
      </div>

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
                          : 'bg-[#131B9C] text-white hover:bg-[#0D1278]'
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

      {showActivity && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setShowActivity(false); }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Rekap Keaktifan Siswa</h2>
                <p className="text-xs text-slate-500">Statistik bertanya, menjawab, dan keaktifan siswa pada topik diskusi ini.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowActivity(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activityError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {activityError}
              </div>
            )}

            {loadingActivity ? (
              <p className="py-8 text-center text-sm text-slate-500">Memuat rekap keaktifan...</p>
            ) : activityData ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Total Siswa</p>
                    <p className="text-lg font-bold text-slate-900">{activityData.summary?.totalStudents ?? 0}</p>
                  </div>
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                    <p className="text-[11px] font-medium text-indigo-700">Siswa Berpartisipasi</p>
                    <p className="text-lg font-bold text-indigo-900">
                      {activityData.summary?.participatedCount ?? 0}
                      <span className="ml-1.5 text-xs font-semibold text-indigo-700">
                        ({activityData.summary?.participationPercentage ?? 0}%)
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                    <p className="text-[11px] font-medium text-sky-700">Total Kontribusi</p>
                    <p className="text-lg font-bold text-sky-900">{activityData.summary?.totalStudentPosts ?? 0}</p>
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                  {activityData.students?.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">Belum ada siswa terdaftar di kelas ini.</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Siswa</th>
                          <th className="px-3 py-2.5 font-semibold text-center">Bertanya / Komentar</th>
                          <th className="px-3 py-2.5 font-semibold text-center">Menjawab / Balasan</th>
                          <th className="px-3 py-2.5 font-semibold text-center">Total</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Keaktifan (%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activityData.students.map((st) => {
                          const pct = st.activityPercentage ?? 0;
                          return (
                            <tr key={st.userId} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5">
                                <p className="font-semibold text-slate-900">{st.name}</p>
                                {st.nis && <p className="text-[11px] text-slate-500">NIS: {st.nis}</p>}
                              </td>
                              <td className="px-3 py-2.5 text-center font-medium text-slate-700">{st.questionsCount}</td>
                              <td className="px-3 py-2.5 text-center font-medium text-slate-700">{st.answersCount}</td>
                              <td className="px-3 py-2.5 text-center font-bold text-slate-900">{st.totalPosts}</td>
                              <td className="px-3 py-2.5 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                                    <div
                                      className={`h-full rounded-full ${
                                        pct >= 75
                                          ? 'bg-emerald-500'
                                          : pct > 0
                                            ? 'bg-sky-500'
                                            : 'bg-slate-300'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span
                                    className={`inline-block min-w-[38px] text-right text-xs font-bold ${
                                      pct >= 75
                                        ? 'text-emerald-700'
                                        : pct > 0
                                          ? 'text-sky-700'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    {pct}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {showEditTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setShowEditTopic(false); }}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (!editTopicTitle.trim()) {
                setEditTopicError('Judul topik wajib diisi.');
                return;
              }
              setSavingTopic(true);
              setEditTopicError('');
              try {
                const updated = await updateForum(forum.id, {
                  title: editTopicTitle.trim(),
                  description: editTopicDescription.trim(),
                });
                setForum((prev) => ({
                  ...updated,
                  canModerate: prev?.canModerate,
                  isClassModerator: prev?.isClassModerator,
                }));
                setShowEditTopic(false);
              } catch (err) {
                setEditTopicError(err.message || 'Gagal memperbarui topik diskusi.');
              } finally {
                setSavingTopic(false);
              }
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Edit Topik Diskusi</h2>
              <button
                type="button"
                onClick={() => setShowEditTopic(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editTopicError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {editTopicError}
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-700">
              Judul Topik
              <input
                type="text"
                maxLength={180}
                value={editTopicTitle}
                onChange={(e) => setEditTopicTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
                required
              />
            </label>

            <label className="block text-xs font-semibold text-slate-700">
              Pengantar / Deskripsi
              <textarea
                rows={4}
                maxLength={5000}
                value={editTopicDescription}
                onChange={(e) => setEditTopicDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowEditTopic(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingTopic}
                className="rounded-xl bg-[#131B9C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50"
              >
                {savingTopic ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
