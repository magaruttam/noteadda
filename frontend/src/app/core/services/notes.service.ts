import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  CategoryApiResponse,
  NoteApiResponse,
  NoteCreatePayload,
  NoteFileResponse,
  NoteImageResponse,
  NoteReviewApiResponse,
  NoteReviewCreatePayload,
  NoteUpdatePayload,
  NotesListParams,
} from '../models/note.model';
import { Note } from '../../features/marketplace/models/marketplace.model';

const CATEGORY_ID_TO_SLUG: Record<number, string> = {
  1: 'csit',
  2: 'engineering',
  3: 'management',
  4: 'medical',
  5: 'science',
  6: 'humanities',
  7: 'law',
};

const CATEGORY_SLUG_TO_ID: Record<string, number> = Object.fromEntries(
  Object.entries(CATEGORY_ID_TO_SLUG).map(([id, slug]) => [slug, Number(id)]),
);

const COVER_COLORS = ['indigo', 'emerald', 'blue', 'slate', 'amber', 'rose', 'violet', 'cyan'];

@Injectable({ providedIn: 'root' })
export class NotesService {
  private readonly http = inject(HttpClient);
  private readonly notesUrl = `${API_CONFIG.baseUrl}/notes`;
  private readonly categoriesUrl = `${API_CONFIG.baseUrl}/categories`;

  listCategories(activeOnly = true): Observable<CategoryApiResponse[]> {
    const params = new HttpParams().set('active_only', String(activeOnly));
    return this.http.get<CategoryApiResponse[]>(`${this.categoriesUrl}/`, { params });
  }

  listNotes(params?: NotesListParams): Observable<NoteApiResponse[]> {
    let httpParams = new HttpParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
          httpParams = httpParams.set(key, String(value));
        }
      }
    }
    return this.http.get<NoteApiResponse[]>(`${this.notesUrl}/`, { params: httpParams });
  }

  getNote(noteId: number): Observable<NoteApiResponse> {
    return this.http.get<NoteApiResponse>(`${this.notesUrl}/${noteId}`);
  }

  createNote(payload: NoteCreatePayload): Observable<NoteApiResponse> {
    return this.http.post<NoteApiResponse>(`${this.notesUrl}/`, payload);
  }

  updateNote(noteId: number, payload: NoteUpdatePayload): Observable<NoteApiResponse> {
    return this.http.patch<NoteApiResponse>(`${this.notesUrl}/${noteId}`, payload);
  }

  deleteNote(noteId: number): Observable<void> {
    return this.http.delete<void>(`${this.notesUrl}/${noteId}`);
  }

  uploadNoteImage(
    noteId: number,
    file: File,
    altText?: string,
    sortOrder?: number,
  ): Observable<NoteImageResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (altText?.trim()) {
      formData.append('alt_text', altText.trim());
    }
    if (sortOrder !== undefined) {
      formData.append('sort_order', String(sortOrder));
    }
    return this.http.post<NoteImageResponse>(`${this.notesUrl}/${noteId}/images`, formData);
  }

  reorderNoteImages(noteId: number, imageIds: number[]): Observable<NoteImageResponse[]> {
    return this.http.put<NoteImageResponse[]>(`${this.notesUrl}/${noteId}/images/reorder`, {
      image_ids: imageIds,
    });
  }

  deleteNoteImage(noteId: number, imageId: number): Observable<void> {
    return this.http.delete<void>(`${this.notesUrl}/${noteId}/images/${imageId}`);
  }

  uploadNoteFile(
    noteId: number,
    file: File,
    isPrimary = true,
    examYear?: number | null,
    fileName?: string | null,
    semester?: string | null,
    subjectCode?: string | null,
  ): Observable<NoteFileResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('is_primary', String(isPrimary));
    if (examYear !== undefined && examYear !== null) {
      formData.append('exam_year', String(examYear));
    }
    if (fileName?.trim()) {
      formData.append('file_name', fileName.trim());
    }
    if (semester?.trim()) {
      formData.append('semester', semester.trim());
    }
    if (subjectCode?.trim()) {
      formData.append('subject_code', subjectCode.trim());
    }
    return this.http.post<NoteFileResponse>(`${this.notesUrl}/${noteId}/files`, formData);
  }

  updateNoteFile(
    noteId: number,
    fileId: number,
    examYear: number | null,
    fileName?: string | null,
    semester?: string | null,
    subjectCode?: string | null,
  ): Observable<NoteFileResponse> {
    return this.http.patch<NoteFileResponse>(`${this.notesUrl}/${noteId}/files/${fileId}`, {
      exam_year: examYear,
      semester: semester?.trim() || null,
      subject_code: subjectCode?.trim() || null,
      ...(fileName?.trim() ? { file_name: fileName.trim() } : {}),
    });
  }

  deleteNoteFile(noteId: number, fileId: number): Observable<void> {
    return this.http.delete<void>(`${this.notesUrl}/${noteId}/files/${fileId}`);
  }

  listReviews(noteId: number): Observable<NoteReviewApiResponse[]> {
    return this.http.get<NoteReviewApiResponse[]>(`${this.notesUrl}/${noteId}/reviews`);
  }

  submitReview(noteId: number, payload: NoteReviewCreatePayload): Observable<NoteReviewApiResponse> {
    return this.http.post<NoteReviewApiResponse>(`${this.notesUrl}/${noteId}/reviews`, payload);
  }

  listFavorites(): Observable<NoteApiResponse[]> {
    return this.http.get<NoteApiResponse[]>(`${this.notesUrl}/favorites`);
  }

  addFavorite(noteId: number): Observable<void> {
    return this.http.post<void>(`${this.notesUrl}/${noteId}/favorite`, {});
  }

  removeFavorite(noteId: number): Observable<void> {
    return this.http.delete<void>(`${this.notesUrl}/${noteId}/favorite`);
  }

  clearFavorites(): Observable<void> {
    return this.http.delete<void>(`${this.notesUrl}/favorites`);
  }

  getCategoryIdFromSlug(slug: string): number {
    return CATEGORY_SLUG_TO_ID[slug] ?? 1;
  }

  getCategorySlugFromId(categoryId: number): string {
    return CATEGORY_ID_TO_SLUG[categoryId] ?? 'csit';
  }

  mapApiNoteToMarketplaceNote(
    apiNote: NoteApiResponse,
    currentUserId?: number,
    categorySlugById?: Record<number, string>,
  ): Note {
    const isOwner = currentUserId !== undefined && apiNote.seller_id === currentUserId;
    return {
      id: String(apiNote.id),
      title: apiNote.title,
      course: apiNote.course_id ? `Course #${apiNote.course_id}` : 'Study Notes',
      semester: apiNote.semester || 'All Semesters',
      university:
        apiNote.institution_name ||
        (apiNote.institution_id ? `Institute #${apiNote.institution_id}` : 'NoteAdda'),
      seller:
        apiNote.seller?.username ||
        apiNote.seller?.full_name ||
        (isOwner ? 'You' : `Seller #${apiNote.seller_id}`),
      category: categorySlugById?.[apiNote.category_id] ?? this.getCategorySlugFromId(apiNote.category_id),
      noteType: apiNote.note_type ?? 'study_note',
      examYear: apiNote.exam_year,
      subjectCode: apiNote.subject_code,
      pages: apiNote.pages,
      price: apiNote.price,
      originalPrice: apiNote.original_price ?? undefined,
      rating: Number(apiNote.rating) || 0,
      reviews: apiNote.reviews_count,
      downloads: apiNote.downloads_count,
      color: COVER_COLORS[apiNote.id % COVER_COLORS.length],
      coverImageUrl: apiNote.images?.[0]?.image_url,
      badge:
        apiNote.status !== 'published'
          ? apiNote.status.toUpperCase()
          : apiNote.note_type === 'past_question'
            ? apiNote.exam_year
              ? `Past Paper • ${apiNote.exam_year}`
              : 'Past Paper'
            : undefined,
      summary: apiNote.summary,
    };
  }
}
