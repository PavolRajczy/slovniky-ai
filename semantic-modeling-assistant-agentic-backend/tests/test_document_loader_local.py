"""Local expert documents are read into a knowledge-document tree by their headings."""
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from knowledge_base.document_loaders.document_loader_local import LocalKnowledgeDocumentLoader

DOCUMENT_ID = "https://localhost/metodika.docx"
MARKDOWN = """Úvodní text metodiky.

# Vozidla

Obecná ustanovení o vozidlech.

## Registrace

Vozidlo se zapisuje do registru.

# Řidiči

Ustanovení o řidičích.
"""


def store_document_with_markdown_cache(base_dir) -> None:
    document_dir = base_dir / "metodika"
    document_dir.mkdir(parents=True)
    (document_dir / "metodika.docx").write_bytes(b"docx")
    (document_dir / "metodika.md").write_text(MARKDOWN, encoding="utf-8")


def test_headings_become_the_document_hierarchy(tmp_path):
    store_document_with_markdown_cache(tmp_path)
    loader = LocalKnowledgeDocumentLoader(base_dir=str(tmp_path))

    document = loader.load_document(DOCUMENT_ID)

    assert document.id == DOCUMENT_ID
    assert document.elementType == "Document"
    assert document.content == "Úvodní text metodiky."
    assert [chapter.title for chapter in document.childElements] == ["Vozidla", "Řidiči"]
    vehicles = document.childElements[0]
    assert vehicles.elementType == "Chapter"
    assert vehicles.content == "Obecná ustanovení o vozidlech."
    assert vehicles.parentElement is document
    registration = vehicles.childElements[0]
    assert registration.title == "Registrace"
    assert registration.elementType == "Section"
    assert registration.content == "Vozidlo se zapisuje do registru."
    assert registration.parentElement is vehicles
    assert registration.id.startswith(f"{DOCUMENT_ID}#")


def test_second_load_returns_the_same_tree_from_cache(tmp_path):
    store_document_with_markdown_cache(tmp_path)
    first = LocalKnowledgeDocumentLoader(base_dir=str(tmp_path)).load_document(DOCUMENT_ID)
    (tmp_path / "metodika" / "metodika.md").unlink()

    second = LocalKnowledgeDocumentLoader(base_dir=str(tmp_path)).load_document(DOCUMENT_ID)

    assert [chapter.title for chapter in second.childElements] == [chapter.title for chapter in first.childElements]
    assert second.childElements[0].childElements[0].content == "Vozidlo se zapisuje do registru."


def test_document_id_without_localhost_prefix_is_rejected(tmp_path):
    loader = LocalKnowledgeDocumentLoader(base_dir=str(tmp_path))

    with pytest.raises(ValueError):
        loader.load_document("invalid-format")


def test_missing_file_raises_file_not_found(tmp_path):
    loader = LocalKnowledgeDocumentLoader(base_dir=str(tmp_path))

    with pytest.raises(FileNotFoundError):
        loader.load_document("https://localhost/nonexistent-file.docx")
