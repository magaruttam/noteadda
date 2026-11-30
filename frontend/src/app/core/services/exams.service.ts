import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  ExamAccessLoginApiResponse,
  ExamPaperApiResponse,
  ExamPaperSavePayload,
  ExamSemesterApiResponse,
  ExamYearSummaryApiResponse,
} from '../models/exam.model';

@Injectable({ providedIn: 'root' })
export class ExamsService {
  private readonly http = inject(HttpClient);
  private readonly examsUrl = `${API_CONFIG.baseUrl}/exams`;

  listSemesters(): Observable<ExamSemesterApiResponse[]> {
    return this.http.get<ExamSemesterApiResponse[]>(`${this.examsUrl}/semesters`);
  }

  examAccessLogin(payload: {
    email: string;
    username: string;
    dob: string;
  }): Observable<ExamAccessLoginApiResponse> {
    return this.http.post<ExamAccessLoginApiResponse>(`${this.examsUrl}/access-login`, payload);
  }

  listSemesterYears(semesterSlug: string): Observable<ExamYearSummaryApiResponse[]> {
    return this.http.get<ExamYearSummaryApiResponse[]>(
      `${this.examsUrl}/semesters/${encodeURIComponent(semesterSlug)}/years`,
    );
  }

  listPapers(filters?: {
    semesterSlug?: string;
    examYear?: number;
    search?: string;
  }): Observable<ExamPaperApiResponse[]> {
    let params = new HttpParams();
    if (filters?.semesterSlug) {
      params = params.set('semester_slug', filters.semesterSlug);
    }
    if (filters?.examYear !== undefined) {
      params = params.set('exam_year', String(filters.examYear));
    }
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    return this.http.get<ExamPaperApiResponse[]>(`${this.examsUrl}/papers`, { params });
  }

  createPaper(payload: ExamPaperSavePayload & { file: File }): Observable<ExamPaperApiResponse> {
    return this.http.post<ExamPaperApiResponse>(`${this.examsUrl}/papers`, this.toFormData(payload));
  }

  updatePaper(paperId: number, payload: ExamPaperSavePayload): Observable<ExamPaperApiResponse> {
    return this.http.put<ExamPaperApiResponse>(
      `${this.examsUrl}/papers/${paperId}`,
      this.toFormData(payload),
    );
  }

  deletePaper(paperId: number): Observable<void> {
    return this.http.delete<void>(`${this.examsUrl}/papers/${paperId}`);
  }

  private toFormData(payload: ExamPaperSavePayload): FormData {
    const formData = new FormData();
    formData.append('semester_id', String(payload.semesterId));
    formData.append('exam_year', String(payload.examYear));
    formData.append('subject_code', payload.subjectCode.trim());
    formData.append('subject_name', payload.subjectName.trim());
    if (payload.file) {
      formData.append('file', payload.file);
    }
    return formData;
  }
}
