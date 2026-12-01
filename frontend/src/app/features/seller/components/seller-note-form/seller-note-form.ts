import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSeparator } from '@spartan-ng/helm/separator';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { concatMap, forkJoin, from, of, toArray } from 'rxjs';
import {
  CategoryApiResponse,
  NoteApiResponse,
  NoteCreatePayload,
  NoteFileResponse,
  NoteImageResponse,
  NoteType,
  NoteUpdatePayload,
} from '../../../../core/models/note.model';
import { AuthService } from '../../../../core/services/auth.service';
import { NotesService } from '../../../../core/services/notes.service';
import { SellerNote, SellerNoteStatus } from '../../models/seller-note.model';

interface PendingNoteImage {
  file: File;
  previewUrl: string;
}

interface PendingNoteFile {
  file: File;
  fileName: string;
  examYear: number | null;
  semester: string | null;
  subjectCode: string | null;
}

export interface SellerNoteSavedEvent {
  apiNote: NoteApiResponse;
  isEdit: boolean;
  course: string;
  university: string;
  color: string;
  badge: string;
  message: string;
}

@Component({
  selector: 'app-seller-note-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    HlmAlertImports,
    HlmBadgeImports,
    HlmCardImports,
    HlmLabel,
    HlmInput,
    HlmTextarea,
    HlmButtonImports,
    HlmSeparator,
  ],
  templateUrl: './seller-note-form.html',
})
export class SellerNoteFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly notesService = inject(NotesService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() categories: CategoryApiResponse[] = [];
  @Input() editingNote: SellerNote | null = null;

  @Output() saved = new EventEmitter<SellerNoteSavedEvent>();
  @Output() imagesUpdated = new EventEmitter<{ noteId: string; images: NoteImageResponse[] }>();
  @Output() cancel = new EventEmitter<void>();
  @Output() notify = new EventEmitter<string>();

  readonly semesters = [
    'Semester 1',
    'Semester 2',
    'Semester 3',
    'Semester 4',
    'Semester 5',
    'Semester 6',
    'Semester 7',
    'Semester 8',
  ];
  readonly coverColors = [
    { id: 'indigo', label: 'Indigo' },
    { id: 'emerald', label: 'Emerald' },
    { id: 'blue', label: 'Blue' },
    { id: 'slate', label: 'Slate' },
    { id: 'amber', label: 'Amber' },
    { id: 'rose', label: 'Rose' },
    { id: 'violet', label: 'Violet' },
    { id: 'cyan', label: 'Cyan' },
  ];

  selectedFileName = '';
  selectedFiles: PendingNoteFile[] = [];
  noteFiles: NoteFileResponse[] = [];
  fileError = '';
  fileDeletingId: number | null = null;
  fileSavingId: number | null = null;

  isFileModalOpen = false;
  editingExistingFile: NoteFileResponse | null = null;
  editingPendingIndex: number | null = null;
  modalFile: File | null = null;
  modalFileName = '';
  modalFileYear: string = '';
  modalFileSemester = '';
  modalFileSubjectCode = '';
  modalFileError = '';
  modalUploading = false;
  noteImages: NoteImageResponse[] = [];
  pendingImages: PendingNoteImage[] = [];
  imageUploading = false;
  imageError = '';
  isSubmitting = false;

  readonly noteForm = this.fb.nonNullable.group({
    noteType: ['study_note' as NoteType, [Validators.required]],
    title: ['', [Validators.required, Validators.minLength(5)]],
    course: [''],
    categoryId: [0, [Validators.required, Validators.min(1)]],
    semester: [''],
    examYear: [null as number | null, [Validators.min(1900), Validators.max(2200)]],
    subjectCode: [''],
    university: [''],
    pages: [null as number | null, [Validators.required, Validators.min(1)]],
    price: [0 as number | null, [Validators.required, Validators.min(0)]],
    originalPrice: [null as number | null],
    color: ['indigo', [Validators.required]],
    badge: [''],
    summary: ['', [Validators.required, Validators.minLength(15)]],
    status: ['published' as SellerNoteStatus, [Validators.required]],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['editingNote']) {
      this.clearPendingImages();
      this.imageError = '';
      this.fileError = '';
      this.selectedFiles = [];

      if (this.editingNote) {
        this.selectedFileName = this.editingNote.fileName;
        this.noteFiles = [...(this.editingNote.files ?? [])];
        this.noteImages = [...this.editingNote.images];
        this.noteForm.patchValue({
          noteType: this.editingNote.noteType ?? 'study_note',
          title: this.editingNote.title,
          course: this.editingNote.course,
          categoryId: this.editingNote.categoryId,
          semester: this.editingNote.semester,
          examYear: this.editingNote.examYear ?? null,
          subjectCode: this.editingNote.subjectCode ?? '',
          university: this.editingNote.university === 'NoteAdda' ? '' : this.editingNote.university,
          pages: this.editingNote.pages,
          price: this.editingNote.price,
          originalPrice: this.editingNote.originalPrice ?? null,
          color: this.editingNote.color,
          badge: this.editingNote.badge ?? '',
          summary: this.editingNote.summary,
          status: this.editingNote.status,
        });
      } else {
        this.selectedFileName = '';
        this.noteFiles = [];
        this.noteImages = [];
        this.noteForm.reset({
          noteType: 'study_note',
          title: '',
          course: '',
          categoryId: this.categories[0]?.id ?? 0,
          semester: '',
          examYear: null,
          subjectCode: '',
          university: '',
          pages: null,
          price: 0,
          originalPrice: null,
          color: 'indigo',
          badge: '',
          summary: '',
          status: 'published',
        });
      }
    } else if (changes['categories'] && !this.editingNote && !this.noteForm.controls.categoryId.value) {
      if (this.categories.length > 0) {
        this.noteForm.controls.categoryId.setValue(this.categories[0].id);
      }
    }
  }

  get previewNote(): SellerNote {
    const raw = this.noteForm.getRawValue();
    const selectedCategory = this.categories.find((c) => c.id === Number(raw.categoryId));
    return {
      id: 'preview',
      title: raw.title.trim() || 'Your Study Note Title Will Appear Here',
      course: raw.course.trim() || 'Course',
      semester: raw.semester,
      university: raw.university.trim() || 'University',
      seller: 'You',
      category: selectedCategory?.slug || 'general',
      categoryId: Number(raw.categoryId) || 0,
      noteType: raw.noteType,
      examYear: raw.noteType === 'past_question' && raw.examYear ? Number(raw.examYear) : null,
      subjectCode: raw.noteType === 'past_question' ? raw.subjectCode.trim() || null : null,
      pages: Number(raw.pages) || 1,
      price: Number(raw.price) || 0,
      originalPrice: raw.originalPrice ? Number(raw.originalPrice) : undefined,
      rating: 5.0,
      reviews: 0,
      downloads: 0,
      color: raw.color,
      coverImageUrl: this.noteImages[0]?.image_url ?? this.pendingImages[0]?.previewUrl,
      badge: raw.badge.trim() || undefined,
      summary: raw.summary.trim() || 'Short description of what is covered in your notes.',
      status: raw.status,
      fileName: this.selectedFileName || 'study-notes.pdf',
      images: this.noteImages,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  }

  openFileModal(): void {
    this.isFileModalOpen = true;
    this.editingExistingFile = null;
    this.editingPendingIndex = null;
    this.modalFile = null;
    this.modalFileName = '';
    this.modalFileYear = '';
    this.modalFileSemester = '';
    this.modalFileSubjectCode = '';
    this.modalFileError = '';
  }

  openEditExistingFileModal(file: NoteFileResponse): void {
    this.isFileModalOpen = true;
    this.editingExistingFile = file;
    this.editingPendingIndex = null;
    this.modalFile = null;
    this.modalFileName = file.file_name;
    this.modalFileYear = file.exam_year ? String(file.exam_year) : '';
    this.modalFileSemester = file.semester ?? '';
    this.modalFileSubjectCode = file.subject_code ?? '';
    this.modalFileError = '';
  }

  openEditPendingFileModal(index: number): void {
    const item = this.selectedFiles[index];
    if (!item) return;
    this.isFileModalOpen = true;
    this.editingExistingFile = null;
    this.editingPendingIndex = index;
    this.modalFile = null;
    this.modalFileName = item.fileName;
    this.modalFileYear = item.examYear ? String(item.examYear) : '';
    this.modalFileSemester = item.semester ?? '';
    this.modalFileSubjectCode = item.subjectCode ?? '';
    this.modalFileError = '';
  }

  closeFileModal(): void {
    if (this.modalUploading) return;
    this.isFileModalOpen = false;
    this.editingExistingFile = null;
    this.editingPendingIndex = null;
    this.modalFile = null;
    this.modalFileName = '';
    this.modalFileYear = '';
    this.modalFileSemester = '';
    this.modalFileSubjectCode = '';
    this.modalFileError = '';
  }

  onModalFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.modalFileError = '';
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this.modalFileError = 'Only PDF files are supported.';
      return;
    }
    if (file.size === 0) {
      this.modalFileError = 'Selected PDF file is empty.';
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      this.modalFileError = `File "${file.name}" exceeds the 50 MB limit.`;
      return;
    }

    this.modalFile = file;
    if (!this.modalFileName.trim()) {
      this.modalFileName = file.name;
    }
    const detectedYear = this.extractYearFromFilename(file.name);
    if (detectedYear && !this.modalFileYear.trim()) {
      this.modalFileYear = String(detectedYear);
    }
  }

  submitFileModal(): void {
    const isEditing = this.editingExistingFile !== null || this.editingPendingIndex !== null;
    if (!isEditing && !this.modalFile) {
      this.modalFileError = 'Please choose a PDF file.';
      return;
    }

    const cleanName =
      this.modalFileName.trim() ||
      this.modalFile?.name ||
      this.editingExistingFile?.file_name ||
      '';
    if (!cleanName) {
      this.modalFileError = 'Please enter a file name.';
      return;
    }

    const trimmedYear = this.modalFileYear.trim();
    const parsedYear = Number(trimmedYear);
    const examYear =
      trimmedYear && Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2200
        ? parsedYear
        : null;

    if (trimmedYear && examYear === null) {
      this.modalFileError = 'Please enter a valid 4-digit year (1900–2200) or leave it blank.';
      return;
    }

    const trimmedSemester = this.modalFileSemester.trim() || null;
    const trimmedSubjectCode = this.modalFileSubjectCode.trim() || null;

    if (this.editingExistingFile && this.editingNote && this.isNumericId(this.editingNote.id)) {
      const noteId = Number(this.editingNote.id);
      const targetFile = this.editingExistingFile;
      this.modalUploading = true;
      this.modalFileError = '';

      if (this.modalFile) {
        this.notesService
          .uploadNoteFile(
            noteId,
            this.modalFile,
            targetFile.is_primary,
            examYear,
            cleanName,
            trimmedSemester,
            trimmedSubjectCode,
          )
          .subscribe({
            next: (uploaded) => {
              this.notesService.deleteNoteFile(noteId, targetFile.id).subscribe({
                next: () => {
                  this.noteFiles = this.noteFiles.map((f) =>
                    f.id === targetFile.id ? uploaded : f,
                  );
                  this.modalUploading = false;
                  this.closeFileModal();
                  this.notify.emit(`Updated "${uploaded.file_name}".`);
                  this.cdr.markForCheck();
                },
                error: () => {
                  this.noteFiles = [...this.noteFiles, uploaded];
                  this.modalUploading = false;
                  this.closeFileModal();
                  this.notify.emit(`Uploaded "${uploaded.file_name}".`);
                  this.cdr.markForCheck();
                },
              });
            },
            error: (err) => {
              this.modalUploading = false;
              this.modalFileError = this.authService.extractErrorMessage(
                err,
                'Failed to replace PDF.',
              );
              this.cdr.markForCheck();
            },
          });
      } else {
        this.notesService
          .updateNoteFile(
            noteId,
            targetFile.id,
            examYear,
            cleanName,
            trimmedSemester,
            trimmedSubjectCode,
          )
          .subscribe({
          next: (updated) => {
            this.noteFiles = this.noteFiles.map((f) => (f.id === updated.id ? updated : f));
            this.modalUploading = false;
            this.closeFileModal();
            this.notify.emit(`Updated "${updated.file_name}".`);
            this.cdr.markForCheck();
          },
          error: (err) => {
            this.modalUploading = false;
            this.modalFileError = this.authService.extractErrorMessage(
              err,
              'Failed to update file.',
            );
            this.cdr.markForCheck();
          },
        });
      }
      return;
    }

    if (this.editingPendingIndex !== null) {
      const existing = this.selectedFiles[this.editingPendingIndex];
      if (existing) {
        this.selectedFiles[this.editingPendingIndex] = {
          file: this.modalFile ?? existing.file,
          fileName: cleanName,
          examYear,
          semester: trimmedSemester,
          subjectCode: trimmedSubjectCode,
        };
        this.selectedFileName = this.selectedFiles.map((f) => f.fileName).join(', ');
      }
      this.closeFileModal();
      return;
    }

    if (!this.modalFile) return;

    if (this.editingNote && this.isNumericId(this.editingNote.id) && this.authService.isAuthenticated()) {
      const noteId = Number(this.editingNote.id);
      this.modalUploading = true;
      this.modalFileError = '';
      this.notesService
        .uploadNoteFile(
          noteId,
          this.modalFile,
          this.noteFiles.length === 0,
          examYear,
          cleanName,
          trimmedSemester,
          trimmedSubjectCode,
        )
        .subscribe({
          next: (uploaded) => {
            this.noteFiles = [...this.noteFiles, uploaded];
            this.selectedFileName = this.noteFiles[0]?.file_name || cleanName;
            this.modalUploading = false;
            this.closeFileModal();
            this.notify.emit(`Uploaded "${uploaded.file_name}".`);
            this.cdr.markForCheck();
          },
          error: (err) => {
            this.modalUploading = false;
            this.modalFileError = this.authService.extractErrorMessage(err, 'Failed to upload PDF.');
            this.cdr.markForCheck();
          },
        });
      return;
    }

    this.selectedFiles = [
      ...this.selectedFiles,
      {
        file: this.modalFile,
        fileName: cleanName,
        examYear,
        semester: trimmedSemester,
        subjectCode: trimmedSubjectCode,
      },
    ];
    this.selectedFileName = this.selectedFiles.map((f) => f.fileName).join(', ');
    this.closeFileModal();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;

    this.fileError = '';
    const validFiles: File[] = [];

    for (const file of files) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        this.fileError = `File "${file.name}" is not a PDF. Only PDF files are supported.`;
        return;
      }
      if (file.size === 0) {
        this.fileError = `Selected PDF file "${file.name}" is empty.`;
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        this.fileError = `File "${file.name}" exceeds the 50 MB limit.`;
        return;
      }
      const alreadyQueued = this.selectedFiles.some(
        (existing) => existing.file.name === file.name && existing.file.size === file.size,
      );
      if (!alreadyQueued) {
        validFiles.push(file);
      }
    }

    const defaultYear = this.noteForm.controls.examYear.value;
    const mappedFiles: PendingNoteFile[] = validFiles.map((file) => ({
      file,
      fileName: file.name,
      examYear: this.extractYearFromFilename(file.name) ?? defaultYear ?? null,
      semester: null,
      subjectCode: null,
    }));

    this.selectedFiles = [...this.selectedFiles, ...mappedFiles];
    this.selectedFileName =
      this.selectedFiles.length > 0 ? this.selectedFiles.map((f) => f.fileName).join(', ') : '';
  }

  private extractYearFromFilename(filename: string): number | null {
    const match = filename.match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
    return match ? Number(match[1]) : null;
  }

  onPendingFileYearChange(index: number, rawValue: string): void {
    const parsed = Number(rawValue);
    this.selectedFiles[index].examYear =
      rawValue.trim() && Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2200 ? parsed : null;
  }

  onExistingFileYearChange(file: NoteFileResponse, rawValue: string): void {
    if (!this.editingNote || !this.isNumericId(this.editingNote.id)) return;
    const trimmed = rawValue.trim();
    const parsed = Number(trimmed);
    const nextYear =
      trimmed && Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2200 ? parsed : null;

    if (trimmed && nextYear === null) {
      this.fileError = 'Please enter a valid 4-digit year (1900–2200) or leave it blank.';
      return;
    }

    const noteId = Number(this.editingNote.id);
    this.fileError = '';
    this.fileSavingId = file.id;
    this.notesService.updateNoteFile(noteId, file.id, nextYear).subscribe({
      next: (updated) => {
        this.noteFiles = this.noteFiles.map((item) => (item.id === updated.id ? updated : item));
        this.fileSavingId = null;
        this.notify.emit(
          nextYear
            ? `Updated year (${nextYear}) for "${updated.file_name}".`
            : `Cleared year for "${updated.file_name}".`,
        );
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.fileSavingId = null;
        this.fileError = this.authService.extractErrorMessage(err, 'Failed to update file year.');
        this.cdr.markForCheck();
      },
    });
  }

  removePendingFile(index: number): void {
    this.selectedFiles.splice(index, 1);
    this.selectedFileName =
      this.selectedFiles.length > 0
        ? this.selectedFiles.map((f) => f.fileName).join(', ')
        : this.noteFiles[0]?.file_name || '';
  }

  deleteExistingFile(file: NoteFileResponse): void {
    if (!this.editingNote || !this.isNumericId(this.editingNote.id) || this.fileDeletingId !== null) {
      return;
    }
    const noteId = Number(this.editingNote.id);
    this.fileDeletingId = file.id;
    this.fileError = '';
    this.notesService.deleteNoteFile(noteId, file.id).subscribe({
      next: () => {
        this.noteFiles = this.noteFiles.filter((item) => item.id !== file.id);
        this.fileDeletingId = null;
        this.notify.emit(`Deleted "${file.file_name}".`);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.fileDeletingId = null;
        this.fileError = this.authService.extractErrorMessage(err, 'Failed to delete file.');
        this.cdr.markForCheck();
      },
    });
  }

  onNoteImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;

    this.imageError = '';
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
    const validFiles: File[] = [];

    for (const file of files) {
      if (!allowedTypes.has(file.type)) {
        this.imageError = 'Only JPEG, PNG, WEBP, and GIF images are supported.';
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.imageError = `Image "${file.name}" exceeds the 5 MB limit.`;
        return;
      }
      validFiles.push(file);
    }

    if (this.editingNote && this.isNumericId(this.editingNote.id) && this.authService.isAuthenticated()) {
      const noteId = Number(this.editingNote.id);
      this.imageUploading = true;
      from(validFiles)
        .pipe(
          concatMap((file) => this.notesService.uploadNoteImage(noteId, file)),
          toArray(),
        )
        .subscribe({
          next: (uploaded) => {
            this.noteImages = [...this.noteImages, ...uploaded];
            this.imagesUpdated.emit({ noteId: String(noteId), images: this.noteImages });
            this.imageUploading = false;
            this.notify.emit(`Uploaded ${uploaded.length} image(s).`);
            this.cdr.markForCheck();
          },
          error: (err) => {
            this.imageUploading = false;
            this.imageError = this.authService.extractErrorMessage(err, 'Failed to upload note image.');
            this.cdr.markForCheck();
          },
        });
      return;
    }

    for (const file of validFiles) {
      this.pendingImages.push({ file, previewUrl: URL.createObjectURL(file) });
    }
  }

  moveExistingImage(index: number, delta: -1 | 1): void {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= this.noteImages.length) return;

    const reordered = [...this.noteImages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    if (this.editingNote && this.isNumericId(this.editingNote.id) && this.authService.isAuthenticated()) {
      const noteId = Number(this.editingNote.id);
      this.imageUploading = true;
      this.notesService.reorderNoteImages(noteId, reordered.map((img) => img.id)).subscribe({
        next: (updated) => {
          this.noteImages = updated;
          this.imagesUpdated.emit({ noteId: String(noteId), images: updated });
          this.imageUploading = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.imageUploading = false;
          this.imageError = this.authService.extractErrorMessage(err, 'Failed to reorder images.');
          this.cdr.markForCheck();
        },
      });
    }
  }

  deleteExistingImage(image: NoteImageResponse): void {
    if (!this.editingNote || !this.isNumericId(this.editingNote.id)) return;
    const noteId = Number(this.editingNote.id);

    this.imageUploading = true;
    this.notesService.deleteNoteImage(noteId, image.id).subscribe({
      next: () => {
        this.noteImages = this.noteImages.filter((img) => img.id !== image.id);
        this.imagesUpdated.emit({ noteId: String(noteId), images: this.noteImages });
        this.imageUploading = false;
        this.notify.emit('Image removed.');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.imageUploading = false;
        this.imageError = this.authService.extractErrorMessage(err, 'Failed to delete image.');
        this.cdr.markForCheck();
      },
    });
  }

  movePendingImage(index: number, delta: -1 | 1): void {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= this.pendingImages.length) return;
    const [moved] = this.pendingImages.splice(index, 1);
    this.pendingImages.splice(targetIndex, 0, moved);
  }

  removePendingImage(index: number): void {
    const [removed] = this.pendingImages.splice(index, 1);
    if (removed) {
      URL.revokeObjectURL(removed.previewUrl);
    }
  }

  onSubmitNote(): void {
    if (this.noteForm.invalid || this.isSubmitting) {
      this.noteForm.markAllAsTouched();
      return;
    }

    if (!this.authService.isAuthenticated()) {
      this.notify.emit('Please sign in first to save notes to the server.');
      return;
    }

    const raw = this.noteForm.getRawValue();
    const price = Number(raw.price);
    const originalPrice =
      raw.originalPrice && Number(raw.originalPrice) >= price ? Number(raw.originalPrice) : null;

    if (this.editingNote && this.isNumericId(this.editingNote.id)) {
      const noteId = Number(this.editingNote.id);
      const updatePayload: NoteUpdatePayload = {
        category_id: Number(raw.categoryId),
        title: raw.title.trim(),
        summary: raw.summary.trim(),
        description: raw.summary.trim(),
        semester: raw.semester.trim() || null,
        institution_name: raw.university.trim() || null,
        note_type: raw.noteType,
        exam_year: raw.noteType === 'past_question' && raw.examYear ? Number(raw.examYear) : null,
        subject_code: raw.noteType === 'past_question' ? raw.subjectCode.trim() || null : null,
        pages: Number(raw.pages),
        price,
        original_price: originalPrice,
        status: raw.status,
      };

      this.isSubmitting = true;
      const pendingFiles = [...this.selectedFiles];
      this.notesService.updateNote(noteId, updatePayload).subscribe({
        next: (updated) => {
          const filesUpload$ = pendingFiles.length
            ? from(pendingFiles).pipe(
                concatMap((item, index) =>
                  this.notesService.uploadNoteFile(
                    noteId,
                    item.file,
                    index === 0 && this.noteFiles.length === 0,
                    item.examYear,
                    item.fileName,
                    item.semester,
                    item.subjectCode,
                  ),
                ),
                toArray(),
              )
            : of([] as NoteFileResponse[]);

          filesUpload$.subscribe({
            next: (uploadedFiles) => {
              this.isSubmitting = false;
              this.selectedFiles = [];
              this.noteFiles = [...this.noteFiles, ...uploadedFiles];
              const uploadedIds = new Set(uploadedFiles.map((f) => f.id));
              const mergedFiles = [
                ...this.noteFiles.filter((f) => !uploadedIds.has(f.id)),
                ...uploadedFiles,
              ];
              this.saved.emit({
                apiNote: { ...updated, files: mergedFiles },
                isEdit: true,
                course: raw.course,
                university: raw.university,
                color: raw.color,
                badge: raw.badge,
                message: 'Note updated successfully.',
              });
              this.cdr.markForCheck();
            },
            error: (fileErr) => {
              this.isSubmitting = false;
              this.saved.emit({
                apiNote: updated,
                isEdit: true,
                course: raw.course,
                university: raw.university,
                color: raw.color,
                badge: raw.badge,
                message: this.authService.extractErrorMessage(
                  fileErr,
                  'Note updated, but the PDF file failed to upload. Edit the note to retry.',
                ),
              });
              this.cdr.markForCheck();
            },
          });
        },
        error: (err) => {
          this.isSubmitting = false;
          this.notify.emit(this.authService.extractErrorMessage(err, 'Failed to update note.'));
          this.cdr.markForCheck();
        },
      });
      return;
    }

    const createPayload: NoteCreatePayload = {
      category_id: Number(raw.categoryId),
      title: raw.title.trim(),
      summary: raw.summary.trim(),
      description: raw.summary.trim(),
      semester: raw.semester.trim() || null,
      institution_name: raw.university.trim() || null,
      note_type: raw.noteType,
      exam_year: raw.noteType === 'past_question' && raw.examYear ? Number(raw.examYear) : null,
      subject_code: raw.noteType === 'past_question' ? raw.subjectCode.trim() || null : null,
      pages: Number(raw.pages),
      price,
      original_price: originalPrice,
      currency: 'NPR',
      status: raw.status,
      files: [],
    };

    this.isSubmitting = true;
    const pendingFiles = [...this.selectedFiles];
    this.notesService.createNote(createPayload).subscribe({
      next: (created) => {
        const filesToUpload = this.pendingImages.map((p) => p.file);
        const imagesUpload$ = filesToUpload.length
          ? from(filesToUpload).pipe(
              concatMap((file, index) => this.notesService.uploadNoteImage(created.id, file, undefined, index)),
              toArray(),
            )
          : of([] as NoteImageResponse[]);

        const filesUpload$ = pendingFiles.length
          ? from(pendingFiles).pipe(
              concatMap((item, index) =>
                this.notesService.uploadNoteFile(
                  created.id,
                  item.file,
                  index === 0,
                  item.examYear,
                  item.fileName,
                  item.semester,
                  item.subjectCode,
                ),
              ),
              toArray(),
            )
          : of([] as NoteFileResponse[]);

        forkJoin({ files: filesUpload$, images: imagesUpload$ }).subscribe({
          next: ({ files: uploadedFiles, images: uploadedImages }) => {
            this.isSubmitting = false;
            this.selectedFiles = [];
            this.clearPendingImages();
            this.saved.emit({
              apiNote: {
                ...created,
                files: uploadedFiles.length ? uploadedFiles : created.files,
                images: uploadedImages,
              },
              isEdit: false,
              course: raw.course,
              university: raw.university,
              color: raw.color,
              badge: raw.badge,
              message:
                raw.status === 'published'
                  ? 'Your note is now published in your seller catalog.'
                  : 'Your note was saved as a draft.',
            });
            this.cdr.markForCheck();
          },
          error: (uploadErr) => {
            this.isSubmitting = false;
            this.selectedFiles = [];
            this.clearPendingImages();
            this.saved.emit({
              apiNote: created,
              isEdit: false,
              course: raw.course,
              university: raw.university,
              color: raw.color,
              badge: raw.badge,
              message: this.authService.extractErrorMessage(
                uploadErr,
                'Note created, but some files or images failed to upload. Edit the note to retry.',
              ),
            });
            this.cdr.markForCheck();
          },
        });
      },
      error: (err) => {
        this.isSubmitting = false;
        this.notify.emit(this.authService.extractErrorMessage(err, 'Failed to create note.'));
        this.cdr.markForCheck();
      },
    });
  }

  private clearPendingImages(): void {
    for (const item of this.pendingImages) {
      URL.revokeObjectURL(item.previewUrl);
    }
    this.pendingImages = [];
  }

  private isNumericId(id: string): boolean {
    return /^\d+$/.test(id);
  }
}
