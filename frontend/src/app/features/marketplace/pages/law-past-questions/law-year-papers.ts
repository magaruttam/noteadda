import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { Subject, forkJoin, takeUntil } from 'rxjs';
import { ExamPaperApiResponse, ExamSemesterApiResponse } from '../../../../core/models/exam.model';
import { ExamPaperAccessService } from '../../../../core/services/exam-paper-access.service';
import { ExamsService } from '../../../../core/services/exams.service';
import { SiteFooterComponent } from '../../../../shared/components/site-footer/site-footer';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';
import { ExamPaperFormModalComponent } from './exam-paper-form-modal';

@Component({
  selector: 'app-law-year-papers',
  standalone: true,
  imports: [
    RouterLink,
    SiteHeaderComponent,
    SiteFooterComponent,
    ExamPaperFormModalComponent,
    HlmBadge,
    HlmButtonImports,
    HlmCardImports,
    HlmInput,
  ],
  templateUrl: './law-year-papers.html',
})
export class LawYearPapersComponent implements OnInit, OnDestroy {
  readonly examPaperAccess = inject(ExamPaperAccessService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examsService = inject(ExamsService);
  private readonly destroy$ = new Subject<void>();

  readonly semesterSlug = signal<string>('');
  readonly year = signal<number | null>(null);
  readonly semesters = signal<ExamSemesterApiResponse[]>([]);
  readonly papers = signal<ExamPaperApiResponse[]>([]);
  readonly searchQuery = signal('');
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly deletingId = signal<number | null>(null);

  readonly modalOpen = signal(false);
  readonly editingPaper = signal<ExamPaperApiResponse | null>(null);

  readonly semester = computed(
    () => this.semesters().find((item) => item.slug === this.semesterSlug()) ?? null,
  );

  readonly filteredPapers = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.papers();
    return this.papers().filter(
      (paper) =>
        paper.subject_name.toLowerCase().includes(query) ||
        paper.subject_code.toLowerCase().includes(query),
    );
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const slug = params.get('semesterId') ?? '';
      const rawYear = Number(params.get('year'));
      const validYear = Number.isInteger(rawYear) && rawYear > 0 ? rawYear : null;
      this.semesterSlug.set(slug);
      this.year.set(validYear);
      this.loadPapers(slug, validYear);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadPapers(slug: string, examYear: number | null): void {
    if (!slug || examYear === null) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.actionError.set(null);

    forkJoin({
      semesters: this.examsService.listSemesters(),
      papers: this.examsService.listPapers({ semesterSlug: slug, examYear }),
    }).subscribe({
      next: ({ semesters, papers }) => {
        this.semesters.set(semesters);
        this.papers.set(papers);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load exam papers for this year.');
        this.loading.set(false);
      },
    });
  }

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  openAddModal(): void {
    this.editingPaper.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(paper: ExamPaperApiResponse): void {
    this.editingPaper.set(paper);
    this.modalOpen.set(true);
  }

  onPaperSaved(paper: ExamPaperApiResponse): void {
    this.modalOpen.set(false);
    this.editingPaper.set(null);
    const targetSlug =
      paper.semester?.slug ??
      this.semesters().find((sem) => sem.id === paper.semester_id)?.slug ??
      this.semesterSlug();

    if (targetSlug !== this.semesterSlug() || paper.exam_year !== this.year()) {
      void this.router.navigate(['/law-past-questions', targetSlug, paper.exam_year]);
      return;
    }
    this.loadPapers(this.semesterSlug(), this.year());
  }

  onDeletePaper(paper: ExamPaperApiResponse): void {
    this.actionError.set(null);
    this.deletingId.set(paper.id);

    this.examsService.deletePaper(paper.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.papers.update((items) => items.filter((item) => item.id !== paper.id));
      },
      error: (err: HttpErrorResponse) => {
        this.deletingId.set(null);
        if (err.status === 401) {
          this.actionError.set('Please log in first to delete exam papers.');
          return;
        }
        const detail = typeof err.error?.detail === 'string' ? err.error.detail : null;
        this.actionError.set(detail || 'Failed to delete exam paper.');
      },
    });
  }

  isHttpUrl(value: string): boolean {
    return /^https?:\/\//i.test(value);
  }
}
