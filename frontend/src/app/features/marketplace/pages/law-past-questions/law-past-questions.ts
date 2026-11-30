import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { ExamPaperApiResponse, ExamSemesterApiResponse } from '../../../../core/models/exam.model';
import { ExamPaperAccessService } from '../../../../core/services/exam-paper-access.service';
import { ExamsService } from '../../../../core/services/exams.service';
import { SiteFooterComponent } from '../../../../shared/components/site-footer/site-footer';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';
import { ExamPaperFormModalComponent } from './exam-paper-form-modal';

@Component({
  selector: 'app-law-past-questions',
  standalone: true,
  imports: [
    RouterLink,
    SiteHeaderComponent,
    SiteFooterComponent,
    ExamPaperFormModalComponent,
    HlmBadge,
    HlmButtonImports,
    HlmCardImports,
  ],
  templateUrl: './law-past-questions.html',
})
export class LawPastQuestionsComponent implements OnInit {
  readonly examPaperAccess = inject(ExamPaperAccessService);
  private readonly examsService = inject(ExamsService);
  private readonly router = inject(Router);

  readonly semesters = signal<ExamSemesterApiResponse[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly modalOpen = signal(false);

  ngOnInit(): void {
    this.loadSemesters();
  }

  loadSemesters(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.examsService.listSemesters().subscribe({
      next: (rows) => {
        this.semesters.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load semesters from the server.');
        this.loading.set(false);
      },
    });
  }

  onPaperSaved(paper: ExamPaperApiResponse): void {
    this.modalOpen.set(false);
    const semesterSlug =
      paper.semester?.slug ??
      this.semesters().find((sem) => sem.id === paper.semester_id)?.slug;
    if (semesterSlug) {
      void this.router.navigate(['/law-past-questions', semesterSlug, paper.exam_year]);
    }
  }
}
