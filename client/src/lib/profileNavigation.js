const PROFILE_PATHS = new Set(['/profil', '/profil-siswa', '/ortu/akun']);

export function profileReturnState(location) {
  if (PROFILE_PATHS.has(location.pathname)) {
    return { profileReturnTo: location.state?.profileReturnTo || null };
  }

  return {
    profileReturnTo: {
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
      state: location.state,
    },
  };
}

export function profileReturnTarget(state) {
  const target = state?.profileReturnTo;
  if (!target || typeof target.pathname !== 'string'
    || !target.pathname.startsWith('/') || target.pathname.startsWith('//')
    || PROFILE_PATHS.has(target.pathname)) return null;

  return target;
}

export function returnFromProfile(navigate, state, fallback) {
  const target = profileReturnTarget(state);
  if (target) {
    navigate({ pathname: target.pathname, search: target.search || '', hash: target.hash || '' }, {
      state: target.state ?? null,
      replace: true,
    });
  } else if (typeof fallback === 'function') {
    fallback();
  } else {
    navigate(fallback, { replace: true });
  }
}
