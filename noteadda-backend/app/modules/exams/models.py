from sqlalchemy import ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.dialects.mysql import BIGINT, SMALLINT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class ExamSemester(Base):
    """Semester lookup table for past exam papers."""

    __tablename__ = "exam_semesters"

    id: Mapped[int] = mapped_column(BIGINT(unsigned=True), primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)

    papers: Mapped[list["ExamPaper"]] = relationship("ExamPaper", back_populates="semester")


class ExamPaper(Base):
    """Past exam paper metadata and R2 file key."""

    __tablename__ = "exam_papers"
    __table_args__ = (
        Index("ix_exam_papers_semester_year", "semester_id", "exam_year"),
        UniqueConstraint(
            "semester_id",
            "exam_year",
            "subject_code",
            name="uq_exam_papers_sem_year_code",
        ),
    )

    id: Mapped[int] = mapped_column(BIGINT(unsigned=True), primary_key=True, autoincrement=True)
    semester_id: Mapped[int] = mapped_column(
        BIGINT(unsigned=True),
        ForeignKey("exam_semesters.id", name="fk_exam_papers_semester", ondelete="RESTRICT"),
        nullable=False,
    )
    exam_year: Mapped[int] = mapped_column(SMALLINT(unsigned=True), nullable=False)
    subject_code: Mapped[str] = mapped_column(String(32), nullable=False)
    subject_name: Mapped[str] = mapped_column(String(255), nullable=False)
    pdf_file_key: Mapped[str] = mapped_column(String(512), nullable=False)

    semester: Mapped["ExamSemester"] = relationship("ExamSemester", back_populates="papers")
