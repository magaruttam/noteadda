import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { forkJoin } from 'rxjs';
import {
  CategoryApiResponse,
  NoteApiResponse,
  NoteFileResponse,
  NoteReviewApiResponse,
} from '../../../../core/models/note.model';
import { AuthService } from '../../../../core/services/auth.service';
import { FavoritesService } from '../../../../core/services/favorites.service';
import { NotesService } from '../../../../core/services/notes.service';
import { SiteFooterComponent } from '../../../../shared/components/site-footer/site-footer';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';

const COVER_COLORS = ['indigo', 'emerald', 'blue', 'slate', 'amber', 'rose', 'violet', 'cyan'];

@Component({
  selector: 'app-note-detail',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    FormsModule,
    SiteHeaderComponent,
    SiteFooterComponent,
    HlmCardImports,
    HlmBadge,
    HlmButtonImports,
    HlmAvatarImports,
    HlmTextarea,
    HlmAlertImports,
  ],
  templateUrl: './note-detail.html',
})
export class NoteDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly notesService = inject(NotesService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly authService = inject(AuthService);
  readonly favoritesService = inject(FavoritesService);
  private readonly cdr = inject(ChangeDetectorRef);

  note: NoteApiResponse | null = null;
  reviews: NoteReviewApiResponse[] = [];
  categoryName = '';
  activeImageIndex = 0;
  isLightboxOpen = false;
  loading = true;
  errorMessage = '';
  purchaseMessage = '';

  selectedFileYear: number | 'all' = 'all';
  activePreviewFile: NoteFileResponse | null = null;
  safePdfUrl: SafeResourceUrl | null = null;

  selectedRating = 5;
  hoverRating = 0;
  reviewComment = '';
  submittingReview = false;
  reviewMessage = '';
  reviewError = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const idParam = params.get('id');
      const noteId = Number(idParam);
      if (!idParam || !Number.isInteger(noteId) || noteId <= 0) {
        this.loading = false;
        this.errorMessage = 'Invalid note ID.';
        this.cdr.markForCheck();
        return;
      }

      this.loadNote(noteId);
    });
  }

  get coverColor(): string {
    if (!this.note) return 'indigo';
    return COVER_COLORS[this.note.id % COVER_COLORS.length];
  }

  get activeImageUrl(): string | null {
    return this.note?.images?.[this.activeImageIndex]?.image_url ?? this.note?.images?.[0]?.image_url ?? null;
  }

  get sellerDisplayName(): string {
    if (!this.note) return 'Seller';
    return (
      this.note.seller?.username ||
      this.note.seller?.full_name ||
      `Seller #${this.note.seller_id}`
    );
  }

  get discountPercent(): number {
    if (!this.note?.original_price || this.note.original_price <= this.note.price) {
      return 0;
    }
    return Math.round(((this.note.original_price - this.note.price) / this.note.original_price) * 100);
  }

  get isFreeNote(): boolean {
    return Boolean(this.note && this.note.price === 0);
  }

  get fileYears(): number[] {
    if (!this.note?.files?.length) return [];
    const years = new Set<number>();
    for (const file of this.note.files) {
      const yr = this.getFileYear(file);
      if (yr !== null) {
        years.add(yr);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }

  get filteredFiles(): NoteFileResponse[] {
    const files = this.note?.files ?? [];
    if (this.selectedFileYear === 'all') return files;
    return files.filter((file) => this.getFileYear(file) === this.selectedFileYear);
  }

  getFileYear(file: NoteFileResponse): number | null {
    if (file.exam_year) return file.exam_year;
    const match = file.file_name.match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
    return match ? Number(match[1]) : null;
  }

  getFileUrl(file: NoteFileResponse): string | null {
    return file.file_url && /^https?:\/\//i.test(file.file_url) ? file.file_url : null;
  }

  selectFileYear(year: number | 'all'): void {
    this.selectedFileYear = year;
    const visible = this.filteredFiles;
    if (this.activePreviewFile && !visible.some((f) => f.id === this.activePreviewFile?.id)) {
      if (visible.length > 0 && this.isFreeNote) {
        this.previewFile(visible[0]);
      } else {
        this.closePreview();
      }
    }
  }

  previewFile(file: NoteFileResponse): void {
    const url = this.getFileUrl(file);
    if (!url) return;
    this.activePreviewFile = file;
    this.safePdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  closePreview(): void {
    this.activePreviewFile = null;
    this.safePdfUrl = null;
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  formatCompact(count: number): string {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return String(count);
  }

  onGetBook(): void {
    if (!this.note) return;
    if (this.note.price === 0) {
      const target =
        this.activePreviewFile ?? this.filteredFiles[0] ?? this.note.files?.[0] ?? null;
      const url = target ? this.getFileUrl(target) : null;
      if (target && url) {
        this.previewFile(target);
        this.purchaseMessage = `Opened "${target.file_name}" below for viewing and download.`;
      } else {
        this.purchaseMessage = `Free download ready for "${this.note.title}".`;
      }
    } else {
      this.purchaseMessage = `Checkout for "${this.note.title}" (Rs. ${this.note.price}) will be available soon.`;
    }
    this.cdr.markForCheck();
  }

  onSubmitReview(): void {
    if (!this.note || this.submittingReview || this.selectedRating < 1) return;

    this.submittingReview = true;
    this.reviewMessage = '';
    this.reviewError = '';

    const noteId = this.note.id;
    this.notesService
      .submitReview(noteId, {
        rating: this.selectedRating,
        comment: this.reviewComment.trim() || null,
      })
      .subscribe({
        next: () => {
          this.submittingReview = false;
          this.reviewMessage = 'Your rating has been saved.';
          this.reviewComment = '';
          this.refreshNoteAndReviews(noteId);
        },
        error: (err) => {
          this.submittingReview = false;
          this.reviewError = this.authService.extractErrorMessage(
            err,
            'Could not save your rating.',
          );
          this.cdr.markForCheck();
        },
      });
  }

  private refreshNoteAndReviews(noteId: number): void {
    forkJoin({
      note: this.notesService.getNote(noteId),
      reviews: this.notesService.listReviews(noteId),
    }).subscribe({
      next: ({ note, reviews }) => {
        this.note = note;
        this.reviews = reviews;
        this.cdr.markForCheck();
      },
      error: () => {
        this.cdr.markForCheck();
      },
    });
  }

  openLightbox(): void {
    if (!this.activeImageUrl) return;
    this.isLightboxOpen = true;
  }

  closeLightbox(): void {
    this.isLightboxOpen = false;
  }

  prevImage(): void {
    const total = this.note?.images?.length ?? 0;
    if (total <= 1) return;
    this.activeImageIndex = (this.activeImageIndex - 1 + total) % total;
  }

  nextImage(): void {
    const total = this.note?.images?.length ?? 0;
    if (total <= 1) return;
    this.activeImageIndex = (this.activeImageIndex + 1) % total;
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.isLightboxOpen) return;
    if (event.key === 'Escape') {
      this.closeLightbox();
    } else if (event.key === 'ArrowLeft') {
      this.prevImage();
    } else if (event.key === 'ArrowRight') {
      this.nextImage();
    }
  }

  private loadNote(noteId: number): void {
    this.loading = true;
    this.isLightboxOpen = false;
    this.activeImageIndex = 0;
    this.errorMessage = '';
    this.purchaseMessage = '';
    this.reviewMessage = '';
    this.reviewError = '';
    this.selectedFileYear = 'all';
    this.activePreviewFile = null;
    this.safePdfUrl = null;

    forkJoin({
      note: this.notesService.getNote(noteId),
      categories: this.notesService.listCategories(),
      reviews: this.notesService.listReviews(noteId),
    }).subscribe({
      next: ({
        note,
        categories,
        reviews,
      }: {
        note: NoteApiResponse;
        categories: CategoryApiResponse[];
        reviews: NoteReviewApiResponse[];
      }) => {
        this.note = note;
        this.reviews = reviews;
        this.categoryName =
          categories.find((c) => c.id === note.category_id)?.name ?? `Category #${note.category_id}`;
        if (note.note_type === 'past_question' && note.price === 0 && note.files?.length) {
          const firstUrl = this.getFileUrl(note.files[0]);
          if (firstUrl) {
            this.previewFile(note.files[0]);
          }
        }
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.note = null;
        this.reviews = [];
        this.loading = false;
        this.errorMessage = 'Note not found or unable to load note details.';
        this.cdr.markForCheck();
      },
    });
  }
}
