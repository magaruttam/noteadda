from datetime import date
from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field

from app.modules.users.schemas import UserResponse
from app.storage.service import storage_service


class ExamAccessLoginRequest(BaseModel):
    email: EmailStr
    username: str = Field(min_length=1, max_length=100)
    dob: date


class ExamAccessLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ExamSemesterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str


class ExamYearSummaryResponse(BaseModel):
    exam_year: int
    paper_count: int


class ExamPaperResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    semester_id: int
    exam_year: int
    subject_code: str
    subject_name: str
    pdf_file_key: str
    semester: ExamSemesterResponse | None = None

    @computed_field
    @property
    def pdf_url(self) -> str:
        return storage_service.get_public_url(self.pdf_file_key)
