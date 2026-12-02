import enum
from sqlalchemy import Column, Integer, String, Text, Float, DateTime, Enum, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class RoleEnum(str, enum.Enum):
    admin  = "admin"
    member = "member"


class PriorityEnum(str, enum.Enum):
    low    = "low"
    medium = "medium"
    high   = "high"


class StatusEnum(str, enum.Enum):
    todo        = "todo"
    in_progress = "in_progress"
    done        = "done"


class User(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String(100), nullable=False)
    email           = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())

    # Profile fields
    bio             = Column(Text,        nullable=True)

    # Location fields (for team map / timezone-aware scheduling)
    city            = Column(String(100), nullable=True)
    country         = Column(String(100), nullable=True)
    timezone        = Column(String(60),  nullable=True)
    latitude        = Column(Float,       nullable=True)
    longitude       = Column(Float,       nullable=True)

    memberships    = relationship("ProjectMember", back_populates="user", cascade="all, delete-orphan")
    assigned_tasks = relationship("Task", foreign_keys="Task.assigned_to", back_populates="assignee")
    created_tasks  = relationship("Task", foreign_keys="Task.created_by",  back_populates="creator")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    token_hash = Column(String(64), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(Integer, nullable=False)


class Project(Base):
    __tablename__ = "projects"

    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    created_by  = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())

    owner   = relationship("User", foreign_keys=[created_by])
    members = relationship("ProjectMember", back_populates="project", cascade="all, delete-orphan")
    tasks   = relationship("Task", back_populates="project", cascade="all, delete-orphan")


class ProjectMember(Base):
    __tablename__ = "project_members"

    id         = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    user_id    = Column(Integer, ForeignKey("users.id",    ondelete="CASCADE"), nullable=False)
    role       = Column(Enum(RoleEnum), default=RoleEnum.member, nullable=False)
    joined_at  = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="members")
    user    = relationship("User",    back_populates="memberships")


class Task(Base):
    __tablename__ = "tasks"

    id          = Column(Integer, primary_key=True, index=True)
    title       = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    due_date    = Column(DateTime(timezone=True), nullable=True)
    priority    = Column(Enum(PriorityEnum), default=PriorityEnum.medium, nullable=False)
    status      = Column(Enum(StatusEnum),   default=StatusEnum.todo,    nullable=False)
    project_id  = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id",    ondelete="SET NULL"), nullable=True)
    created_by  = Column(Integer, ForeignKey("users.id",    ondelete="SET NULL"), nullable=True)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())
    updated_at  = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    project  = relationship("Project", back_populates="tasks")
    assignee = relationship("User", foreign_keys=[assigned_to], back_populates="assigned_tasks")
    creator  = relationship("User", foreign_keys=[created_by],  back_populates="created_tasks")