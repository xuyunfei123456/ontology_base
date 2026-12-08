from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import inspect as sa_inspect, or_, text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session
from typing import Optional
from app.deps import get_db, get_current_user, require_admin, require_editor
from app.models.entity import Entity
from app.models.user import User
from app.services.ontology_access import GrantDenied, require_project_grant
from app.services.publication.working_copy import OntologyWorkingCopyService
from app.schemas.entity import EntityCreate, EntityUpdate, EntityOut
import uuid

router = APIRouter()


def _grant(db: Session, actor: User, ontology_id: str, capability: str) -> dict:
    try:
        return require_project_grant(db, actor, ontology_id, capability)
    except GrantDenied as exc:
        raise HTTPException(status_code=404, detail="ONTOLOGY_NOT_FOUND") from exc

@router.get("")
def list_entities(
    ontology_id: str,
    page: Optional[int] = Query(None, ge=1),
    page_size: Optional[int] = Query(None, ge=1, le=200),
    search: Optional[str] = None,
    type: Optional[str] = None,
    sort_by: Optional[str] = None,
    sort_dir: str = Query("asc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _grant(db, current_user, ontology_id, "read")
    base_q = db.query(Entity).filter(Entity.ontology_id == ontology_id)
    if page is None and page_size is None:
        items = base_q.all()
        return {"data": [EntityOut.model_validate(e).model_dump() for e in items]}

    type_rows = (
        db.query(Entity.type)
        .filter(Entity.ontology_id == ontology_id, Entity.type.isnot(None), Entity.type != "")
        .distinct()
        .all()
    )
    types = sorted(row[0] for row in type_rows if row[0])

    q = base_q
    if type:
        q = q.filter(Entity.type == type)
    if search and search.strip():
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Entity.name_cn.ilike(like),
                Entity.name_en.ilike(like),
                Entity.name_abbr.ilike(like),
                Entity.type.ilike(like),
                Entity.canonical_id.ilike(like),
            )
        )

    total = q.count()
    sort_map = {
        "name_cn": Entity.name_cn,
        "abbr": Entity.name_abbr,
        "name_abbr": Entity.name_abbr,
        "name_en": Entity.name_en,
        "canonical_id": Entity.canonical_id,
        "type": Entity.type,
        "description": Entity.description,
        "confidence": Entity.confidence,
        "created_at": Entity.created_at,
    }
    col = sort_map.get(sort_by or "name_cn", Entity.name_cn)
    order_col = col.desc() if sort_dir == "desc" else col.asc()

    p = page or 1
    ps = page_size or 20
    items = q.order_by(order_col, Entity.id.asc()).offset((p - 1) * ps).limit(ps).all()
    return {
        "data": {
            "items": [EntityOut.model_validate(e).model_dump() for e in items],
            "total": total,
            "page": p,
            "page_size": ps,
            "types": types,
        }
    }

@router.post("", status_code=201)
def create_entity(ontology_id: str, body: EntityCreate, db: Session = Depends(get_db), current_user: User = Depends(require_editor)):
    _grant(db, current_user, ontology_id, "edit")
    def _write():
        data = {k: v for k, v in body.model_dump().items() if v is not None}
        e = Entity(id=str(uuid.uuid4()), ontology_id=ontology_id, **data)
        db.add(e); db.flush()
        return {"data": EntityOut.model_validate(e).model_dump()}
    return OntologyWorkingCopyService.mutate(db, ontology_id=ontology_id, actor_id=current_user.id, operation="entity.create", callback=_write)

@router.get("/{entity_id}")
def get_entity(ontology_id: str, entity_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _grant(db, current_user, ontology_id, "read")
    e = db.query(Entity).filter(Entity.id == entity_id, Entity.ontology_id == ontology_id).first()
    if not e:
        raise HTTPException(404, "Not found")
    return {"data": EntityOut.model_validate(e).model_dump()}

@router.put("/{entity_id}")
def update_entity(ontology_id: str, entity_id: str, body: EntityUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_editor)):
    _grant(db, current_user, ontology_id, "edit")
    e = db.query(Entity).filter(Entity.id == entity_id, Entity.ontology_id == ontology_id).first()
    if not e:
        raise HTTPException(404, "Not found")
    def _write():
        for k, v in body.model_dump(exclude_none=True).items():
            setattr(e, k, v)
        db.flush()
        return {"data": EntityOut.model_validate(e).model_dump()}
    return OntologyWorkingCopyService.mutate(db, ontology_id=ontology_id, actor_id=current_user.id, operation="entity.update", callback=_write)

@router.delete("/{entity_id}", status_code=204)
def delete_entity(ontology_id: str, entity_id: str, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    _grant(db, current_user, ontology_id, "edit")
    e = db.query(Entity).filter(Entity.id == entity_id, Entity.ontology_id == ontology_id).first()
    if not e:
        raise HTTPException(404, "Not found")
    def _write():
        # Clean up RESTRICT foreign-key dependents before deleting the entity:
        # entity_instance_relations -> entity_instances & relations,
        # entity_instances -> entities, entity_property_definitions -> entities,
        # ontology_migration_findings -> entities, relations -> entities.
        existing_tables = set(sa_inspect(db.get_bind()).get_table_names())
        params = {"eid": entity_id, "oid": ontology_id}
        if "entity_instance_relations" in existing_tables:
            db.execute(
                text(
                    "DELETE FROM entity_instance_relations "
                    "WHERE ontology_id = :oid AND ("
                    "  source_instance_id IN (SELECT id FROM entity_instances WHERE entity_id = :eid AND ontology_id = :oid) "
                    "  OR target_instance_id IN (SELECT id FROM entity_instances WHERE entity_id = :eid AND ontology_id = :oid) "
                    "  OR relation_definition_id IN (SELECT id FROM relations WHERE ontology_id = :oid AND (source_entity = :eid OR target_entity = :eid))"
                    ")"
                ),
                params,
            )
        if "entity_instances" in existing_tables:
            db.execute(
                text("DELETE FROM entity_instances WHERE entity_id = :eid AND ontology_id = :oid"),
                params,
            )
        if "entity_property_definitions" in existing_tables:
            db.execute(
                text("DELETE FROM entity_property_definitions WHERE entity_id = :eid AND ontology_id = :oid"),
                params,
            )
        if "ontology_migration_findings" in existing_tables:
            db.execute(
                text("DELETE FROM ontology_migration_findings WHERE entity_id = :eid AND ontology_id = :oid"),
                params,
            )
        if "relations" in existing_tables:
            db.execute(
                text("DELETE FROM relations WHERE ontology_id = :oid AND (source_entity = :eid OR target_entity = :eid)"),
                params,
            )
        db.delete(e)
        db.flush()
    try:
        return OntologyWorkingCopyService.mutate(db, ontology_id=ontology_id, actor_id=current_user.id, operation="entity.delete", callback=_write)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="ENTITY_HAS_DEPENDENT_DATA") from exc
    except DBAPIError as exc:
        db.rollback()
        if "DEFINITION_IN_USE" in str(exc):
            raise HTTPException(status_code=409, detail="ENTITY_IN_PUBLISHED_RELEASE") from exc
        raise

@router.get("/{entity_id}/instances")
def list_entity_instances(
    ontology_id: str,
    entity_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """概念实体下挂的行级实例数据（Pipeline Mapping 与简易 LLM 提取共用同一张表）"""
    _grant(db, current_user, ontology_id, "read")
    from app.models.entity_instance import EntityInstance

    entity = db.query(Entity).filter(
        Entity.id == entity_id, Entity.ontology_id == ontology_id
    ).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")

    instances = db.query(EntityInstance).filter(
        EntityInstance.entity_id == entity_id, EntityInstance.ontology_id == ontology_id
    ).order_by(EntityInstance.created_at).all()

    return {"data": [
        {"id": i.id, "row_identity": i.row_identity, "row_data": i.row_data, "created_at": i.created_at.isoformat()}
        for i in instances
    ]}
