import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ExamPaperApiResponse, ExamSemesterApiResponse } from '../../../../core/models/exam.model';
import { ExamsService } from '../../../../core/services/exams.service';

@Component({
  selector: 'app-exam-paper-form-modal',
  standalone: true,
  imports: [HlmButtonImports, HlmCardImports, HlmInput, HlmLabel],
  templateUrl: './exam-paper-form-modal.html',
})
export class ExamPaperFormModalComponent implements OnChanges {
  private readonly examsService = inject(ExamsService);

  @Input() open = false;
  @Input() semesters: ExamSemesterApiResponse[] = [];
  @Input() defaultSemesterId: number | null = null;
  @Input() defaultYear: number | null = null;
  @Input() editingPaper: ExamPaperApiResponse | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<ExamPaperApiResponse>();

  readonly semesterId = signal<number>(0);
  readonly examYear = signal<string>('2083');
  readonly subjectCode = signal<string>('');
  readonly subjectName = signal<string>('');
  readonly selectedFile = signal<File | null>(null);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']?.currentValue === true || changes['editingPaper'] || changes['semesters']) {
      this.resetFromInputs();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile.set(file);
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    const parsedYear = Number(this.examYear().trim());
    const code = this.subjectCode().trim();
    const name = this.subjectName().trim();
    const semId = this.semesterId();
    const file = this.selectedFile();

    if (!semId) {
      this.errorMessage.set('Please select a semester.');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2200) {
      this.errorMessage.set('Please enter a valid exam year (e.g. 2083).');
      return;
    }
    if (!code) {
      this.errorMessage.set('Subject code is required.');
      return;
    }
    if (!name) {
      this.errorMessage.set('Subject name is required.');
      return;
    }
    if (!this.editingPaper && !file) {
      this.errorMessage.set('Please choose a PDF or document file to upload.');
      return;
    }

    this.submitting.set(true);

    const request$ = this.editingPaper
      ? this.examsService.updatePaper(this.editingPaper.id, {
          semesterId: semId,
          examYear: parsedYear,
          subjectCode: code,
          subjectName: name,
          file,
        })
      : this.examsService.createPaper({
          semesterId: semId,
          examYear: parsedYear,
          subjectCode: code,
          subjectName: name,
          file: file as File,
        });

    request$.subscribe({
      next: (paper) => {
        this.submitting.set(false);
        this.saved.emit(paper);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        if (err.status === 401) {
          this.errorMessage.set('Please log in first to add or update exam papers.');
          return;
        }
        const detail = typeof err.error?.detail === 'string' ? err.error.detail : null;
        this.errorMessage.set(detail || 'Failed to save exam paper. Please try again.');
      },
    });
  }

  onClose(): void {
    if (this.submitting()) return;
    this.closed.emit();
  }

  private resetFromInputs(): void {
    this.errorMessage.set(null);
    this.selectedFile.set(null);

    if (this.editingPaper) {
      this.semesterId.set(this.editingPaper.semester_id);
      this.examYear.set(String(this.editingPaper.exam_year));
      this.subjectCode.set(this.editingPaper.subject_code);
      this.subjectName.set(this.editingPaper.subject_name);
      return;
    }

    const fallbackSemesterId = this.defaultSemesterId ?? this.semesters[0]?.id ?? 0;
    this.semesterId.set(fallbackSemesterId);
    this.examYear.set(String(this.defaultYear ?? 2083));
    this.subjectCode.set('');
    this.subjectName.set('');
  }
}
