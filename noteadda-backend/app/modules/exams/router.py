from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.modules.auth.router import _set_auth_cookie
from app.modules.auth.service import auth_service
from app.modules.exams.schemas import (
    ExamAccessLoginRequest,
    ExamAccessLoginResponse,
    ExamPaperResponse,
    ExamSemesterResponse,
    ExamYearSummaryResponse,
)
from app.modules.exams.service import exam_service
from app.modules.users.models import User
from app.modules.users.schemas import UserResponse

router = APIRouter()

EXAM_ADMIN_EMAIL = "pulamimagaruttam@gmail.com"


def require_exam_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.email.strip().lower() != EXAM_ADMIN_EMAIL:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to modify exam papers.",
        )
    return current_user


@router.post("/access-login", response_model=ExamAccessLoginResponse)
async def exam_access_login(
    payload: ExamAccessLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Verify email, username, and dob to grant access to exam papers and set auth cookie."""
    user = await exam_service.authenticate_exam_access(
        db,
        email=payload.email,
        username=payload.username,
        dob=payload.dob,
    )
    token = await auth_service.issue_token_for_user(user)
    _set_auth_cookie(response, token.access_token, remember=True)
    return ExamAccessLoginResponse(
        access_token=token.access_token,
        token_type=token.token_type,
        user=UserResponse.model_validate(user),
    )


@router.get("/semesters", response_model=list[ExamSemesterResponse])
async def list_semesters(db: AsyncSession = Depends(get_db)):
    """List all exam semesters."""
    return await exam_service.list_semesters(db)


@router.get("/semesters/{semester_slug}/years", response_model=list[ExamYearSummaryResponse])
async def list_semester_years(
    semester_slug: str,
    db: AsyncSession = Depends(get_db),
):
    """List distinct exam years and paper counts for a semester."""
    return await exam_service.list_years_for_semester(db, semester_slug)


@router.get("/papers", response_model=list[ExamPaperResponse])
async def list_papers(
    semester_slug: str | None = Query(default=None),
    exam_year: int | None = Query(default=None, ge=1900, le=2200),
    search: str | None = Query(default=None, min_length=1),
    db: AsyncSession = Depends(get_db),
):
    """Fetch exam papers filtered by optional semester slug, exam year, or search term."""
    return await exam_service.list_papers(
        db,
        semester_slug=semester_slug,
        exam_year=exam_year,
        search=search,
    )


@router.get("/papers/{paper_id}", response_model=ExamPaperResponse)
async def get_paper(
    paper_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Fetch a single exam paper by ID."""
    return await exam_service.get_paper(db, paper_id)


@router.post("/papers", response_model=ExamPaperResponse, status_code=status.HTTP_201_CREATED)
async def create_paper(
    semester_id: int = Form(..., gt=0),
    exam_year: int = Form(..., ge=1900, le=2200),
    subject_code: str = Form(..., min_length=1, max_length=32),
    subject_name: str = Form(..., min_length=1, max_length=255),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_exam_admin),
):
    """Upload a new exam paper PDF and store its metadata."""
    return await exam_service.create_paper(
        db,
        semester_id=semester_id,
        exam_year=exam_year,
        subject_code=subject_code,
        subject_name=subject_name,
        file=file,
    )


@router.put("/papers/{paper_id}", response_model=ExamPaperResponse)
async def update_paper(
    paper_id: int,
    semester_id: int = Form(..., gt=0),
    exam_year: int = Form(..., ge=1900, le=2200),
    subject_code: str = Form(..., min_length=1, max_length=32),
    subject_name: str = Form(..., min_length=1, max_length=255),
    file: UploadFile | None = File(default=None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_exam_admin),
):
    """Update an exam paper's metadata and optionally replace its PDF file."""
    return await exam_service.update_paper(
        db,
        paper_id,
        semester_id=semester_id,
        exam_year=exam_year,
        subject_code=subject_code,
        subject_name=subject_name,
        file=file,
    )


@router.delete("/papers/{paper_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_paper(
    paper_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_exam_admin),
):
    """Delete an exam paper and its stored PDF object."""
    await exam_service.delete_paper(db, paper_id)
