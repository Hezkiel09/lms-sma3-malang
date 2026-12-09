import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Lock,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  School,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createForum,
  getClassModerators,
  getForumClasses,
  getForums,
} from '../../services/b7/b7-api';

const CATEGORY_OPTIONS = ['Penting', 'Tanya Soal', 'Materi Diskusi'];

const categoryTone = (category) => {
  if (category === 'Penting') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (category === 'Tanya Soal') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-indigo-50 text-indigo-700 border-indigo-200';
};

export default function Forum({ classId: contextClassId = '', courseId: contextCourseId = '', subjectId: contextSubjectId = '' }) {
  const location = useLocation();
  const forumBase = location.pathname.startsWith('/admin') ? '/admin/forum' : '/b7/forum';

  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState(contextClassId || '');
  const [subjectId, setSubjectId] = useState(contextSubjectId || '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [forums, setForums] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [search, setSearch] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [createClassId, setCreateClassId] = useState(contextClassId || '');
  const [createSubjectId, setCreateSubjectId] = useState(contextSubjectId || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [createModeratorId, setCreateModeratorId] = useState('');
  const [createDurationMinutes, setCreateDurationMinutes] = useState('');
  const [createStudents, setCreateStudents] = useState([]);
  const [formError, setFormError] = useState('');

  const canCreateForum = ['admin', 'teacher'].includes(user?.role);

  useEffect(() => {
    let active = true;
    getForumClasses()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setClasses(list);
        if (contextClassId) {
          setClassId(contextClassId);
          setCreateClassId(contextClassId);
        } else if (list.length > 0) {
          setClassId((current) => current || list[0].id);
          setCreateClassId((current) => current || list[0].id);
        }
        if (contextSubjectId) {
          setSubjectId(contextSubjectId);
          setCreateSubjectId(contextSubjectId);
        }
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Gagal memuat daftar kelas Forum.');
      })
      .finally(() => {
        if (active) setLoadingClasses(false);
      });
    return () => { active = false; };
  }, [contextClassId, contextSubjectId]);

  const currentQueryKey = classId
    ? `${classId}:${subjectId}:${contextCourseId}:${categoryFilter}`
    : '';

  useEffect(() => {
    let active = true;
    if (!classId) return () => { active = false; };

    getForums({
      classId,
      courseId: contextCourseId || undefined,
      subjectId: subjectId || undefined,
      category: categoryFilter || undefined,
    })
      .then((data) => {
        if (!active) return;
        setForums(Array.isArray(data) ? data : []);
        setLoadedKey(currentQueryKey);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setForums([]);
        setLoadedKey(currentQueryKey);
        setError(err.message || 'Gagal memuat forum diskusi.');
      });
    return () => { active = false; };
  }, [classId, subjectId, categoryFilter, contextCourseId, currentQueryKey]);

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.id) === String(classId)) || null,
    [classes, classId],
  );

  const createClassObj = useMemo(
    () => classes.find((item) => String(item.id) === String(createClassId)) || selectedClass || null,
    [classes, createClassId, selectedClass],
  );

  const availableSubjects = useMemo(
    () => selectedClass?.subjects || [],
    [selectedClass],
  );

  const isLoading = loadingClasses || Boolean(classId && loadedKey !== currentQueryKey);

  const filtered = useMemo(() => {
    const list = loadedKey === currentQueryKey ? forums : [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter((forum) => (
      `${forum.title} ${forum.description || ''} ${forum.creatorName} ${forum.subjectName || ''}`
        .toLowerCase()
        .includes(term)
    ));
  }, [loadedKey, currentQueryKey, forums, search]);

  useEffect(() => {
    if (!showCreate || !createClassId || !canCreateForum) return;
    let active = true;
    getClassModerators(createClassId)
      .then((res) => {
        if (!active) return;
        setCreateStudents(Array.isArray(res) ? res : (res?.data || []));
      })
      .catch(() => {
        if (active) setCreateStudents([]);
      });
    return () => { active = false; };
  }, [showCreate, createClassId, canCreateForum]);

  const openCreateModal = () => {
    setCreateClassId(contextClassId || classId || classes[0]?.id || '');
    setCreateSubjectId(contextSubjectId || subjectId || '');
    setTitle('');
    setDescription('');
    setIsPinned(false);
    setCreateModeratorId('');
    setCreateDurationMinutes('');
    setFormError('');
    setShowCreate(true);
  };

  const handleSubmitForum = async (event) => {
    event.preventDefault();
    if (!createClassId) {
      setFormError('Pilih kelas tujuan terlebih dahulu.');
      return;
    }
    if (!title.trim()) {
      setFormError('Judul forum wajib diisi.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const matchedCourse = (createClassObj?.courses || []).find(
        (c) => String(c.subjectId) === String(createSubjectId),
      );

      await createForum({
        classId: createClassId,
        subjectId: createSubjectId || null,
        courseId: contextCourseId || matchedCourse?.id || null,
        title: title.trim(),
        description: description.trim(),
        isPinned,
        moderatorUserId: createModeratorId || null,
        durationMinutes: createDurationMinutes ? Number(createDurationMinutes) : null,
      });

      setShowCreate(false);
      if (String(createClassId) !== String(classId)) {
        setClassId(createClassId);
        setSubjectId(contextSubjectId || '');
      } else {
        const refreshed = await getForums({
          classId,
          courseId: contextCourseId || undefined,
          subjectId: subjectId || undefined,
          category: categoryFilter || undefined,
        });
        setForums(Array.isArray(refreshed) ? refreshed : []);
        setLoadedKey(currentQueryKey);
      }
    } catch (err) {
      setFormError(err.message || 'Gagal membuat Forum.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
            Forum Diskusi Kelas
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Forum Diskusi
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Ruang diskusi terproteksi sesuai kelas dan mata pelajaran yang terdaftar pada akun Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/b7/chat"
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#131B9C] hover:bg-indigo-50"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Buka Chat</span>
          </Link>

          {canCreateForum && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={!classes.length}
              className="inline-flex items-center gap-2 rounded-xl bg-[#131B9C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Forum</span>
            </button>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!loadingClasses && classes.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <School className="mx-auto h-9 w-9 text-[#1D4ED8]" />
          <h2 className="mt-3 text-base font-bold text-slate-800">
            Belum ada kelas yang terhubung dengan akun Anda
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {user?.role === 'student'
              ? 'Akun Anda belum terdaftar di kelas mana pun. Hubungi Administrator sekolah untuk penempatan kelas.'
              : 'Anda belum ditugaskan sebagai wali kelas atau pengampu mata pelajaran di kelas mana pun.'}
          </p>
        </section>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="b7-forum-filters grid gap-3 md:grid-cols-[1fr_220px_220px_180px]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari judul, deskripsi, atau pembuat..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#1D4ED8]"
                />
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3">
                <School className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <select
                  value={classId}
                  disabled={Boolean(contextCourseId)}
                  onChange={(event) => {
                    setClassId(event.target.value);
                    setSubjectId('');
                  }}
                  aria-label="Pilih kelas"
                  className="w-full bg-transparent py-2.5 text-sm font-medium text-slate-700 outline-none disabled:cursor-not-allowed"
                >
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3">
                <BookOpen className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <select
                  value={subjectId}
                  disabled={Boolean(contextCourseId)}
                  onChange={(event) => setSubjectId(event.target.value)}
                  aria-label="Filter mata pelajaran"
                  className="w-full bg-transparent py-2.5 text-sm text-slate-700 outline-none disabled:cursor-not-allowed"
                >
                  <option value="">Semua Mata Pelajaran</option>
                  {availableSubjects.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                aria-label="Filter kategori"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#1D4ED8]"
              >
                <option value="">Semua Kategori</option>
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {selectedClass && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                <span>
                  Menampilkan forum untuk kelas <strong className="text-slate-700">{selectedClass.name}</strong>
                  {selectedClass.level ? ` · Tingkat ${selectedClass.level}` : ''}
                  {selectedClass.major ? ` · ${selectedClass.major}` : ''}
                </span>
                <span>{filtered.length} forum ditemukan</span>
              </div>
            )}
          </section>

          {isLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Memuat forum diskusi kelas...
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <MessageSquare className="mx-auto h-8 w-8 text-[#1D4ED8]" />
              <p className="mt-3 font-semibold text-slate-800">Belum ada forum diskusi di kelas ini</p>
              <p className="mt-1 text-sm text-slate-500">
                {canCreateForum
                  ? 'Klik tombol "Buat Forum" untuk memulai topik diskusi baru bersama siswa kelas ini.'
                  : 'Forum diskusi yang dibuat oleh guru kelas Anda akan muncul di sini.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((forum) => (
                <Link
                  key={forum.id}
                  to={`${forumBase}/${encodeURIComponent(forum.id)}`}
                  state={contextCourseId ? {
                    backToCourse: `/kelas/detail/${encodeURIComponent(contextCourseId)}?tab=forum`,
                    courseId: contextCourseId,
                    classId: contextClassId,
                    subjectId: contextSubjectId,
                  } : undefined}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {forum.className}
                      </span>
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#131B9C]">
                        {forum.subjectName}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${categoryTone(forum.category)}`}>
                        {forum.category}
                      </span>
                      {forum.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          <Pin className="h-3 w-3" /> Disematkan
                        </span>
                      )}
                      {forum.status === 'closed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          <Lock className="h-3 w-3" /> Ditutup
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">
                      {forum.title}
                    </h2>
                    {forum.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500 line-clamp-2">
                        {forum.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>
                      {forum.creatorName} · {new Date(forum.createdAt).toLocaleDateString('id-ID')}
                    </span>
                    <span className="font-semibold text-[#131B9C]">
                      {forum.postCount} balasan
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {showCreate && (
        <div
          className="b7-modal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}
        >
          <form onSubmit={handleSubmitForum} className="b7-create-forum-form w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Buat Forum Diskusi Kelas</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Hanya siswa dan guru yang terhubung ke kelas terpilih yang dapat mengakses forum ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Kelas Tujuan <span className="text-rose-500">*</span>
                <select
                  required
                  value={createClassId}
                  onChange={(event) => {
                    setCreateClassId(event.target.value);
                    setCreateSubjectId('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>{cls.name}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Mata Pelajaran (Opsional)
                <select
                  value={createSubjectId}
                  onChange={(event) => setCreateSubjectId(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">Umum Kelas</option>
                  {(createClassObj?.subjects || []).map((subj) => (
                    <option key={subj.id} value={subj.id}>{subj.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Murid Moderator (Opsional)
                <select
                  value={createModeratorId}
                  onChange={(event) => setCreateModeratorId(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">Tanpa moderator tambahan</option>
                  {createStudents.map((st) => (
                    <option key={st.userId} value={st.userId}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Timer Diskusi (Menit, Opsional)
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={createDurationMinutes}
                  onChange={(event) => setCreateDurationMinutes(event.target.value)}
                  placeholder="Contoh: 30"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
                />
              </label>
            </div>

            <div>
              <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(event) => setIsPinned(event.target.checked)}
                  className="h-4 w-4 rounded accent-[#1D4ED8]"
                />
                <span>Sematkan di atas daftar forum</span>
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Judul Forum <span className="text-rose-500">*</span>
              <input
                required
                maxLength={180}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Contoh: Diskusi Latihan Bab 2 — Turunan Fungsi"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-700">
              Pengantar / Pertanyaan Pemantik
              <textarea
                rows={3}
                maxLength={5000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Tuliskan konteks diskusi atau arahan untuk siswa..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#131B9C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D1278] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Buat Forum'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
