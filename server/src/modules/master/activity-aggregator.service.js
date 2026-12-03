const unavailableSources = [
  { module: 'Auth', activity: 'Login', reason: 'Tidak ada last_login atau login audit yang tersimpan.' },
  { module: 'B5', activity: 'Materi dan pengumpulan tugas', reason: 'Backend dan tabel aktivitas B5 tidak tersedia di branch ini.' },
  { module: 'B6', activity: 'Quiz dan attempt siswa', reason: 'Backend dan tabel aktivitas B6 tidak tersedia di branch ini.' },
  { module: 'B7', activity: 'Forum dan diskusi', reason: 'Backend dan tabel aktivitas B7 tidak tersedia di branch ini.' },
  { module: 'B8', activity: 'Presensi', reason: 'Backend dan tabel aktivitas B8 tidak tersedia di branch ini.' },
];

/** Return only records that can be proven by existing module event data. */
export const getActivityLogService = async ({ search = '', role = '', action = '', date = '' } = {}) => ({
  items: [],
  filters: { search, role, action, date },
  unavailableSources,
});
