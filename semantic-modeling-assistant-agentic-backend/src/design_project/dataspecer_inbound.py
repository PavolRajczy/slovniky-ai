"""
Turn changes made in a linked Dataspecer vocabulary into edit operations on the project ontology.

The Dataspecer simplified semantic model keeps only IRIs, labels, one description, domains,
ranges and generalizations between classes of the vocabulary. Only those parts are compared,
so knowledge base references, class kinds and elements outside the vocabulary namespace stay
as they are in the project.
"""

from typing import Any, Dict, Iterator, List, Mapping, Optional, Type

from rdflib import URIRef

from ontology.dataspecer_simplified import is_in_base_namespace
from ontology.domain import Ontology, OntologyClass, OntologyElement
from ontology.edit_operations import (
    CreateAttributeOperation,
    CreateClassOperation,
    CreateRelationshipOperation,
    DeleteAttributeOperation,
    DeleteClassOperation,
    DeleteRelationshipOperation,
    OntologyEditOperation,
    UpdateAttributeOperation,
    UpdateClassOperation,
    UpdateRelationshipOperation,
)


def inbound_operations(local: Ontology, remote: Ontology) -> List[OntologyEditOperation]:
    """
    Edit operations that bring the project ontology to the state of the Dataspecer vocabulary.

    Classes are created first and deleted last, so every operation refers only to classes
    that exist when it is applied.
    """
    base = str(local.uri)
    return [
        *_class_creations(local, remote),
        *_class_updates(local, remote, base),
        *_attribute_changes(local, remote),
        *_relationship_changes(local, remote),
        *_deletions(local.attributes, remote.attributes, DeleteAttributeOperation, base),
        *_deletions(local.relationships, remote.relationships, DeleteRelationshipOperation, base),
        *_deletions(local.classes, remote.classes, DeleteClassOperation, base),
    ]


def _class_creations(local: Ontology, remote: Ontology) -> Iterator[OntologyEditOperation]:
    for uri, remote_class in remote.classes.items():
        if uri not in local.classes:
            text = _text(remote_class) or None
            yield CreateClassOperation(
                uri=uri,
                label=remote_class.label,
                kind=remote_class.kind,
                definition=text,
                description=text,
            )


def _class_updates(local: Ontology, remote: Ontology, base: str) -> Iterator[OntologyEditOperation]:
    for uri, remote_class in remote.classes.items():
        local_class = local.classes.get(uri)
        if local_class is None:
            if remote_class.generalizations:
                yield UpdateClassOperation(uri=uri, generalization_uris=[g.uri for g in remote_class.generalizations])
            continue
        if not is_in_base_namespace(str(uri), base):
            continue
        changes = _text_changes(local_class, remote_class)
        generalization_uris = _changed_generalization_uris(local_class, remote_class, base)
        if generalization_uris is not None:
            changes["generalization_uris"] = generalization_uris
        if changes:
            yield UpdateClassOperation(uri=uri, **changes)


def _attribute_changes(local: Ontology, remote: Ontology) -> Iterator[OntologyEditOperation]:
    for uri, remote_attribute in remote.attributes.items():
        owner = _class_uri(remote_attribute.owningClass)
        local_attribute = local.attributes.get(uri)
        if local_attribute is None:
            if owner is not None:
                text = _text(remote_attribute) or None
                yield CreateAttributeOperation(
                    uri=uri,
                    label=remote_attribute.label,
                    owning_class_uri=owner,
                    definition=text,
                    description=text,
                )
            continue
        changes = _text_changes(local_attribute, remote_attribute)
        if owner is not None and owner != _class_uri(local_attribute.owningClass):
            changes["owning_class_uri"] = owner
        if changes:
            yield UpdateAttributeOperation(uri=uri, **changes)


def _relationship_changes(local: Ontology, remote: Ontology) -> Iterator[OntologyEditOperation]:
    for uri, remote_relationship in remote.relationships.items():
        source = _class_uri(remote_relationship.sourceClass)
        target = _class_uri(remote_relationship.targetClass)
        local_relationship = local.relationships.get(uri)
        if local_relationship is None:
            if source is not None and target is not None:
                text = _text(remote_relationship) or None
                yield CreateRelationshipOperation(
                    uri=uri,
                    label=remote_relationship.label,
                    source_class_uri=source,
                    target_class_uri=target,
                    definition=text,
                    description=text,
                )
            continue
        changes = _text_changes(local_relationship, remote_relationship)
        if source is not None and source != _class_uri(local_relationship.sourceClass):
            changes["source_class_uri"] = source
        if target is not None and target != _class_uri(local_relationship.targetClass):
            changes["target_class_uri"] = target
        if changes:
            yield UpdateRelationshipOperation(uri=uri, **changes)


def _deletions(
    local_elements: Mapping[URIRef, OntologyElement],
    remote_elements: Mapping[URIRef, OntologyElement],
    operation_type: Type[OntologyEditOperation],
    base: str,
) -> Iterator[OntologyEditOperation]:
    for uri in local_elements:
        if uri not in remote_elements and is_in_base_namespace(str(uri), base):
            yield operation_type(uri=uri)


def _text_changes(local_element: OntologyElement, remote_element: OntologyElement) -> Dict[str, Any]:
    changes: Dict[str, Any] = {}
    if (local_element.label or "") != (remote_element.label or ""):
        changes["label"] = remote_element.label or ""
    remote_text = _text(remote_element)
    if _text(local_element) != remote_text:
        changes["definition"] = remote_text
        changes["description"] = remote_text
    return changes


def _changed_generalization_uris(local_class: OntologyClass, remote_class: OntologyClass, base: str) -> Optional[List[URIRef]]:
    """New generalizations of the class, or None when Dataspecer shows no change."""
    vocabulary = [g.uri for g in local_class.generalizations if is_in_base_namespace(str(g.uri), base)]
    outside = [g.uri for g in local_class.generalizations if not is_in_base_namespace(str(g.uri), base)]
    remote_uris = [g.uri for g in remote_class.generalizations]
    if set(vocabulary) == set(remote_uris):
        return None
    return remote_uris + outside


def _text(element: OntologyElement) -> str:
    """The one description Dataspecer stores, built the same way as on export."""
    return (element.description or element.definition) or ""


def _class_uri(ontology_class: Optional[OntologyClass]) -> Optional[URIRef]:
    return ontology_class.uri if ontology_class is not None else None
