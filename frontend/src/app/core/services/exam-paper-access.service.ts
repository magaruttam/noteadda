import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';

const EXAM_ADMIN_EMAIL = 'pulamimagaruttam@gmail.com';
const EXAM_ACCESS_TOKEN_KEY = 'noteadda_exam_access_token';

@Injectable({ providedIn: 'root' })
export class ExamPaperAccessService {
  private readonly authService = inject(AuthService);
  private readonly requiredClicks = 4;
  private readonly maxClickGapMs = 350;

  private clickCount = 0;
  private lastClickTimestamp = 0;

  private readonly storedToken = this.readSessionToken();

  readonly examToken = signal<string | null>(this.storedToken);
  readonly isUnlocked = signal(Boolean(this.storedToken));
  readonly hasExamAccess = signal(Boolean(this.storedToken));
  readonly canManagePapers = computed(
    () =>
      this.authService.isAuthenticated() &&
      this.authService.userProfile().email.trim().toLowerCase() === EXAM_ADMIN_EMAIL,
  );

  /**
   * Registers a click on the header logo and unlocks Exam Paper access
   * only when four consecutive clicks happen rapidly.
   */
  registerLogoClick(now: number = Date.now()): boolean {
    if (this.isUnlocked()) {
      return true;
    }

    if (this.lastClickTimestamp === 0 || now - this.lastClickTimestamp > this.maxClickGapMs) {
      this.clickCount = 1;
    } else {
      this.clickCount += 1;
    }

    this.lastClickTimestamp = now;

    if (this.clickCount >= this.requiredClicks) {
      this.isUnlocked.set(true);
      this.clickCount = 0;
      this.lastClickTimestamp = 0;
      return true;
    }

    return false;
  }

  setExamAccessToken(token: string): void {
    this.writeSessionToken(token);
    this.examToken.set(token);
    this.isUnlocked.set(true);
    this.hasExamAccess.set(true);
  }

  grantExamAccess(): void {
    this.hasExamAccess.set(true);
  }

  reset(): void {
    this.clickCount = 0;
    this.lastClickTimestamp = 0;
    this.clearSessionToken();
    this.examToken.set(null);
    this.isUnlocked.set(false);
    this.hasExamAccess.set(false);
  }

  private readSessionToken(): string | null {
    try {
      return sessionStorage.getItem(EXAM_ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private writeSessionToken(token: string): void {
    try {
      sessionStorage.setItem(EXAM_ACCESS_TOKEN_KEY, token);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  private clearSessionToken(): void {
    try {
      sessionStorage.removeItem(EXAM_ACCESS_TOKEN_KEY);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
