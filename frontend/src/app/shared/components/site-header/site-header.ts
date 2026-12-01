import { Component, ElementRef, EventEmitter, HostListener, Input, Output, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideHeart,
  lucideLayoutDashboard,
  lucideLogOut,
  lucideMessageCircleMore,
  lucideUser,
} from '@ng-icons/lucide';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparator } from '@spartan-ng/helm/separator';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { FavoritesService } from '../../../core/services/favorites.service';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmAvatarImports,
    HlmSeparator,
    HlmTooltip,
  ],
  providers: [
    provideIcons({
      lucideMessageCircleMore,
      lucideUser,
      lucideHeart,
      lucideLayoutDashboard,
      lucideLogOut,
    }),
  ],
  templateUrl: './site-header.html',
})
export class SiteHeaderComponent {
  readonly authService = inject(AuthService);
  readonly favoritesService = inject(FavoritesService);
  readonly themeService = inject(ThemeService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  @Input() searchQuery = '';
  @Output() searchChange = new EventEmitter<string>();

  menuOpen = false;
  profileMenuOpen = false;
  isScrolled = false;
  isHeaderHidden = false;
  private lastScrollY = 0;
  private profileCloseTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (typeof window === 'undefined') return;
    const currentY = Math.max(0, window.scrollY);
    this.isScrolled = currentY > 20;

    if (this.menuOpen || this.profileMenuOpen || currentY <= 80) {
      this.isHeaderHidden = false;
    } else if (currentY > this.lastScrollY + 6) {
      this.isHeaderHidden = true;
    } else if (currentY < this.lastScrollY - 4) {
      this.isHeaderHidden = false;
    }

    this.lastScrollY = currentY;
  }

  onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  toggleProfileMenu(): void {
    this.cancelCloseProfileMenu();
    this.profileMenuOpen = !this.profileMenuOpen;
  }

  openProfileMenu(): void {
    this.cancelCloseProfileMenu();
    this.profileMenuOpen = true;
  }

  closeProfileMenu(): void {
    this.cancelCloseProfileMenu();
    this.profileMenuOpen = false;
  }

  scheduleCloseProfileMenu(): void {
    this.closeProfileMenu();
  }

  private cancelCloseProfileMenu(): void {
    if (this.profileCloseTimer) {
      clearTimeout(this.profileCloseTimer);
      this.profileCloseTimer = null;
    }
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
  }
}
