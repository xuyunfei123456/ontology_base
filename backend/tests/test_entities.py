def test_create_entity(client, auth_headers, ontology):
    oid = ontology["id"]
    r = client.post(f"/api/v1/ontologies/{oid}/entities",
                    json={"name_cn": "供应商", "name_en": "Supplier", "type": "组织"},
                    headers=auth_headers)
    assert r.status_code == 201
    assert r.json()["data"]["name_cn"] == "供应商"

def test_list_entities(client, auth_headers, ontology):
    oid = ontology["id"]
    client.post(f"/api/v1/ontologies/{oid}/entities",
                json={"name_cn": "供应商", "name_en": "Supplier"}, headers=auth_headers)
    r = client.get(f"/api/v1/ontologies/{oid}/entities", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()["data"]) == 1

def test_update_entity(client, auth_headers, ontology):
    oid = ontology["id"]
    r = client.post(f"/api/v1/ontologies/{oid}/entities",
                    json={"name_cn": "原材料"}, headers=auth_headers)
    eid = r.json()["data"]["id"]
    r2 = client.put(f"/api/v1/ontologies/{oid}/entities/{eid}",
                    json={"description": "原材料实体"}, headers=auth_headers)
    assert r2.json()["data"]["description"] == "原材料实体"

def test_delete_entity(client, auth_headers, ontology):
    oid = ontology["id"]
    r = client.post(f"/api/v1/ontologies/{oid}/entities", json={"name_cn": "临时"}, headers=auth_headers)
    eid = r.json()["data"]["id"]
    r2 = client.delete(f"/api/v1/ontologies/{oid}/entities/{eid}", headers=auth_headers)
    assert r2.status_code == 204


def test_delete_entity_with_instances_and_relations(client, auth_headers, ontology, db):
    import uuid
    from app.models.entity_instance import EntityInstance
    from app.models.entity_instance_relation import EntityInstanceRelation
    from app.models.relation import Relation

    oid = ontology["id"]
    r1 = client.post(f"/api/v1/ontologies/{oid}/entities", json={"name_cn": "供应商"}, headers=auth_headers)
    r2 = client.post(f"/api/v1/ontologies/{oid}/entities", json={"name_cn": "采购订单"}, headers=auth_headers)
    eid1 = r1.json()["data"]["id"]
    eid2 = r2.json()["data"]["id"]

    inst1 = EntityInstance(id=str(uuid.uuid4()), entity_id=eid1, ontology_id=oid, row_identity="sup-1", row_data={"name": "A"})
    inst2 = EntityInstance(id=str(uuid.uuid4()), entity_id=eid2, ontology_id=oid, row_identity="po-1", row_data={"no": "PO1"})
    rel = Relation(id=str(uuid.uuid4()), ontology_id=oid, source_entity=eid1, target_entity=eid2, type="supplies")
    db.add_all([inst1, inst2, rel])
    db.flush()
    inst_rel = EntityInstanceRelation(
        id=str(uuid.uuid4()),
        ontology_id=oid,
        source_instance_id=inst1.id,
        target_instance_id=inst2.id,
        relation_definition_id=rel.id,
        properties={},
    )
    db.add(inst_rel)
    db.commit()

    resp = client.delete(f"/api/v1/ontologies/{oid}/entities/{eid1}", headers=auth_headers)
    assert resp.status_code == 204
    assert db.query(EntityInstance).filter(EntityInstance.entity_id == eid1).count() == 0
    assert db.query(EntityInstanceRelation).filter(EntityInstanceRelation.ontology_id == oid).count() == 0
    assert db.query(Relation).filter(Relation.ontology_id == oid).count() == 0


def test_list_entities_logic_actions_pagination(client, auth_headers, ontology):
    oid = ontology["id"]
    for i in range(5):
        client.post(
            f"/api/v1/ontologies/{oid}/entities",
            json={"name_cn": f"实体{i}", "name_en": f"Entity{i}", "type": "TypeA" if i < 3 else "TypeB"},
            headers=auth_headers,
        )
        client.post(
            f"/api/v1/ontologies/{oid}/logic",
            json={"name_cn": f"规则{i}", "name_en": f"Rule{i}", "definition": f"x > {i}"},
            headers=auth_headers,
        )
        client.post(
            f"/api/v1/ontologies/{oid}/actions",
            json={"name_cn": f"动作{i}", "name_en": f"Action{i}"},
            headers=auth_headers,
        )

    # Entities pagination + type filter + search
    r_ent = client.get(f"/api/v1/ontologies/{oid}/entities", params={"page": 1, "page_size": 2}, headers=auth_headers)
    assert r_ent.status_code == 200
    ent_data = r_ent.json()["data"]
    assert ent_data["total"] == 5
    assert ent_data["page"] == 1
    assert ent_data["page_size"] == 2
    assert len(ent_data["items"]) == 2
    assert sorted(ent_data["types"]) == ["TypeA", "TypeB"]

    r_ent_filtered = client.get(
        f"/api/v1/ontologies/{oid}/entities",
        params={"page": 1, "page_size": 10, "type": "TypeB"},
        headers=auth_headers,
    )
    assert r_ent_filtered.json()["data"]["total"] == 2

    # Logic pagination + search
    r_logic = client.get(f"/api/v1/ontologies/{oid}/logic", params={"page": 2, "page_size": 2}, headers=auth_headers)
    assert r_logic.status_code == 200
    logic_data = r_logic.json()["data"]
    assert logic_data["total"] == 5
    assert len(logic_data["items"]) == 2

    r_logic_search = client.get(
        f"/api/v1/ontologies/{oid}/logic",
        params={"page": 1, "page_size": 10, "search": "Rule3"},
        headers=auth_headers,
    )
    assert r_logic_search.json()["data"]["total"] == 1

    # Actions pagination + search
    r_act = client.get(f"/api/v1/ontologies/{oid}/actions", params={"page": 3, "page_size": 2}, headers=auth_headers)
    assert r_act.status_code == 200
    act_data = r_act.json()["data"]
    assert act_data["total"] == 5
    assert len(act_data["items"]) == 1

    r_act_search = client.get(
        f"/api/v1/ontologies/{oid}/actions",
        params={"page": 1, "page_size": 10, "search": "动作4"},
        headers=auth_headers,
    )
    assert r_act_search.json()["data"]["total"] == 1
