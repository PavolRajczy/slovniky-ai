"""KnowledgeBaseService loads, summarizes and outlines knowledge documents."""
import os
import sys
from unittest.mock import Mock

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from knowledge_base.document_loaders.document_loader_local import LocalKnowledgeDocumentLoader
from knowledge_base.domain import KnowledgeDocument, KnowledgeDocumentElement
from knowledge_base.service import LEGAL_DOCUMENT_ID_PREFIX, KnowledgeBaseService
from knowledge_base.store import KnowledgeDocumentLoader, KnowledgeDocumentSummarizer

DOCUMENT_ID = "https://example.com/documents/test-doc"


class RecordingLoader(KnowledgeDocumentLoader):
    def __init__(self):
        self.requested_ids = []

    def load_document(self, document_id: str) -> KnowledgeDocument | None:
        self.requested_ids.append(document_id)
        return KnowledgeDocument(id=document_id, title="Act", content="", contentSummary=None, childElements=[])


class TitleSummarizer(KnowledgeDocumentSummarizer):
    def summarize_document(self, document, progress=None) -> None:
        self.summarize_element(document)

    def summarize_element(self, element) -> None:
        element.contentSummary = f"Summary of {element.title}"
        for child in element.childElements:
            self.summarize_element(child)


def create_service(legal_loader=None, expert_loader=None, summarizer=None) -> KnowledgeBaseService:
    return KnowledgeBaseService(legal_loader or Mock(), expert_loader or Mock(), summarizer or Mock())


def create_document_with_deep_hierarchy() -> KnowledgeDocument:
    grandchild = KnowledgeDocumentElement(
        id=f"{DOCUMENT_ID}/section1/grandchild1",
        title="Grandchild 1",
        content="Content of grandchild 1",
        contentSummary="Summary of grandchild 1",
    )
    child1 = KnowledgeDocumentElement(
        id=f"{DOCUMENT_ID}/section1",
        title="Child 1",
        content="Content of child 1",
        contentSummary="Summary of child 1",
        childElements=[grandchild],
    )
    child2 = KnowledgeDocumentElement(
        id=f"{DOCUMENT_ID}#child2",
        title="Child 2",
        content="Content of child 2",
        contentSummary="Summary of child 2",
    )
    document = KnowledgeDocument(
        id=DOCUMENT_ID,
        title="Test Document",
        content="Content of test document",
        contentSummary="Summary of test document",
        childElements=[child1, child2],
    )
    grandchild.parentElement = child1
    child1.parentElement = document
    child2.parentElement = document
    return document


def test_outline_nests_sections_with_relative_ids():
    outline = create_service().get_knowledge_document_outline_from_summaries(create_document_with_deep_hierarchy())

    assert outline.count("<section>") == 3
    assert outline.count("</section>") == 3
    assert f"<id>{DOCUMENT_ID}</id>" in outline
    assert "<id>section1</id>" in outline
    assert "<id>child2</id>" in outline
    assert "<id>section1/grandchild1</id>" in outline
    assert f"<id>{DOCUMENT_ID}/section1</id>" not in outline
    for summary in ["test document", "child 1", "child 2", "grandchild 1"]:
        assert f"<summary>Summary of {summary}</summary>" in outline
    child1_start = outline.find("<id>section1</id>")
    child1_section = outline[child1_start:outline.find("</section>", child1_start)]
    assert "section1/grandchild1" in child1_section


def test_loaded_expert_document_is_summarized_and_outlined(tmp_path):
    document_dir = tmp_path / "metodika"
    document_dir.mkdir()
    (document_dir / "metodika.docx").write_bytes(b"docx")
    (document_dir / "metodika.md").write_text("# Vozidla\n\nText.\n\n## Registrace\n\nText.\n", encoding="utf-8")
    service = create_service(
        expert_loader=LocalKnowledgeDocumentLoader(base_dir=str(tmp_path)),
        summarizer=TitleSummarizer(),
    )

    [document] = service.load_expert_knowledge_documents(["https://localhost/metodika.docx"])
    outline = service.get_knowledge_document_outline_from_summaries(document)

    assert "<summary>Summary of Vozidla</summary>" in outline
    assert "<summary>Summary of Registrace</summary>" in outline
    registration = document.childElements[0].childElements[0]
    assert service.get_knowledge_document_element(registration.id) is registration


def test_legal_document_on_the_older_esel_host_is_loaded_under_the_current_iri():
    loader = RecordingLoader()
    service = create_service(legal_loader=loader, summarizer=TitleSummarizer())

    [document] = service.load_legal_knowledge_documents(["https://opendata.eselpoint.cz/esel-esb/eli/cz/sb/2001/56/2025-07-01"])

    assert loader.requested_ids == [f"{LEGAL_DOCUMENT_ID_PREFIX}/2001/56/2025-07-01"]
    assert document.contentSummary == "Summary of Act"


def test_legal_documents_are_not_summarized_when_summaries_are_skipped():
    summarizer = TitleSummarizer()
    service = create_service(legal_loader=RecordingLoader(), summarizer=summarizer)

    [document] = service.load_legal_knowledge_documents([f"{LEGAL_DOCUMENT_ID_PREFIX}/2001/56/2025-07-01"], summarize=False)

    assert document.contentSummary is None


def test_document_id_outside_esel_is_rejected_as_legal_document():
    service = create_service(legal_loader=RecordingLoader())

    with pytest.raises(ValueError):
        service.load_legal_knowledge_documents(["https://example.org/act"])


def test_unknown_element_is_reported():
    with pytest.raises(ValueError):
        create_service().get_knowledge_document_element("https://example.org/missing#element")
