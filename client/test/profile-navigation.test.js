import test from 'node:test';
import assert from 'node:assert/strict';
import { profileReturnState, profileReturnTarget, returnFromProfile } from '../src/lib/profileNavigation.js';

test('returns to the original page with query, hash, and navigation state', () => {
  const origin = {
    pathname: '/b6/buat-kuis',
    search: '?quizId=123',
    hash: '#soal',
    state: { quizId: '123', returnKelas: { id: 'kelas-1' } },
  };
  const state = profileReturnState(origin);
  const calls = [];
  returnFromProfile((...args) => calls.push(args), state, '/dashboard');
  assert.deepEqual(calls, [[
    { pathname: origin.pathname, search: origin.search, hash: origin.hash },
    { state: origin.state, replace: true },
  ]]);
});

test('keeps the original destination when the profile is opened again', () => {
  const state = profileReturnState({ pathname: '/b7/chat', search: '', hash: '', state: null });
  assert.deepEqual(profileReturnState({ pathname: '/profil', state }), state);
});

test('uses the fallback for direct access or invalid return paths', () => {
  assert.equal(profileReturnTarget({ profileReturnTo: { pathname: '//example.com' } }), null);
  assert.equal(profileReturnTarget({ profileReturnTo: { pathname: '/profil' } }), null);
  const calls = [];
  returnFromProfile((...args) => calls.push(args), null, '/dashboard');
  assert.deepEqual(calls, [['/dashboard', { replace: true }]]);
});
