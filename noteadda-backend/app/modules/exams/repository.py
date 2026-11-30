from datetime import date
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.exams.models import ExamPaper, ExamSemester
from app.modules.users.models import User


class ExamRepository:
    """Async repository for exam_semesters and exam_papers queries."""

    async def get_user_by_exam_credentials(
        self,
        db: AsyncSession,
        *,
        email: str,
        username: str,
        dob: date,
    ) -> User | None:
        stmt = select(User).where(
            func.lower(User.email) == email.strip().lower(),
            func.lower(User.username) == username.strip().lower(),
            User.dob == dob,
            User.is_active.is_(True),
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_semesters(self, db: AsyncSession) -> list[ExamSemester]:
        stmt = select(ExamSemester).order_by(ExamSemester.id.asc())
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def get_semester_by_id(self, db: AsyncSession, semester_id: int) -> ExamSemester | None:
        stmt = select(ExamSemester).where(ExamSemester.id == semester_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_semester_by_slug(self, db: AsyncSession, slug: str) -> ExamSemester | None:
        stmt = select(ExamSemester).where(ExamSemester.slug == slug)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_years_for_semester(
        self,
        db: AsyncSession,
        semester_id: int,
    ) -> list[tuple[int, int]]:
        stmt = (
            select(ExamPaper.exam_year, func.count(ExamPaper.id))
            .where(ExamPaper.semester_id == semester_id)
            .group_by(ExamPaper.exam_year)
            .order_by(ExamPaper.exam_year.desc())
        )
        result = await db.execute(stmt)
        return [(int(row[0]), int(row[1])) for row in result.all()]

    async def list_papers(
        self,
        db: AsyncSession,
        *,
        semester_id: int | None = None,
        exam_year: int | None = None,
        search: str | None = None,
    ) -> list[ExamPaper]:
        stmt = (
            select(ExamPaper)
            .options(selectinload(ExamPaper.semester))
            .order_by(ExamPaper.exam_year.desc(), ExamPaper.subject_code.asc(), ExamPaper.id.desc())
        )
        if semester_id is not None:
            stmt = stmt.where(ExamPaper.semester_id == semester_id)
        if exam_year is not None:
            stmt = stmt.where(ExamPaper.exam_year == exam_year)
        if search:
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    ExamPaper.subject_name.ilike(pattern),
                    ExamPaper.subject_code.ilike(pattern),
                )
            )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def get_paper_by_id(self, db: AsyncSession, paper_id: int) -> ExamPaper | None:
        stmt = (
            select(ExamPaper)
            .options(selectinload(ExamPaper.semester))
            .where(ExamPaper.id == paper_id)
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def find_duplicate_paper(
        self,
        db: AsyncSession,
        *,
        semester_id: int,
        exam_year: int,
        subject_code: str,
        exclude_paper_id: int | None = None,
    ) -> ExamPaper | None:
        stmt = select(ExamPaper).where(
            ExamPaper.semester_id == semester_id,
            ExamPaper.exam_year == exam_year,
            ExamPaper.subject_code == subject_code,
        )
        if exclude_paper_id is not None:
            stmt = stmt.where(ExamPaper.id != exclude_paper_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def create_paper(self, db: AsyncSession, paper: ExamPaper) -> ExamPaper:
        db.add(paper)
        await db.flush()
        await db.refresh(paper, attribute_names=["semester"])
        return paper

    async def delete_paper(self, db: AsyncSession, paper: ExamPaper) -> None:
        await db.delete(paper)
        await db.flush()


exam_repository = ExamRepository()
