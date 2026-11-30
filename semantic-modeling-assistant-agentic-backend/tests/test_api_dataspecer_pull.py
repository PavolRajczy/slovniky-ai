"""AI endpoints first bring in Dataspecer changes, without overwriting local changes Dataspecer does not have yet."""
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.controllers.design_project_controller import router
from design_project.dataspecer_link import DataspecerLinkError
from design_project.domain import ProjectActivityEventType

app = FastAPI()
app.include_router(router)
client = TestClient(app)

PROJECT_ID = "project-1"
GENERATE_URL = f"/projects/{PROJECT_ID}/ontology/generate-operations"
CONTROLLER = "api.controllers.design_project_controller"


def generate_operations():
    return client.post(GENERATE_URL, json={"user_instruction": "Add drivers."})


def last_push(event_type: ProjectActivityEventType) -> list:
    return [SimpleNamespace(type=event_type)]


def recorded(activity_service, event_type: ProjectActivityEventType) -> list:
    return [c.kwargs for c in activity_service.record.call_args_list if c.kwargs["type"] == event_type]


@patch(f"{CONTROLLER}.activity_service")
@patch(f"{CONTROLLER}.design_project_service")
def test_local_changes_from_a_failed_push_are_pushed_before_the_pull(project_service, activity_service):
    activity_service.list_events.return_value = last_push(ProjectActivityEventType.DATASPECER_SYNC_FAILED)
    project_service.push_ontology_to_dataspecer.return_value = True
    project_service.pull_ontology_from_dataspecer.return_value = 0
    project_service.generate_operations_from_instruction.return_value = []

    response = generate_operations()

    assert response.status_code == 200
    project_service.push_ontology_to_dataspecer.assert_called_once_with(PROJECT_ID)
    project_service.pull_ontology_from_dataspecer.assert_called_once_with(PROJECT_ID)


@patch(f"{CONTROLLER}.activity_service")
@patch(f"{CONTROLLER}.design_project_service")
def test_no_pull_happens_while_local_changes_still_cannot_be_pushed(project_service, activity_service):
    activity_service.list_events.return_value = last_push(ProjectActivityEventType.DATASPECER_SYNC_FAILED)
    project_service.push_ontology_to_dataspecer.side_effect = DataspecerLinkError("Failed to update Dataspecer")
    project_service.generate_operations_from_instruction.return_value = []

    response = generate_operations()

    assert response.status_code == 200
    project_service.pull_ontology_from_dataspecer.assert_not_called()
    assert len(recorded(activity_service, ProjectActivityEventType.DATASPECER_PULL_FAILED)) == 1


@patch(f"{CONTROLLER}.activity_service")
@patch(f"{CONTROLLER}.design_project_service")
def test_the_assistant_still_answers_when_dataspecer_is_unreachable(project_service, activity_service):
    activity_service.list_events.return_value = []
    project_service.pull_ontology_from_dataspecer.side_effect = DataspecerLinkError("Failed to reach Dataspecer")
    project_service.generate_operations_from_instruction.return_value = []

    response = generate_operations()

    assert response.status_code == 200
    failure = recorded(activity_service, ProjectActivityEventType.DATASPECER_PULL_FAILED)
    assert failure[0]["detail"] == {"error": "Failed to reach Dataspecer"}


@patch(f"{CONTROLLER}.regenerate_and_save_project_ofn")
@patch(f"{CONTROLLER}.activity_service")
@patch(f"{CONTROLLER}.design_project_service")
def test_pulled_changes_are_recorded_and_the_project_ofn_is_regenerated(project_service, activity_service, regenerate_ofn):
    activity_service.list_events.return_value = last_push(ProjectActivityEventType.DATASPECER_SYNCED)
    project_service.pull_ontology_from_dataspecer.return_value = 2
    project_service.generate_operations_from_instruction.return_value = []

    response = generate_operations()

    assert response.status_code == 200
    regenerate_ofn.assert_called_once()
    pulled = recorded(activity_service, ProjectActivityEventType.DATASPECER_PULLED)
    assert pulled[0]["detail"] == {"changeCount": 2}
