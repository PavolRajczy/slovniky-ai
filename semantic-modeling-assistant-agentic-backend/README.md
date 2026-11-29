# Semantic Modeling Assistant API

## Running the API

**Working directory:** `semantic-modeling-assistant-agentic-backend` (this folder).

1. Start the API server (in one terminal):

   ```powershell
   cd semantic-modeling-assistant-agentic-backend
   .\start_api.ps1
   ```
   Or without the script:
   ```powershell
   python run_api.py
   ```

2. The API runs at `http://localhost:8000`. Health check: `http://localhost:8000/api/health`.

## Docker

From the **repository root** (not this folder), with `OPENAI_API_KEY` in `.env`:

```bash
docker compose up --build
```

API: http://localhost:8000 (`/api/docs`, `/api/health`). The `data/` directory is mounted into the container so projects and caches persist on the host. Full guide: [`DOCKER.md`](../DOCKER.md).

## Running the API example

**Working directory:** same — `semantic-modeling-assistant-agentic-backend`.

With the API server already running in another terminal:

```powershell
cd semantic-modeling-assistant-agentic-backend
python examples/api_example.py
```

This runs the example that demonstrates health check, create ontology, create project, domain areas, suggest iterations, and other API calls.

## Summarizing only part of a legal document

When adding a legal document, summarization can be limited to selected parts (e.g. Part 1 and Part 2) to speed up runs.

**Important:** Set the variable in the **same terminal where you start the API** (summarization runs in the API process, not in the client):

```powershell
# In the terminal where you run: python run_api.py
$env:SUMMARIZE_ONLY_ELEMENT_ID_CONTAINS = "cast_1"        # Only Part 1
# Or: "cast_1,cast_2" for Part 1 and Part 2
python run_api.py
```

Then in another terminal run `python examples/new_project_workflow_example.py`. Only root children whose id contains any of the given strings (and their descendants) will be summarized. Remove the variable or set it to empty for full document summarization.

## What’s next after you have a project

Once you have a project with domain areas (e.g. after `new_project_workflow_example.py`), the typical flow is:

1. **Suggest iterations** – Ask the API to propose modeling iterations for one domain area:
   - `POST /api/projects/{project_id}/iterations/suggest`
   - Body: `{ "focused_area_id": "<domain_area_id>", "count": 3, "user_instruction": "...", "goal": "...", "subarea_class_uris": [] }` (only `focused_area_id` is required).
   - Use a `domain_area_id` from your project (e.g. from `GET /api/projects/{project_id}` → `domain_areas[].id`).

2. **List iterations** – `GET /api/projects/{project_id}/iterations` to see planned iterations.

3. **Plan tasks** – `POST /api/projects/{project_id}/iterations/{iteration_id}/tasks/plan` decomposes the iteration into tasks; `GET .../iterations/{iteration_id}/tasks` lists them.

4. **Prepare operations** – Generate ontology operations without changing the ontology:
   - one task: `POST /api/projects/{project_id}/iterations/{iteration_id}/tasks/{task_id}/prepare`
   - the whole iteration: `POST /api/projects/{project_id}/iterations/{iteration_id}/prepare`
   - The iteration becomes the current one. Only one iteration can be current at a time.

5. **Review operations** – `GET /api/projects/{project_id}/iterations/{iteration_id}/operations`; individual operations can be edited (`PUT .../operations/{operation_id}`) or deleted (`DELETE .../operations/{operation_id}`).

6. **Apply operations** – `POST /api/projects/{project_id}/iterations/{iteration_id}/apply`
   - Body `{}` applies all prepared operations and finishes the iteration.
   - Body `{ "operations": [...] }` applies only the given operations. Their tasks are marked as completed; the iteration is finished when no planned task remains.
   - If the project is linked to Dataspecer, the vocabulary in Dataspecer and the OFN export are updated after the apply.

To discard prepared operations, use `POST /api/projects/{project_id}/iterations/{iteration_id}/cancel`; the ontology is not changed.

You can drive these steps from a script (e.g. `requests` in Python) or from a frontend. Interactive API documentation: `http://localhost:8000/api/docs` when the API is running (behind the gateway: `http://localhost:3000/slovniky-ai/api/docs`).

## Where to see the project ontology (working / “fake” ontology)

The ontology that the project is designing is stored in two ways:

1. **Via API** (when the API is running):
   - `GET /api/projects/{project_id}/ontology`  
   - Returns the current ontology (classes, attributes, relationships) in JSON.
   - `GET /api/projects/{project_id}/ofn` returns the OFN export (JSON-LD, or Turtle with `?format=turtle`).

2. **On disk** (same data, persisted by the ontology store):
   - Directory: `data/ontologies/<safe_uri>/`
   - File: `ontology.json`
   - The folder name is the ontology URI made filesystem-safe (e.g. `https://slovník.gov.cz/datový/turistické-cíle` → `slovník.gov.cz_datový_turistické-cíle`).
   - The project itself, its guidance, activity log and OFN export are in `data/projects/<project_id>/`.

A new project starts with an empty ontology, or with the content imported from Dataspecer when it was opened from there. After you **prepare** and **apply** operations, this file (and the API response) contains the added classes, attributes, and relationships.

## Running tests

From `semantic-modeling-assistant-agentic-backend`, run `python -m pytest`. This runs the unit tests and the API tests (FastAPI test client, no running server needed).

Tests marked `live` call e-Sbírka or the LLM API and are skipped by default. To run them, set `RUN_LIVE_TESTS=1` and provide `OPENAI_API_KEY` (e.g. in the `.env` in the repository root):

```powershell
$env:RUN_LIVE_TESTS = "1"
python -m pytest -m live
```
