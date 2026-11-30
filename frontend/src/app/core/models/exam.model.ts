import { UserMeResponse } from './auth.model';

export interface ExamAccessLoginApiResponse {
  access_token: string;
  token_type: string;
  user: UserMeResponse;
}

export interface ExamSemesterApiResponse {
  id: number;
  slug: string;
  name: string;
}

export interface ExamYearSummaryApiResponse {
  exam_year: number;
  paper_count: number;
}

export interface ExamPaperApiResponse {
  id: number;
  semester_id: number;
  exam_year: number;
  subject_code: string;
  subject_name: string;
  pdf_file_key: string;
  pdf_url: string;
  semester?: ExamSemesterApiResponse | null;
}

export interface ExamPaperSavePayload {
  semesterId: number;
  examYear: number;
  subjectCode: string;
  subjectName: string;
  file?: File | null;
}
