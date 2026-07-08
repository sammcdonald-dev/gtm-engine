from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..gtm.engine import build_plan
from ..models import GTMPlan, User, Workspace
from ..schemas import GTMPlanCreateIn, GTMPlanOut


def create_plan(db: Session, workspace: Workspace, user: User, payload: GTMPlanCreateIn) -> GTMPlanOut:
    inputs = payload.model_dump()
    plan = build_plan(inputs)
    record = GTMPlan(
        workspace_id=workspace.id,
        user_id=user.id,
        business_name=payload.business_name,
        business_model=payload.business_model,
        industry=payload.industry,
        target_market=payload.target_market,
        stage=payload.stage,
        budget_band=payload.budget_band,
        inputs=inputs,
        plan=plan,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return GTMPlanOut.model_validate(record)


def list_plans(db: Session, workspace: Workspace) -> list[GTMPlanOut]:
    plans = db.query(GTMPlan).filter(GTMPlan.workspace_id == workspace.id).order_by(GTMPlan.created_at.desc()).all()
    return [GTMPlanOut.model_validate(p) for p in plans]


def get_plan(db: Session, workspace: Workspace, plan_id: int) -> GTMPlanOut:
    plan = db.get(GTMPlan, plan_id)
    if plan is None or plan.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Plan not found")
    return GTMPlanOut.model_validate(plan)
