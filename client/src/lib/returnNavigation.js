export function returnNavigationState(location) {
  return {
    returnTo: {
      pathname: location.pathname,
      search: location.search || '',
      hash: location.hash || '',
      state: location.state ?? null,
    },
  };
}

export function getReturnTarget(state, excludedPaths = []) {
  const target = state?.returnTo;
  if (!target || typeof target.pathname !== 'string' || !target.pathname.startsWith('/')
      || target.pathname.startsWith('//') || target.pathname.includes('\\')
      || excludedPaths.includes(target.pathname)) return null;
  return target;
}

export function navigateToReturn(navigate, state, fallback, excludedPaths = []) {
  const target = getReturnTarget(state, excludedPaths);
  if (target) {
    navigate({ pathname: target.pathname, search: target.search || '', hash: target.hash || '' }, {
      state: target.state ?? null,
      replace: true,
    });
  } else {
    navigate(fallback, { replace: true });
  }
}
