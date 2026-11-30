from datetime import date
import logging
from fastapi import HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.exams.models import ExamPaper, ExamSemester
from app.modules.exams.repository import exam_repository
from app.modules.exams.schemas import ExamYearSummaryResponse
from app.modules.users.models import User
from app.storage.service import storage_service

logger = logging.getLogger(__name__)


class ExamService:
    """Business logic and R2 storage orchestration for exam semesters and papers."""

    async def authenticate_exam_access(
        self,
        db: AsyncSession,
        *,
        email: str,
        username: str,
        dob: date,
    ) -> User:
        user = await exam_repository.get_user_by_exam_credentials(
            db,
            email=email,
            username=username,
            dob=dob,
        )
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email, username, or date of birth.",
            )
        return user

    async def list_semesters(self, db: AsyncSession) -> list[ExamSemester]:
        return await exam_repository.list_semesters(db)

    async def list_years_for_semester(
        self,
        db: AsyncSession,
        semester_slug: str,
    ) -> list[ExamYearSummaryResponse]:
        semester = await exam_repository.get_semester_by_slug(db, semester_slug)
        if semester is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exam semester not found.",
            )
        rows = await exam_repository.list_years_for_semester(db, semester.id)
        return [ExamYearSummaryResponse(exam_year=year, paper_count=count) for year, count in rows]

    async def list_papers(
        self,
        db: AsyncSession,
        *,
        semester_slug: str | None = None,
        exam_year: int | None = None,
        search: str | None = None,
    ) -> list[ExamPaper]:
        semester_id: int | None = None
        if semester_slug is not None:
            semester = await exam_repository.get_semester_by_slug(db, semester_slug)
            if semester is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Exam semester not found.",
                )
            semester_id = semester.id

        return await exam_repository.list_papers(
            db,
            semester_id=semester_id,
            exam_year=exam_year,
            search=search,
        )

    async def get_paper(self, db: AsyncSession, paper_id: int) -> ExamPaper:
        paper = await exam_repository.get_paper_by_id(db, paper_id)
        if paper is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exam paper not found.",
            )
        return paper

    async def create_paper(
        self,
        db: AsyncSession,
        *,
        semester_id: int,
        exam_year: int,
        subject_code: str,
        subject_name: str,
        file: UploadFile,
    ) -> ExamPaper:
        normalized_code, normalized_name = self._validate_paper_fields(
            exam_year=exam_year,
            subject_code=subject_code,
            subject_name=subject_name,
        )
        semester = await exam_repository.get_semester_by_id(db, semester_id)
        if semester is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected exam semester not found.",
            )

        duplicate = await exam_repository.find_duplicate_paper(
            db,
            semester_id=semester_id,
            exam_year=exam_year,
            subject_code=normalized_code,
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Paper '{normalized_code}' already exists for {semester.name} ({exam_year}).",
            )

        uploaded = await storage_service.upload_file(
            file,
            folder=f"exams/{semester.slug}/{exam_year}",
        )

        paper = ExamPaper(
            semester_id=semester_id,
            exam_year=exam_year,
            subject_code=normalized_code,
            subject_name=normalized_name,
            pdf_file_key=uploaded.key,
        )

        try:
            return await exam_repository.create_paper(db, paper)
        except Exception:
            await self._cleanup_r2_object(uploaded.key)
            raise

    async def update_paper(
        self,
        db: AsyncSession,
        paper_id: int,
        *,
        semester_id: int,
        exam_year: int,
        subject_code: str,
        subject_name: str,
        file: UploadFile | None = None,
    ) -> ExamPaper:
        paper = await self.get_paper(db, paper_id)
        normalized_code, normalized_name = self._validate_paper_fields(
            exam_year=exam_year,
            subject_code=subject_code,
            subject_name=subject_name,
        )

        semester = await exam_repository.get_semester_by_id(db, semester_id)
        if semester is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected exam semester not found.",
            )

        duplicate = await exam_repository.find_duplicate_paper(
            db,
            semester_id=semester_id,
            exam_year=exam_year,
            subject_code=normalized_code,
            exclude_paper_id=paper_id,
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Paper '{normalized_code}' already exists for {semester.name} ({exam_year}).",
            )

        old_key = paper.pdf_file_key
        new_key: str | None = None

        if file is not None and file.filename:
            uploaded = await storage_service.upload_file(
                file,
                folder=f"exams/{semester.slug}/{exam_year}",
            )
            new_key = uploaded.key

        try:
            paper.semester_id = semester_id
            paper.exam_year = exam_year
            paper.subject_code = normalized_code
            paper.subject_name = normalized_name
            if new_key is not None:
                paper.pdf_file_key = new_key

            await db.flush()
            await db.refresh(paper, attribute_names=["semester"])
        except Exception:
            if new_key is not None:
                await self._cleanup_r2_object(new_key)
            raise

        if new_key is not None and old_key and old_key != new_key:
            await self._cleanup_r2_object(old_key)

        return paper

    async def delete_paper(self, db: AsyncSession, paper_id: int) -> None:
        paper = await self.get_paper(db, paper_id)
        file_key = paper.pdf_file_key
        await exam_repository.delete_paper(db, paper)
        if file_key:
            await self._cleanup_r2_object(file_key)

    def _validate_paper_fields(
        self,
        *,
        exam_year: int,
        subject_code: str,
        subject_name: str,
    ) -> tuple[str, str]:
        if exam_year < 1900 or exam_year > 2200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Exam year must be between 1900 and 2200.",
            )
        normalized_code = subject_code.strip().upper()
        normalized_name = subject_name.strip()
        if not normalized_code or len(normalized_code) > 32:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Subject code is required (max 32 characters).",
            )
        if not normalized_name or len(normalized_name) > 255:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Subject name is required (max 255 characters).",
            )
        return normalized_code, normalized_name

    async def _cleanup_r2_object(self, key: str) -> None:
        try:
            await storage_service.delete_object(key)
        except Exception as exc:  # pragma: no cover - best-effort cleanup
            logger.warning("Failed to delete R2 object '%s': %s", key, exc)


exam_service = ExamService()
