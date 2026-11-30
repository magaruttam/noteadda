"""add exam_semesters and exam_papers tables

Revision ID: 282b71f4beb2
Revises: c84e2a19d701
Create Date: 2026-11-30 21:17:08.599164

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '282b71f4beb2'
down_revision: Union[str, Sequence[str], None] = 'c84e2a19d701'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    exam_semesters_table = op.create_table(
        'exam_semesters',
        sa.Column('id', mysql.BIGINT(unsigned=True), autoincrement=True, nullable=False),
        sa.Column('slug', sa.String(length=64), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )
    op.create_table(
        'exam_papers',
        sa.Column('id', mysql.BIGINT(unsigned=True), autoincrement=True, nullable=False),
        sa.Column('semester_id', mysql.BIGINT(unsigned=True), nullable=False),
        sa.Column('exam_year', mysql.SMALLINT(unsigned=True), nullable=False),
        sa.Column('subject_code', sa.String(length=32), nullable=False),
        sa.Column('subject_name', sa.String(length=255), nullable=False),
        sa.Column('pdf_file_key', sa.String(length=512), nullable=False),
        sa.ForeignKeyConstraint(['semester_id'], ['exam_semesters.id'], name='fk_exam_papers_semester', ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('semester_id', 'exam_year', 'subject_code', name='uq_exam_papers_sem_year_code'),
    )
    op.create_index('ix_exam_papers_semester_year', 'exam_papers', ['semester_id', 'exam_year'], unique=False)

    op.bulk_insert(
        exam_semesters_table,
        [
            {'slug': 'first-semester', 'name': 'First Semester'},
            {'slug': 'second-semester', 'name': 'Second Semester'},
            {'slug': 'third-semester', 'name': 'Third Semester'},
            {'slug': 'fourth-semester', 'name': 'Fourth Semester'},
            {'slug': 'fifth-semester', 'name': 'Fifth Semester'},
            {'slug': 'sixth-semester', 'name': 'Sixth Semester'},
        ],
    )


def downgrade() -> None:
    op.drop_index('ix_exam_papers_semester_year', table_name='exam_papers')
    op.drop_table('exam_papers')
    op.drop_table('exam_semesters')
