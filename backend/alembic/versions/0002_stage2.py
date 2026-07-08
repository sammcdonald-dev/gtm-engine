"""stage 2: branding, client portal, deliverability

Revision ID: 0002
Revises: 0001
Create Date: 2026-07-07 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0002'
down_revision: Union[str, Sequence[str], None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('branding', sa.JSON(), nullable=True))

    op.create_table('client_access',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('workspace_id', sa.Integer(), nullable=False),
    sa.Column('email', sa.String(), nullable=False),
    sa.Column('name', sa.String(), nullable=True),
    sa.Column('token_hash', sa.String(), nullable=False),
    sa.Column('expires_at', sa.DateTime(), nullable=False),
    sa.Column('last_seen_at', sa.DateTime(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['workspace_id'], ['workspaces.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sqlite_autoincrement=True
    )
    with op.batch_alter_table('client_access', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_client_access_workspace_id'), ['workspace_id'], unique=False)
        batch_op.create_unique_constraint('uq_client_access_workspace_email', ['workspace_id', 'email'])

    op.create_table('content_comments',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('content_item_id', sa.Integer(), nullable=False),
    sa.Column('author_kind', sa.String(), nullable=False),
    sa.Column('author_name', sa.String(), nullable=True),
    sa.Column('body', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['content_item_id'], ['content_items.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    with op.batch_alter_table('content_comments', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_content_comments_content_item_id'), ['content_item_id'], unique=False)

    op.create_table('suppression_entries',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('org_id', sa.Integer(), nullable=False),
    sa.Column('email', sa.String(), nullable=False),
    sa.Column('reason', sa.String(), nullable=False),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['org_id'], ['organizations.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    with op.batch_alter_table('suppression_entries', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_suppression_entries_org_id'), ['org_id'], unique=False)
        batch_op.create_unique_constraint('uq_suppression_entries_org_email', ['org_id', 'email'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('suppression_entries')

    with op.batch_alter_table('content_comments', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_content_comments_content_item_id'))
    op.drop_table('content_comments')

    with op.batch_alter_table('client_access', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_client_access_workspace_id'))
    op.drop_table('client_access')

    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.drop_column('branding')
