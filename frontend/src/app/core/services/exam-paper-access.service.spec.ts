import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ExamPaperAccessService } from './exam-paper-access.service';

describe('ExamPaperAccessService', () => {
  let service: ExamPaperAccessService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient()],
    });
    service = TestBed.inject(ExamPaperAccessService);
    service.reset();
  });

  it('unlocks after 4 fast consecutive clicks within 350ms gaps', () => {
    expect(service.isUnlocked()).toBe(false);

    expect(service.registerLogoClick(1000)).toBe(false);
    expect(service.registerLogoClick(1200)).toBe(false);
    expect(service.registerLogoClick(1400)).toBe(false);
    expect(service.isUnlocked()).toBe(false);

    expect(service.registerLogoClick(1600)).toBe(true);
    expect(service.isUnlocked()).toBe(true);
  });

  it('resets click count when a click gap exceeds 350ms', () => {
    service.registerLogoClick(1000);
    service.registerLogoClick(1200);
    service.registerLogoClick(1400);

    // Pause longer than 350ms before the 4th click
    expect(service.registerLogoClick(1800)).toBe(false);
    expect(service.isUnlocked()).toBe(false);

    // Requires 3 more fast clicks from the reset click
    expect(service.registerLogoClick(1950)).toBe(false);
    expect(service.registerLogoClick(2100)).toBe(false);
    expect(service.registerLogoClick(2250)).toBe(true);
    expect(service.isUnlocked()).toBe(true);
  });

  it('stores and clears exam access token in sessionStorage', () => {
    service.setExamAccessToken('jwt-token-123');
    expect(service.examToken()).toBe('jwt-token-123');
    expect(service.hasExamAccess()).toBe(true);
    expect(sessionStorage.getItem('noteadda_exam_access_token')).toBe('jwt-token-123');

    service.reset();
    expect(service.examToken()).toBeNull();
    expect(service.hasExamAccess()).toBe(false);
    expect(sessionStorage.getItem('noteadda_exam_access_token')).toBeNull();
  });
});
