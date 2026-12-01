"""add note_type exam_year subject_code to notes

Revision ID: 1528186a7654
Revises: 1e1c343d7733
Create Date: 2026-12-01 12:03:05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '1528186a7654'
down_revision: Union[str, Sequence[str], None] = '1e1c343d7733'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add note_type, exam_year, and subject_code columns to notes."""
    op.add_column(
        'notes',
        sa.Column(
            'note_type',
            sa.Enum('study_note', 'past_question', name='note_type_enum'),
            server_default=sa.text("'study_note'"),
            nullable=False,
        ),
    )
    op.add_column(
        'notes',
        sa.Column('exam_year', mysql.SMALLINT(unsigned=True), nullable=True),
    )
    op.add_column(
        'notes',
        sa.Column('subject_code', sa.String(length=32), nullable=True),
    )
    op.create_index('idx_notes_type_year', 'notes', ['note_type', 'exam_year'], unique=False)


def downgrade() -> None:
    """Remove note_type, exam_year, and subject_code columns from notes."""
    op.drop_index('idx_notes_type_year', table_name='notes')
    op.drop_column('notes', 'subject_code')
    op.drop_column('notes', 'exam_year')
    op.drop_column('notes', 'note_type')
