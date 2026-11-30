import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

interface CalendarDay {
  day: number;
  isoDate: string;
  inCurrentMonth: boolean;
}

const MONTH_NAMES = [
  'Baishakh',
  'Jestha',
  'Ashar',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [HlmButtonImports],
  templateUrl: './date-picker.html',
})
export class DatePickerComponent implements OnChanges {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  @Input() value = '';
  @Input() inputId = 'date-picker';
  @Input() placeholder = 'Select date (YYYY-MM-DD)';
  @Input() minYear = 1950;
  @Input() maxYear = 2100;
  @Output() valueChange = new EventEmitter<string>();

  readonly open = signal(false);
  readonly viewYear = signal(2064);
  readonly viewMonth = signal(3); // 0-indexed (3 = April)

  readonly months = MONTH_NAMES;
  readonly weekdays = WEEKDAYS;

  readonly years = computed(() => {
    const list: number[] = [];
    for (let y = this.maxYear; y >= this.minYear; y -= 1) {
      list.push(y);
    }
    return list;
  });

  readonly calendarDays = computed<CalendarDay[]>(() => {
    const year = this.viewYear();
    const month = this.viewMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: CalendarDay[] = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const d = daysInPrevMonth - i;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      cells.push({
        day: d,
        isoDate: this.formatIso(prevYear, prevMonth + 1, d),
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        isoDate: this.formatIso(year, month + 1, d),
        inCurrentMonth: true,
      });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d += 1) {
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      cells.push({
        day: d,
        isoDate: this.formatIso(nextYear, nextMonth + 1, d),
        inCurrentMonth: false,
      });
    }

    return cells;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      this.syncCalendarFromValue(this.value);
    }
  }

  toggleOpen(): void {
    const next = !this.open();
    if (next) {
      this.syncCalendarFromValue(this.value);
    }
    this.open.set(next);
  }

  onManualInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.valueChange.emit(raw);
    this.syncCalendarFromValue(raw);
  }

  prevMonth(): void {
    if (this.viewMonth() === 0) {
      if (this.viewYear() > this.minYear) {
        this.viewYear.update((y) => y - 1);
        this.viewMonth.set(11);
      }
      return;
    }
    this.viewMonth.update((m) => m - 1);
  }

  nextMonth(): void {
    if (this.viewMonth() === 11) {
      if (this.viewYear() < this.maxYear) {
        this.viewYear.update((y) => y + 1);
        this.viewMonth.set(0);
      }
      return;
    }
    this.viewMonth.update((m) => m + 1);
  }

  onMonthChange(event: Event): void {
    this.viewMonth.set(Number((event.target as HTMLSelectElement).value));
  }

  onYearChange(event: Event): void {
    this.viewYear.set(Number((event.target as HTMLSelectElement).value));
  }

  selectDay(cell: CalendarDay): void {
    this.valueChange.emit(cell.isoDate);
    this.syncCalendarFromValue(cell.isoDate);
    this.open.set(false);
  }

  clearDate(): void {
    this.valueChange.emit('');
    this.open.set(false);
  }

  selectToday(): void {
    const now = new Date();
    const iso = this.formatIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
    this.valueChange.emit(iso);
    this.syncCalendarFromValue(iso);
    this.open.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open()) return;
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
  }

  private syncCalendarFromValue(raw: string): void {
    const match = raw.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (year >= this.minYear && year <= this.maxYear && month >= 1 && month <= 12) {
      this.viewYear.set(year);
      this.viewMonth.set(month - 1);
    }
  }

  private formatIso(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
}
