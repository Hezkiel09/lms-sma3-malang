-- Run in Supabase SQL Editor before deploying the updated backend.
-- All deletions occur in one database transaction. Existing attempts prevent
-- quiz deletion through their foreign key; an error rolls back the question links.
create or replace function b6.delete_owned_quiz_transactional(p_quiz_id uuid, p_teacher_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from b6.quizzes where id = p_quiz_id and teacher_id = p_teacher_id for update;
  if not found then return false; end if;
  delete from b6.quiz_questions where quiz_id = p_quiz_id;
  delete from b6.quizzes where id = p_quiz_id and teacher_id = p_teacher_id;
  return true;
end;
$$;
revoke all on function b6.delete_owned_quiz_transactional(uuid, uuid) from public, anon, authenticated;
grant execute on function b6.delete_owned_quiz_transactional(uuid, uuid) to service_role;
notify pgrst, 'reload schema';
