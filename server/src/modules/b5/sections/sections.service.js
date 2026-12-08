import { supabaseAdmin as supabase, supabaseAdmin } from '../../../config/supabase.js';
import { isValidUUID } from '../../../utils/validation.js';

/**
 * Service untuk mengambil daftar Section dalam sebuah Course
 * @param {string} courseId - UUID dari Course
 * @returns {Promise<Array>} Daftar Section diurutkan berdasarkan position ascending
 */
export const getSectionsByCourseIdService = async (courseId) => {
  // 1. Periksa keberadaan Course melalui view master.course_details
  const { data: course, error: courseError } = await supabase
    .schema('master')
    .from('course_details')
    .select('id')
    .eq('id', courseId)
    .maybeSingle();

  if (courseError) {
    throw courseError;
  }

  if (!course) {
    const notFoundError = new Error('Course tidak ditemukan');
    notFoundError.statusCode = 404;
    throw notFoundError;
  }

  // 2. Ambil Section dari master.course_sections berdasarkan course_id
  const { data: sections, error: sectionsError } = await supabase
    .schema('master')
    .from('course_sections')
    .select('id, course_id, title, description, position, created_at')
    .eq('course_id', courseId)
    .order('position', { ascending: true });

  if (sectionsError) {
    throw sectionsError;
  }

  return sections || [];
};

/**
 * Service untuk membuat Section baru dalam sebuah Course
 */
export const createSectionService = async (courseId, { title, description } = {}) => {
  if (!isValidUUID(courseId)) {
    const err = new Error('ID Course tidak valid.');
    err.statusCode = 400;
    throw err;
  }

  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    const err = new Error('Judul bagian/bab wajib diisi.');
    err.statusCode = 400;
    throw err;
  }

  const { data: existingSections, error: posError } = await supabaseAdmin
    .schema('master')
    .from('course_sections')
    .select('position')
    .eq('course_id', courseId)
    .order('position', { ascending: false })
    .limit(1);

  if (posError) throw posError;

  const nextPosition =
    existingSections && existingSections.length > 0 && Number.isFinite(existingSections[0].position)
      ? existingSections[0].position + 1
      : 1;

  const { data, error } = await supabaseAdmin
    .schema('master')
    .from('course_sections')
    .insert({
      course_id: courseId,
      title: cleanTitle,
      description: description ? String(description).trim() : null,
      position: nextPosition,
    })
    .select('id, course_id, title, description, position, created_at')
    .single();

  if (error) throw error;
  return data;
};

/**
 * Service untuk memperbarui Section dalam sebuah Course
 */
export const updateSectionService = async (courseId, sectionId, { title, description, position } = {}) => {
  if (!isValidUUID(courseId) || !isValidUUID(sectionId)) {
    const err = new Error('ID Course atau Section tidak valid.');
    err.statusCode = 400;
    throw err;
  }

  const updatePayload = {};
  if (title !== undefined) {
    const cleanTitle = String(title).trim();
    if (!cleanTitle) {
      const err = new Error('Judul bagian/bab tidak boleh kosong.');
      err.statusCode = 400;
      throw err;
    }
    updatePayload.title = cleanTitle;
  }
  if (description !== undefined) {
    updatePayload.description = description ? String(description).trim() : null;
  }
  if (position !== undefined && Number.isFinite(Number(position))) {
    updatePayload.position = Number(position);
  }

  const { data, error } = await supabaseAdmin
    .schema('master')
    .from('course_sections')
    .update(updatePayload)
    .eq('id', sectionId)
    .eq('course_id', courseId)
    .select('id, course_id, title, description, position, created_at')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const err = new Error('Section tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }
  return data;
};

