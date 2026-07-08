from sqlalchemy.orm import Session

from ..models import ScheduleConfig, User, Workspace
from ..schemas import ScheduleConfigIn


def get_or_create(db: Session, workspace: Workspace, user: User) -> ScheduleConfig:
    cfg = db.query(ScheduleConfig).filter(ScheduleConfig.workspace_id == workspace.id).first()
    if cfg is None:
        cfg = ScheduleConfig(workspace_id=workspace.id, user_id=user.id)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


def update(db: Session, workspace: Workspace, user: User, payload: ScheduleConfigIn) -> ScheduleConfig:
    cfg = get_or_create(db, workspace, user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(cfg, field, value)
    db.commit()
    db.refresh(cfg)
    return cfg
