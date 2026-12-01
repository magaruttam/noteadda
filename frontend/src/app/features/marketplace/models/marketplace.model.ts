import { NoteType } from '../../../core/models/note.model';

export interface Note {
  id: string;
  title: string;
  course: string;
  semester: string;
  university: string;
  seller: string;
  category: string;
  noteType?: NoteType;
  examYear?: number | null;
  subjectCode?: string | null;
  pages: number;
  price: number;
  originalPrice?: number;
  rating: number;
  reviews: number;
  downloads: number;
  color: string;
  coverImageUrl?: string;
  badge?: string;
  summary: string;
}

export interface MarketplaceCategory {
  id: string;
  label: string;
  count: string;
}
