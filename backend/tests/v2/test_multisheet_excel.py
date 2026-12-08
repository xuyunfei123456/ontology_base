"""多 Sheet Excel 在 V2 Dataset 上传、预览、Schema 与记录读取中的完整支持测试"""
from __future__ import annotations

import io
from pathlib import Path

import openpyxl
import pytest

from app.models.v2.dataset import Dataset, DatasetVersion
from app.models.v2.source_access import SourceAccessGrant
from app.routers.v2 import datasets as datasets_router
from app.services.ingestion.records import inspect_excel_sheets, iter_dataset_records
from app.services.storage_service import get_storage_service

SUPPLIER_XLSX = Path(__file__).resolve().parents[3] / "test_data" / "供应链" / "supplier_database.xlsx"
SAMPLE_XLS = Path(__file__).resolve().parents[3] / "test_data" / "供应链" / "供应链_sample.xls"


@pytest.fixture
def datasets_client(client, db):
    def _override():
        yield db

    client.app.dependency_overrides[datasets_router.get_db] = _override
    yield client
    client.app.dependency_overrides.pop(datasets_router.get_db, None)


def _headers(client):
    r = client.post("/api/v1/auth/login", json={"username": "admin", "password": "admin123"})
    return {"Authorization": f"Bearer {r.json()['data']['access_token']}"}


def _build_xlsx(sheets: dict[str, list[list]]) -> bytes:
    wb = openpyxl.Workbook()
    first = True
    for title, rows in sheets.items():
        if first:
            ws = wb.active
            ws.title = title
            first = False
        else:
            ws = wb.create_sheet(title=title)
        for row in rows:
            ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_upload_multisheet_supplier_database_creates_one_dataset_per_sheet(datasets_client, db, admin_user):
    assert SUPPLIER_XLSX.exists(), f"Missing fixture: {SUPPLIER_XLSX}"
    headers = _headers(datasets_client)
    raw = SUPPLIER_XLSX.read_bytes()

    resp = datasets_client.post(
        "/api/v2/datasets/upload",
        files={
            "file": (
                "supplier_database.xlsx",
                io.BytesIO(raw),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
        headers=headers,
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()["data"]
    created = payload["datasets"]
    assert len(created) == 3

    expected = [
        ("supplier_database - 供应商主数据", "供应商主数据", 10, "供应商ID"),
        ("supplier_database - 库存台账", "库存台账", 8, "物料编码"),
        ("supplier_database - 采购订单", "采购订单", 5, "订单号"),
    ]
    assert [(d["name"], d["sheet_name"], d["rowcount"]) for d in created] == [
        (name, sheet, count) for name, sheet, count, _ in expected
    ]
    # 向后兼容：顶层 id/name 指向第一个 sheet 的 dataset
    assert payload["id"] == created[0]["id"]
    assert payload["name"] == created[0]["name"]

    storage = get_storage_service()
    for item, (_, sheet_name, expected_rows, first_col) in zip(created, expected):
        ds = db.get(Dataset, item["id"])
        assert ds is not None
        assert ds.access_mode == "restricted"
        assert ds.resource_key == sheet_name
        grants = db.query(SourceAccessGrant).filter_by(dataset_id=ds.id).all()
        assert len(grants) == 1

        preview = datasets_client.get(f"/api/v2/datasets/{ds.id}/versions/1/preview", headers=headers)
        assert preview.status_code == 200
        rows = preview.json()
        assert len(rows) == expected_rows
        assert first_col in rows[0]

        schema = datasets_client.get(f"/api/v2/datasets/{ds.id}/schema", headers=headers)
        assert schema.status_code == 200
        col_names = [c["name"] for c in schema.json()["columns"]]
        assert col_names[0] == first_col

        ver = db.query(DatasetVersion).filter_by(dataset_id=ds.id, version_no=1).one()
        batches = list(iter_dataset_records(ver, storage))
        all_rows = [r for b in batches for r in b.rows]
        all_prov = [p for b in batches for p in b.provenance]
        assert len(all_rows) == expected_rows
        assert all(p.get("sheet_name") == sheet_name for p in all_prov)


def test_upload_single_sheet_xlsx_keeps_original_dataset_name(datasets_client, db, admin_user):
    raw = _build_xlsx({
        "主表": [["id", "name"], [1, "Alpha"], [2, "Beta"]],
        "空白页": [],
    })
    headers = _headers(datasets_client)
    resp = datasets_client.post(
        "/api/v2/datasets/upload",
        files={
            "file": (
                "single_book.xlsx",
                io.BytesIO(raw),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
        headers=headers,
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()["data"]
    assert len(payload["datasets"]) == 1
    assert payload["name"] == "single_book"
    assert payload["sheet_name"] == "主表"
    assert payload["rowcount"] == 2

    preview = datasets_client.get(f"/api/v2/datasets/{payload['id']}/versions/1/preview", headers=headers)
    assert preview.status_code == 200
    assert preview.json() == [{"id": 1, "name": "Alpha"}, {"id": 2, "name": "Beta"}]


def test_upload_xls_supports_preview_and_records(datasets_client, db, admin_user):
    assert SAMPLE_XLS.exists(), f"Missing fixture: {SAMPLE_XLS}"
    raw = SAMPLE_XLS.read_bytes()
    sheets = inspect_excel_sheets(raw, "xls")
    assert len(sheets) >= 1

    headers = _headers(datasets_client)
    resp = datasets_client.post(
        "/api/v2/datasets/upload",
        files={"file": ("supply_sample.xls", io.BytesIO(raw), "application/vnd.ms-excel")},
        headers=headers,
    )
    assert resp.status_code == 201, resp.text
    created = resp.json()["data"]["datasets"]
    assert len(created) == len(sheets)
    for item, sheet_info in zip(created, sheets):
        preview = datasets_client.get(f"/api/v2/datasets/{item['id']}/versions/1/preview", headers=headers)
        assert preview.status_code == 200
        assert len(preview.json()) == sheet_info["rowcount"]
