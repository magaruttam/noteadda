import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Subject, forkJoin, takeUntil } from 'rxjs';
import {
  ExamPaperApiResponse,
  ExamSemesterApiResponse,
  ExamYearSummaryApiResponse,
} from '../../../../core/models/exam.model';
import { ExamPaperAccessService } from '../../../../core/services/exam-paper-access.service';
import { ExamsService } from '../../../../core/services/exams.service';
import { SiteFooterComponent } from '../../../../shared/components/site-footer/site-footer';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';
import { ExamPaperFormModalComponent } from './exam-paper-form-modal';

@Component({
  selector: 'app-law-semester-years',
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
  templateUrl: './law-semester-years.html',
})
export class LawSemesterYearsComponent implements OnInit, OnDestroy {
  readonly examPaperAccess = inject(ExamPaperAccessService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examsService = inject(ExamsService);
  private readonly destroy$ = new Subject<void>();

  readonly semesterSlug = signal<string>('');
  readonly semesters = signal<ExamSemesterApiResponse[]>([]);
  readonly years = signal<ExamYearSummaryApiResponse[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly modalOpen = signal(false);

  readonly semester = computed(
    () => this.semesters().find((item) => item.slug === this.semesterSlug()) ?? null,
  );

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const slug = params.get('semesterId') ?? '';
      this.semesterSlug.set(slug);
      this.loadYears(slug);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadYears(slug: string): void {
    if (!slug) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      semesters: this.examsService.listSemesters(),
      years: this.examsService.listSemesterYears(slug),
    }).subscribe({
      next: ({ semesters, years }) => {
        this.semesters.set(semesters);
        this.years.set(years);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load exam years for this semester.');
        this.loading.set(false);
      },
    });
  }

  onPaperSaved(paper: ExamPaperApiResponse): void {
    this.modalOpen.set(false);
    const targetSlug =
      paper.semester?.slug ??
      this.semesters().find((sem) => sem.id === paper.semester_id)?.slug ??
      this.semesterSlug();
    void this.router.navigate(['/law-past-questions', targetSlug, paper.exam_year]);
  }
}
