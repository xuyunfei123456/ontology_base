"""Curated dataset deletion — MinIO object cleanup and legacy-table cleanup"""
import uuid
from datetime import datetime, timezone

import pytest

from app.models.v2.curated import CuratedDataset, CuratedReview
from app.models.v2.dataset import Dataset, DatasetVersion, MediaItem


@pytest.fixture
def curated_client(client, db):
    """v2 curated 路由用模块内 get_db, 需单独覆盖到测试库"""
    from app.main import app
    from app.routers.v2 import curated

    def _override():
        yield db

    app.dependency_overrides[curated.get_db] = _override
    yield client
    app.dependency_overrides.pop(curated.get_db, None)


def _login(client, username, password):
    r = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    return {"Authorization": f"Bearer {r.json()['data']['access_token']}"}


def _make_curated_with_media(db) -> tuple[str, list[str]]:
    ds = Dataset(id=str(uuid.uuid4()), name=f"del-{uuid.uuid4().hex[:6]}", kind="curated")
    db.add(ds)
    db.flush()
    ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=ds.id, version_no=1)
    db.add(ver)
    db.flush()
    uris = [f"s3://curated/{uuid.uuid4().hex}.pdf", f"s3://curated/{uuid.uuid4().hex}.docx"]
    media = MediaItem(
        id=str(uuid.uuid4()), dataset_version_id=ver.id, media_type="pdf",
        storage_uri=uris[0], ocr_result_uri=uris[1],
    )
    db.add(media)
    from tests.v2.source_grants import grant_dataset_to_roles
    grant_dataset_to_roles(db, ds.id, "admin")
    db.commit()
    return ds.id, uris


def test_delete_curated_cleans_up_minio_objects(curated_client, db, admin_user, monkeypatch):
    """Deleting a curated dataset must remove its MediaItem MinIO objects
    (storage_uri and ocr_result_uri) — previously nothing in the delete path
    ever called StorageService.delete_object, leaving them as permanent
    orphaned storage."""
    ds_id, expected_uris = _make_curated_with_media(db)
    deleted = []

    class FakeStorage:
        def delete_object(self, uri):
            deleted.append(uri)

    monkeypatch.setattr("app.services.storage_service.get_storage_service", lambda: FakeStorage())

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{ds_id}", headers=headers)
    assert r.status_code == 204
    assert sorted(deleted) == sorted(expected_uris)


def test_delete_curated_removes_legacy_mirror_row(curated_client, db, admin_user, monkeypatch):
    """Once a dataset has been through review, _ensure_curated_dataset_row
    (and the older /review endpoint) lazily creates a v2_curated_datasets
    row with the SAME id as the real v2_datasets row, purely as an FK bridge
    for CuratedReview. Deleting the dataset must remove that mirror row too
    — previously delete_curated only ever deleted the v2_datasets row and
    the CuratedReview rows, leaving the CuratedDataset mirror as a permanent
    orphan."""
    monkeypatch.setattr("app.services.storage_service.get_storage_service", lambda: object())
    ds_id, _ = _make_curated_with_media(db)
    # simulate what a completed review leaves behind
    db.add(CuratedDataset(id=ds_id, name="mirror", status="approved"))
    db.add(CuratedReview(
        id=str(uuid.uuid4()), curated_dataset_id=ds_id, status="approved",
        decided_at=datetime.now(timezone.utc),
    ))
    db.commit()

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{ds_id}", headers=headers)
    assert r.status_code == 204

    assert db.query(CuratedDataset).filter(CuratedDataset.id == ds_id).first() is None
    assert db.query(CuratedReview).filter(CuratedReview.curated_dataset_id == ds_id).first() is None


def test_delete_curated_survives_minio_failure(curated_client, db, admin_user, monkeypatch):
    """MinIO cleanup is best-effort: a Postgres delete that already committed
    must still return 204 even if object storage cleanup blows up."""
    ds_id, _ = _make_curated_with_media(db)

    class BrokenStorage:
        def delete_object(self, uri):
            raise ConnectionError("minio unreachable")

    monkeypatch.setattr("app.services.storage_service.get_storage_service", lambda: BrokenStorage())

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{ds_id}", headers=headers)
    assert r.status_code == 204


def test_delete_curated_repoints_pipeline_run_to_surviving_input_version(curated_client, db, admin_user):
    """Deleting a curated dataset whose version is referenced by a governed
    PipelineRun must repoint run.dataset_version_id to a surviving input
    version (keeping ck_v2_pipeline_runs_success_completion satisfied)."""
    from app.models.v2.pipeline import Pipeline, PipelineRun, PipelineRunInput
    from tests.v2.source_grants import grant_dataset_to_roles

    raw_ds = Dataset(id=str(uuid.uuid4()), name=f"raw-{uuid.uuid4().hex[:6]}", kind="structured")
    db.add(raw_ds)
    db.flush()
    raw_ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=raw_ds.id, version_no=1)
    db.add(raw_ver)
    grant_dataset_to_roles(db, raw_ds.id, "admin")

    pl = Pipeline(id=str(uuid.uuid4()), name="pl-repoint", source_dataset_id=raw_ds.id)
    db.add(pl)
    db.flush()

    curated_ds = Dataset(
        id=str(uuid.uuid4()),
        name=f"cur-{uuid.uuid4().hex[:6]}",
        kind="curated",
        produced_by_pipeline_id=pl.id,
        produced_from=[raw_ds.id],
    )
    db.add(curated_ds)
    db.flush()
    curated_ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=curated_ds.id, version_no=1)
    db.add(curated_ver)
    pl.target_curated_ids = [curated_ds.id]

    run = PipelineRun(
        id=str(uuid.uuid4()),
        pipeline_id=pl.id,
        status="success",
        finished_at=datetime.now(timezone.utc),
        dataset_version_id=curated_ver.id,
        stats={"meta": {"outputs": [{"curated_dataset_id": curated_ds.id, "curated_dataset_version_id": curated_ver.id}]}},
    )
    db.add(run)
    db.flush()
    db.add(PipelineRunInput(pipeline_run_id=run.id, dataset_version_id=raw_ver.id, input_ordinal=0))
    db.add(PipelineRunInput(
        pipeline_run_id=run.id,
        dataset_version_id=curated_ver.id,
        input_ordinal=1,
        provenance={"pipeline_output": True},
    ))
    db.commit()

    curated_id = curated_ds.id
    curated_ver_id = curated_ver.id
    raw_ver_id = raw_ver.id
    run_id = run.id
    pl_id = pl.id

    headers = _login(curated_client, "admin", "admin123")
    from sqlalchemy import event

    executed_sql: list[str] = []

    def _capture_sql(conn, cursor, statement, parameters, context, executemany):
        executed_sql.append(statement)

    event.listen(db.bind, "before_cursor_execute", _capture_sql)
    try:
        r = curated_client.delete(f"/api/v2/curated/{curated_id}", headers=headers)
    finally:
        event.remove(db.bind, "before_cursor_execute", _capture_sql)
    assert r.status_code == 204, r.text

    # 验证在 autoflush=False 下，UPDATE v2_pipeline_runs 必须在 DELETE FROM v2_dataset_versions 之前执行
    update_idx = next(
        (i for i, sql in enumerate(executed_sql) if sql.lstrip().upper().startswith("UPDATE V2_PIPELINE_RUNS")),
        None,
    )
    delete_ver_idx = next(
        (i for i, sql in enumerate(executed_sql) if sql.lstrip().upper().startswith("DELETE FROM V2_DATASET_VERSIONS")),
        None,
    )
    assert update_idx is not None and delete_ver_idx is not None
    assert update_idx < delete_ver_idx, (
        f"UPDATE v2_pipeline_runs (idx={update_idx}) must run before DELETE FROM v2_dataset_versions (idx={delete_ver_idx})"
    )

    db.expire_all()
    assert db.get(Dataset, curated_id) is None
    assert db.get(DatasetVersion, curated_ver_id) is None
    surviving_run = db.get(PipelineRun, run_id)
    assert surviving_run is not None
    assert surviving_run.status == "success"
    assert surviving_run.dataset_version_id == raw_ver_id
    surviving_pl = db.get(Pipeline, pl_id)
    assert surviving_pl.target_curated_ids == []


def test_delete_curated_deletes_success_run_without_surviving_version(curated_client, db, admin_user):
    """When a success PipelineRun references only the deleted curated version
    and has no surviving replacement version, delete_curated removes that run
    rather than setting dataset_version_id=NULL and tripping
    ck_v2_pipeline_runs_success_completion."""
    from app.models.v2.pipeline import Pipeline, PipelineRun
    from tests.v2.source_grants import grant_dataset_to_roles

    raw_ds = Dataset(id=str(uuid.uuid4()), name=f"raw-nover-{uuid.uuid4().hex[:6]}", kind="structured")
    db.add(raw_ds)
    db.flush()
    grant_dataset_to_roles(db, raw_ds.id, "admin")

    pl = Pipeline(id=str(uuid.uuid4()), name="pl-orphan-run", source_dataset_id=raw_ds.id)
    db.add(pl)
    db.flush()

    curated_ds = Dataset(
        id=str(uuid.uuid4()),
        name=f"cur-{uuid.uuid4().hex[:6]}",
        kind="curated",
        produced_by_pipeline_id=pl.id,
        produced_from=[raw_ds.id],
    )
    db.add(curated_ds)
    db.flush()
    curated_ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=curated_ds.id, version_no=1)
    db.add(curated_ver)

    run = PipelineRun(
        id=str(uuid.uuid4()),
        pipeline_id=pl.id,
        status="success",
        finished_at=datetime.now(timezone.utc),
        dataset_version_id=curated_ver.id,
    )
    db.add(run)
    db.commit()

    curated_id = curated_ds.id
    curated_ver_id = curated_ver.id
    run_id = run.id

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{curated_id}", headers=headers)
    assert r.status_code == 204, r.text

    db.expire_all()
    assert db.get(Dataset, curated_id) is None
    assert db.get(DatasetVersion, curated_ver_id) is None
    assert db.get(PipelineRun, run_id) is None


def test_delete_curated_cleans_all_fk_references(curated_client, db, admin_user):
    """Deleting a curated dataset cleans all dependent rows and nulls nullable
    FK references."""
    from app.models.ontology import OntologyProject
    from app.models.processing_artifact import ProcessingArtifact
    from app.models.v2.curated import CuratedRowEdit
    from app.models.v2.mapping import OntologyLinkMapping, OntologyMapping
    from app.models.v2.pipeline import Pipeline
    from app.models.v2.source_access import SourceAccessGrant
    from tests.v2.source_grants import grant_dataset_to_roles

    curated_ds = Dataset(id=str(uuid.uuid4()), name=f"cur-fk-{uuid.uuid4().hex[:6]}", kind="curated")
    db.add(curated_ds)
    db.flush()
    curated_ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=curated_ds.id, version_no=1)
    db.add(curated_ver)
    grant_dataset_to_roles(db, curated_ds.id, "admin")

    downstream_pl = Pipeline(id=str(uuid.uuid4()), name="downstream-pl", source_dataset_id=curated_ds.id)
    db.add(downstream_pl)

    db.add(CuratedDataset(id=curated_ds.id, name=curated_ds.name, status="approved"))
    review = CuratedReview(
        id=str(uuid.uuid4()),
        curated_dataset_id=curated_ds.id,
        status="approved",
        decided_at=datetime.now(timezone.utc),
    )
    db.add(review)
    db.flush()
    row_edit = CuratedRowEdit(
        id=str(uuid.uuid4()),
        review_id=review.id,
        row_pk="1",
        field_name="name",
        old_value="a",
        new_value="b",
    )
    db.add(row_edit)

    proj = OntologyProject(id=str(uuid.uuid4()), name="ont-fk", domain="d", created_by=admin_user.id)
    db.add(proj)
    db.flush()
    ent_map = OntologyMapping(
        id=str(uuid.uuid4()),
        ontology_id=proj.id,
        curated_dataset_id=curated_ds.id,
        entity_class="EntityA",
        field_mapping={"id": "id"},
    )
    link_map = OntologyLinkMapping(
        id=str(uuid.uuid4()),
        ontology_id=proj.id,
        src_dataset_id=curated_ds.id,
        tgt_dataset_id=curated_ds.id,
        relation_type="REL",
        src_key="id",
        tgt_key="id",
    )
    db.add_all([ent_map, link_map])

    artifact = ProcessingArtifact(
        id=str(uuid.uuid4()),
        dataset_version_id=curated_ver.id,
        processor_version="v1",
        config_hash="a" * 64,
        output_kind="records",
        status="complete",
    )
    db.add(artifact)
    db.commit()

    curated_id = curated_ds.id
    review_id = review.id
    row_edit_id = row_edit.id
    artifact_id = artifact.id
    downstream_pl_id = downstream_pl.id
    ent_map_id = ent_map.id
    link_map_id = link_map.id

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{curated_id}", headers=headers)
    assert r.status_code == 204, r.text

    db.expire_all()
    assert db.get(Dataset, curated_id) is None
    assert db.get(CuratedDataset, curated_id) is None
    assert db.get(CuratedReview, review_id) is None
    assert db.get(CuratedRowEdit, row_edit_id) is None
    assert db.get(ProcessingArtifact, artifact_id) is None
    assert db.query(SourceAccessGrant).filter(SourceAccessGrant.dataset_id == curated_id).count() == 0
    assert db.get(Pipeline, downstream_pl_id).source_dataset_id is None
    assert db.get(OntologyMapping, ent_map_id) is None
    assert db.get(OntologyLinkMapping, link_map_id) is None


def test_delete_curated_blocks_when_referenced_by_semantic_snapshot(curated_client, db, admin_user):
    """Deleting a curated dataset whose version is referenced by an immutable
    SemanticSnapshotInput must fail cleanly with 409 instead of 500."""
    import hashlib
    from sqlalchemy import text
    from app.models.ontology import OntologyProject
    from app.models.semantic_snapshot import SemanticSnapshot, SemanticSnapshotInput
    from app.models.v2.pipeline import Pipeline, PipelineRun, PipelineRunInput
    from tests.v2.source_grants import grant_dataset_to_roles

    pl = Pipeline(id=str(uuid.uuid4()), name="pl-snap")
    db.add(pl)
    db.flush()

    curated_ds = Dataset(
        id=str(uuid.uuid4()),
        name=f"cur-snap-{uuid.uuid4().hex[:6]}",
        kind="curated",
    )
    db.add(curated_ds)
    db.flush()
    curated_ver = DatasetVersion(id=str(uuid.uuid4()), dataset_id=curated_ds.id, version_no=1)
    db.add(curated_ver)
    grant_dataset_to_roles(db, curated_ds.id, "admin")

    run = PipelineRun(
        id=str(uuid.uuid4()),
        pipeline_id=pl.id,
        status="success",
        finished_at=datetime.now(timezone.utc),
        dataset_version_id=curated_ver.id,
    )
    db.add(run)
    db.flush()
    db.add(PipelineRunInput(pipeline_run_id=run.id, dataset_version_id=curated_ver.id, input_ordinal=0))

    proj = OntologyProject(id=str(uuid.uuid4()), name="ont-snap", domain="d", created_by=admin_user.id)
    db.add(proj)
    db.flush()
    manifest = b"{}"
    release_id = str(uuid.uuid4())
    db.execute(
        text(
            "INSERT INTO ontology_releases "
            "(id, ontology_id, version_no, version, manifest_bytes, manifest_projection, schema_hash, status, created_by) "
            "VALUES (:id, :oid, 1, 'v1', :mb, '{}', :sh, 'published', :cb)"
        ),
        {"id": release_id, "oid": proj.id, "mb": manifest, "sh": hashlib.sha256(manifest).digest(), "cb": admin_user.id},
    )
    snap = SemanticSnapshot(
        ontology_release_id=release_id,
        materialization_hash="c" * 64,
        created_by=admin_user.id,
    )
    db.add(snap)
    db.flush()
    db.add(SemanticSnapshotInput(snapshot_id=snap.id, dataset_version_id=curated_ver.id, pipeline_run_id=run.id))
    db.commit()

    headers = _login(curated_client, "admin", "admin123")
    r = curated_client.delete(f"/api/v2/curated/{curated_ds.id}", headers=headers)
    assert r.status_code == 409, r.text
    assert db.get(Dataset, curated_ds.id) is not None
    assert db.get(DatasetVersion, curated_ver.id) is not None
