import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, EventEmitter, HostListener, Input, Output, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSeparator } from '@spartan-ng/helm/separator';
import { AuthService } from '../../../core/services/auth.service';
import { ExamPaperAccessService } from '../../../core/services/exam-paper-access.service';
import { ExamsService } from '../../../core/services/exams.service';
import { FavoritesService } from '../../../core/services/favorites.service';
import { ThemeService } from '../../../core/services/theme.service';
import { DatePickerComponent } from '../date-picker/date-picker';

@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [
    RouterLink,
    DatePickerComponent,
    HlmButtonImports,
    HlmAvatarImports,
    HlmCardImports,
    HlmInput,
    HlmLabel,
    HlmSeparator,
  ],
  templateUrl: './site-header.html',
})
export class SiteHeaderComponent {
  readonly authService = inject(AuthService);
  readonly examPaperAccess = inject(ExamPaperAccessService);
  readonly favoritesService = inject(FavoritesService);
  readonly themeService = inject(ThemeService);
  private readonly examsService = inject(ExamsService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  @Input() searchQuery = '';
  @Output() searchChange = new EventEmitter<string>();

  menuOpen = false;
  profileMenuOpen = false;

  readonly examLoginModalOpen = signal(false);
  readonly examLoginEmail = signal('');
  readonly examLoginUsername = signal('');
  readonly examLoginDob = signal('');
  readonly examLoginSubmitting = signal(false);
  readonly examLoginError = signal<string | null>(null);

  onLogoClick(): void {
    this.examPaperAccess.registerLogoClick();
  }

  onExamPaperClick(): void {
    this.menuOpen = false;
    if (this.examPaperAccess.hasExamAccess()) {
      void this.router.navigate(['/law-past-questions']);
      return;
    }
    this.examLoginError.set(null);
    this.examLoginModalOpen.set(true);
  }

  closeExamLoginModal(): void {
    if (this.examLoginSubmitting()) return;
    this.examLoginModalOpen.set(false);
  }

  onExamLoginSubmit(event: Event): void {
    event.preventDefault();
    this.examLoginError.set(null);

    const email = this.examLoginEmail().trim();
    const username = this.examLoginUsername().trim();
    const normalizedDob = this.normalizeDob(this.examLoginDob());

    if (!email || !username || !normalizedDob) {
      this.examLoginError.set('Please enter email, username, and DOB (YYYY-MM-DD, e.g. 2064-4-5).');
      return;
    }

    this.examLoginSubmitting.set(true);
    this.examsService.examAccessLogin({ email, username, dob: normalizedDob }).subscribe({
      next: (res) => {
        this.examLoginSubmitting.set(false);
        this.examPaperAccess.setExamAccessToken(res.access_token);
        this.examLoginModalOpen.set(false);
        this.authService.isAuthenticated.set(true);
        this.authService.fetchCurrentUser().subscribe({ error: () => {} });
        void this.router.navigate(['/law-past-questions']);
      },
      error: (err: HttpErrorResponse) => {
        this.examLoginSubmitting.set(false);
        const detail = typeof err.error?.detail === 'string' ? err.error.detail : null;
        this.examLoginError.set(detail || 'Invalid email, username, or date of birth.');
      },
    });
  }

  onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen = !this.profileMenuOpen;
  }

  onLogout(): void {
    this.authService.logout();
    this.menuOpen = false;
    this.profileMenuOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.profileMenuOpen) return;
    const menuWrap = this.elementRef.nativeElement.querySelector('.profile-dropdown');
    if (menuWrap && !menuWrap.contains(event.target as Node)) {
      this.profileMenuOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.profileMenuOpen = false;
    this.menuOpen = false;
    if (!this.examLoginSubmitting()) {
      this.examLoginModalOpen.set(false);
    }
  }

  private normalizeDob(raw: string): string | null {
    const match = raw.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return null;
    const [, year, month, day] = match;
    const m = Number(month);
    const d = Number(day);
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
}
