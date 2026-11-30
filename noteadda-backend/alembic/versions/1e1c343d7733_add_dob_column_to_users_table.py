"""add dob column to users table

Revision ID: 1e1c343d7733
Revises: 282b71f4beb2
Create Date: 2026-11-30 21:25:19.290897

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '1e1c343d7733'
down_revision: Union[str, Sequence[str], None] = '282b71f4beb2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('dob', sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'dob')
