"""Company profile fields, document paths, and the two save limits."""

import sqlalchemy as sa
from alembic import op

revision = "0018_builder_profile"
down_revision = "0017_builder_visit_saves"
branch_labels = None
depends_on = None


def _has_column(bind, table: str, column: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column"
        ),
        {"table": table, "column": column},
    ).scalar()
    return bool(found)


def _has_table(bind, table: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table"
        ),
        {"table": table},
    ).scalar()
    return bool(found)


def _attempt_table(name: str, constraint: str, index: str) -> None:
    op.create_table(
        name,
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=constraint),
    )
    op.create_index(index, name, ["user_id", "created_at"])


def upgrade() -> None:
    bind = op.get_bind()
    text_columns = (
        ("contact_name", 120),
        ("business_email", 255),
        ("business_phone", 32),
        ("address", 200),
        ("website", 160),
        ("cin", 40),
        ("rera_no", 80),
        ("gstin", 20),
    )
    for name, length in text_columns:
        if not _has_column(bind, "builders", name):
            op.add_column(
                "builders",
                sa.Column(name, sa.String(length), nullable=False, server_default=""),
            )
    if not _has_column(bind, "builders", "logo_path"):
        op.add_column("builders", sa.Column("logo_path", sa.String(255), nullable=True))
    if not _has_column(bind, "builders", "profile_saved"):
        op.add_column(
            "builders",
            sa.Column("profile_saved", sa.SmallInteger(), nullable=False, server_default="0"),
        )
    if not _has_table(bind, "builder_documents"):
        op.create_table(
            "builder_documents",
            sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
            sa.Column("builder_id", sa.BigInteger(), nullable=False),
            sa.Column("kind", sa.String(20), nullable=False),
            sa.Column("file_name", sa.String(160), nullable=False),
            sa.Column("file_path", sa.String(255), nullable=False),
            sa.Column("status", sa.String(40), nullable=False, server_default="Pending"),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["builder_id"],
                ["builders.id"],
                name="fk_builder_documents_builder_id",
            ),
            sa.UniqueConstraint("builder_id", "kind", name="uq_builder_documents_builder_kind"),
        )
    if not _has_table(bind, "builder_profile_attempts"):
        _attempt_table(
            "builder_profile_attempts",
            "fk_builder_profile_attempts_user_id",
            "ix_builder_profile_attempts_user_id_created_at",
        )
    if not _has_table(bind, "builder_upload_attempts"):
        _attempt_table(
            "builder_upload_attempts",
            "fk_builder_upload_attempts_user_id",
            "ix_builder_upload_attempts_user_id_created_at",
        )


def downgrade() -> None:
    op.drop_index(
        "ix_builder_upload_attempts_user_id_created_at",
        table_name="builder_upload_attempts",
    )
    op.drop_table("builder_upload_attempts")
    op.drop_index(
        "ix_builder_profile_attempts_user_id_created_at",
        table_name="builder_profile_attempts",
    )
    op.drop_table("builder_profile_attempts")
    op.drop_table("builder_documents")
    for name in (
        "profile_saved",
        "logo_path",
        "gstin",
        "rera_no",
        "cin",
        "website",
        "address",
        "business_phone",
        "business_email",
        "contact_name",
    ):
        op.drop_column("builders", name)
