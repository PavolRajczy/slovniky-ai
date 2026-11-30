# AI-Assisted Ontology Design and Integration with Dataspecer

Research project (NPRG070) at the Faculty of Mathematics and Physics, Charles University.

- **Student:** Pavol Rajczy
- **Supervisor:** prof. Mgr. Martin Nečaský, Ph.D.
- **Consultant:** Mgr. Štěpán Stenchlák

> **Hosted instance — no API key needed.** Running the assistant requires an API key for a language model service (e-INFRA CZ or OpenAI), which a reviewer may not have. A fully configured deployment (Dataspecer, assistant and backend with a key) therefore runs at <https://ai.preview.dataspecer.com>:
>
> - Dataspecer: <https://ai.preview.dataspecer.com/>
> - Assistant: <https://ai.preview.dataspecer.com/slovniky-ai/>
> - Interactive API documentation: <https://ai.preview.dataspecer.com/slovniky-ai/api/docs>
>
> Create a vocabulary in Dataspecer and open it in the assistant from the Dataspecer editor. The instance is shared, so projects created there are visible to its other users. Running it locally with your own key is described in [Quick start](#quick-start-with-dataspecer).

The semantic modeling assistant helps a domain expert design a vocabulary (ontology) from Czech legal acts with the help of large language models. The assistant proposes, the user decides:

1. A vocabulary is created in [Dataspecer](https://dataspecer.com) and opened in the assistant.
2. The assistant builds a knowledge base from legal acts (loaded from e-Sbírka) and other PDF or DOCX documents.
3. It proposes a domain map, modeling directions (iterations), work items (tasks) and concrete changes (ontology edit operations).
4. The user keeps or rejects every change and can save the reason as project guidance, which the assistant takes into account in all later proposals.
5. Only the kept changes are applied. The vocabulary in Dataspecer and the OFN Slovníky export (JSON-LD, Turtle) are updated automatically.

## Quick start (with Dataspecer)

Requirements: Docker with Docker Compose and an API key for the LLM service. Two services are supported:

- **e-INFRA CZ** (<https://chat.ai.e-infra.cz>, *Account → API keys*). `.env.example` is set up for it.
- **OpenAI API** (<https://platform.openai.com>). In `.env`, remove `OPENAI_BASE_URL` (the default is `https://api.openai.com/v1`) and set the models, for example `OPENAI_MODEL=gpt-4o`, `OPENAI_MODEL_MINI=gpt-4o-mini`, `OPENAI_EMBEDDING_MODEL=text-embedding-3-large` and `OPENAI_EMBEDDING_DIMENSION=3072`.

The backend does not start without the key.

```powershell
copy .env.example .env     # then set OPENAI_API_KEY in .env
docker compose -f docker-compose.gateway.yml up --build
```

| What | Address |
| --- | --- |
| Dataspecer | http://localhost:3000/ |
| Assistant | http://localhost:3000/slovniky-ai/ |
| Interactive API documentation | http://localhost:3000/slovniky-ai/api/docs |

In Dataspecer, create a vocabulary and open it in the assistant from the Dataspecer editor. A complete walkthrough is in the [user documentation](doc/user-documentation.pdf). The first processing of a legal act (for example Act No. 56/2001 Sb.) takes several minutes; afterwards it is cached in `semantic-modeling-assistant-agentic-backend/data/`.

The assistant can also run without Dataspecer (`docker compose up --build`, UI at http://localhost:8080, API documentation at http://localhost:8000/api/docs). The UI then has no way to create a project; a project can be created through the API (`POST /api/projects`) and opened in the UI, but it is not linked to a Dataspecer vocabulary. Deployment details and optional variables are in [DOCKER.md](DOCKER.md).

## Components

| Directory | Description |
| --- | --- |
| [`semantic-modeling-assistant-agentic-backend`](semantic-modeling-assistant-agentic-backend) | Backend in Python and FastAPI: REST API, design project workflow, LLM agents, knowledge base and retrieval, ontology management, Dataspecer integration, OFN export. |
| [`semantic-modeling-assistant-ui`](semantic-modeling-assistant-ui) | Frontend in TypeScript and React (Vite, TanStack Router and Query, Tailwind CSS). |
| [`gateway`](gateway) | Nginx configuration that serves Dataspecer, the assistant UI and the backend under one address (`docker-compose.gateway.yml`). |
| [`ofn-converter`](ofn-converter) | Stand-alone command-line converter of the internal ontology format or the Dataspecer simplified semantic model to OFN Slovníky JSON, with schema validation. Not used by the running assistant, which has its own OFN export. |
| [`batch-processing`](batch-processing) | **The original prototype**: a batch pipeline that extracts classes, attributes and relationships from legal texts and exports OWL. Kept for reference with its sample texts and outputs; not part of the interactive assistant. |
| [`doc`](doc) | Project proposal, specification, user documentation, accompanying document and user study materials. |

## Architecture

The architecture follows the C4 diagrams in the specification (`doc/specifikace.tex`). The ontology designer works in the **assistant frontend**, which calls the **assistant backend** over REST. The backend calls the **LLM provider** (e-INFRA CZ or OpenAI) and **Dataspecer**, and keeps all its state in files under `semantic-modeling-assistant-agentic-backend/data/`.

| C4 component | Code (`semantic-modeling-assistant-agentic-backend/src/`) |
| --- | --- |
| REST API | `api/` (`main.py`, `controllers/`, `models.py`) |
| Design project orchestration | `design_project/service.py` |
| Dataspecer gateway | `design_project/dataspecer_link.py`, format conversion in `ontology/dataspecer_simplified.py` |
| Knowledge base service | `knowledge_base/` (e-Sbírka and local document loaders, summarization) |
| Agent pipeline | `agents/` (domain-area analyzer, iteration suggester, task planner, modeler) |
| LLM gateway | `llm/provider.py` |
| Ontology management | `ontology/` (edit operations and their handlers, store, OFN export) |
| Guidance service | `design_project/project_guidance_service.py` |
| Vector database | `knowledge_base_index/` (chunking and FAISS indexes) |

Besides the components in the diagrams, the backend keeps an activity log of proposals and decisions (`design_project/project_activity_service.py`) and the OFN export of each project (`design_project/ofn_store.py`).

Data on disk:

- `data/projects/<project_id>/`: the project, its guidance (`guidance.json`), activity log (`events.jsonl`) and OFN export (`ofn.json`, `ofn.ttl`)
- `data/ontologies/<ontology>/ontology.json`: the designed ontology
- `data/knowledge_base/`: downloaded and uploaded documents, their summaries and the retrieval indexes

## Documentation

| Kind | Where |
| --- | --- |
| User documentation | [`doc/user-documentation.pdf`](doc/user-documentation.pdf) |
| Programmer documentation (architecture, domain model, agents, Dataspecer integration, extending) | [`doc/programmer-documentation.pdf`](doc/programmer-documentation.pdf) |
| Accompanying document (submission overview, fulfilment of the specification) | [`doc/accompanying-document.pdf`](doc/accompanying-document.pdf) |
| Installation | [`DOCKER.md`](DOCKER.md), [backend README](semantic-modeling-assistant-agentic-backend/README.md), [frontend README](semantic-modeling-assistant-ui/README.md) |
| Specification and project proposal | [`doc/specifikace.tex`](doc/specifikace.tex), [`doc/Projektovy_zamer_Rajczy.tex`](doc/Projektovy_zamer_Rajczy.tex) |
| API | interactive documentation at `/api/docs` of a running backend |
| User study | [`doc/user-testing-instructions.md`](doc/user-testing-instructions.md), [`doc/software-project-user-survey.md`](doc/software-project-user-survey.md) |
| OFN converter | [`ofn-converter/README.md`](ofn-converter/README.md) |
| Original prototype | [`batch-processing/SETUP_AND_TEST.md`](batch-processing/SETUP_AND_TEST.md) |

## Tests

| Component | Command (in the component directory) |
| --- | --- |
| Backend (unit and API tests) | `python -m pytest` |
| OFN converter | `python -m pytest` |
| Frontend | `npm install`, then `npm run build` and `npm run lint` |

Backend tests marked `live` call e-Sbírka or the LLM API and run only with `RUN_LIVE_TESTS=1`.
