"""
Tests for bringing changes made in the linked Dataspecer vocabulary into the project ontology.
"""
from unittest.mock import patch

import pytest
import requests
from rdflib import URIRef

from design_project.dataspecer_link import DataspecerLinkError
from ontology.dataspecer_simplified import ontology_to_simplified, simplified_to_ontology
from ontology.domain import Kind, OntologyClass

from fakes import create_fake_design_project_service

PACKAGE_IRI = "urn:package:vehicles"
BASE = "http://example.org/vehicles#"
AGENT = URIRef("http://xmlns.com/foaf/0.1/Agent")


def uri(name: str) -> URIRef:
    return URIRef(BASE + name)


def term(iri: str, title: str, description: str = "", **links) -> dict:
    return {"iri": iri, "title": title, "description": description, **links}


def generalization(special: str, general: str) -> dict:
    return {"iri": f"{special}-{general}", "generalClass": general, "specialClass": special}


def vocabulary(classes=(), attributes=(), relationships=(), generalizations=()) -> dict:
    return {
        "classes": list(classes),
        "attributes": list(attributes),
        "relationships": list(relationships),
        "generalizations": list(generalizations),
    }


def create_project(service, data: dict, adjust=None, package_iri=PACKAGE_IRI):
    ontology = simplified_to_ontology(data, BASE)
    ontology.label = "Vehicles"
    if adjust:
        adjust(ontology)
    service.ontology_service.store_ontology(ontology)
    return service.initialize_new_project(
        project_name="Vehicles",
        working_ontology_uri=BASE,
        dataspecer_package_iri=package_iri,
    )


def pull(service, project, data: dict):
    with patch("design_project.service.import_vocabulary", return_value=("Vehicles", simplified_to_ontology(data, BASE))):
        changes = service.pull_ontology_from_dataspecer(project.id)
    return changes, service.load_project(project.id).designedOntology


def add_agent(ontology) -> OntologyClass:
    agent = OntologyClass(uri=AGENT, label="Agent", definition=None, description=None)
    ontology.classes[AGENT] = agent
    return agent


def test_pull_takes_over_a_renamed_class_and_keeps_what_dataspecer_does_not_store(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))

    def annotate(ontology):
        vehicle = ontology.classes[uri("Vehicle")]
        vehicle.kind = Kind.SUBJECT
        vehicle.definition_references = ["law-1/par-2"]

    project = create_project(service, vocabulary([term("Vehicle", "Vehicle", "A road vehicle.")]), annotate)

    changes, ontology = pull(service, project, vocabulary([term("Vehicle", "Motor vehicle", "A road vehicle.")]))

    vehicle = ontology.classes[uri("Vehicle")]
    assert changes == 1
    assert vehicle.label == "Motor vehicle"
    assert vehicle.kind == Kind.SUBJECT
    assert vehicle.definition_references == ["law-1/par-2"]


def test_pull_adds_elements_created_in_dataspecer(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))
    project = create_project(service, vocabulary([term("Vehicle", "Vehicle")]))

    changes, ontology = pull(service, project, vocabulary(
        classes=[term("Vehicle", "Vehicle"), term("Driver", "Driver", "A person driving a vehicle.")],
        attributes=[term("plate", "Licence plate", domain="Vehicle")],
        relationships=[term("drives", "drives", domain="Driver", range="Vehicle")],
    ))

    drives = ontology.relationships[uri("drives")]
    assert changes == 3
    assert ontology.classes[uri("Driver")].definition == "A person driving a vehicle."
    assert ontology.attributes[uri("plate")].owningClass.uri == uri("Vehicle")
    assert (drives.sourceClass.uri, drives.targetClass.uri) == (uri("Driver"), uri("Vehicle"))
    assert drives in ontology.classes[uri("Vehicle")].incomingRelationships


def test_pull_removes_elements_deleted_in_dataspecer_and_keeps_classes_outside_the_vocabulary(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))
    project = create_project(service, vocabulary(
        classes=[term("Vehicle", "Vehicle"), term("Garage", "Garage")],
        attributes=[term("capacity", "Capacity", domain="Garage")],
    ), add_agent)

    changes, ontology = pull(service, project, vocabulary([term("Vehicle", "Vehicle")]))

    assert changes == 2
    assert set(ontology.classes) == {uri("Vehicle"), AGENT}
    assert ontology.attributes == {}


def test_pull_replaces_generalizations_within_the_vocabulary_and_keeps_outside_ones(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))

    def car_is_an_agent(ontology):
        agent = add_agent(ontology)
        car = ontology.classes[uri("Car")]
        car.generalizations.append(agent)
        agent.specializations.append(car)

    project = create_project(service, vocabulary(
        classes=[term("Vehicle", "Vehicle"), term("Car", "Car")],
        generalizations=[generalization("Car", "Vehicle")],
    ), car_is_an_agent)

    _, ontology = pull(service, project, vocabulary(
        classes=[term("Vehicle", "Vehicle"), term("Car", "Car"), term("Machine", "Machine")],
        generalizations=[generalization("Car", "Machine")],
    ))

    car = ontology.classes[uri("Car")]
    assert [g.uri for g in car.generalizations] == [uri("Machine"), AGENT]
    assert car not in ontology.classes[uri("Vehicle")].specializations


def test_pull_changes_nothing_when_dataspecer_has_what_the_project_pushed(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))
    project = create_project(service, vocabulary(
        classes=[term("Vehicle", "Vehicle", "A road vehicle."), term("Car", "Car"), term("Driver", "Driver")],
        attributes=[term("plate", "Licence plate", domain="Vehicle")],
        relationships=[term("drives", "drives", domain="Driver", range="Vehicle")],
        generalizations=[generalization("Car", "Vehicle")],
    ))
    pushed = ontology_to_simplified(service.load_project(project.id).designedOntology)

    changes, _ = pull(service, project, pushed)

    assert changes == 0


def test_pull_is_skipped_for_a_project_without_dataspecer_link(tmp_path):
    service = create_fake_design_project_service(str(tmp_path))
    project = create_project(service, vocabulary([term("Vehicle", "Vehicle")]), package_iri=None)

    with patch("design_project.service.import_vocabulary") as import_vocabulary:
        changes = service.pull_ontology_from_dataspecer(project.id)

    assert changes is None
    import_vocabulary.assert_not_called()


def test_pull_raises_when_dataspecer_is_unreachable(tmp_path, monkeypatch):
    monkeypatch.setenv("DATASPECER_BACKEND", "http://dataspecer.test")
    service = create_fake_design_project_service(str(tmp_path))
    project = create_project(service, vocabulary([term("Vehicle", "Vehicle")]))

    with patch("design_project.dataspecer_link.requests.get", side_effect=requests.ConnectionError("refused")):
        with pytest.raises(DataspecerLinkError, match="Failed to reach Dataspecer"):
            service.pull_ontology_from_dataspecer(project.id)
