import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveForumSubject } from '../src/modules/b7/forum/forum-course-scope.js';

test('forum course uses its own subject when the client only supplies course ID', () => {
  assert.equal(resolveForumSubject({ subject_id: 'subject-a' }), 'subject-a');
});

test('forum course rejects a subject from a different course', () => {
  assert.throws(() => resolveForumSubject({ subject_id: 'subject-a' }, 'subject-b'), { statusCode: 400 });
});

test('forum without a course keeps the selected subject filter', () => {
  assert.equal(resolveForumSubject(null, 'subject-b'), 'subject-b');
  assert.equal(resolveForumSubject(null, null), null);
});
