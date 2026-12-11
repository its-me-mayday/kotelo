# Roadmap

Status of the work that is not done yet. Items move out of this file when they ship.

## Product

1. Deadlines: edit, delete, mark as paid.
2. Invitations: interface for the secure email flow that already exists in the database.
3. Email reminders for deadlines.
4. Deployment, configured the twelve-factor way.
5. Documentation and monitoring portal on port 4400 (architecture, packages, schema, ADRs, commits, quality, security, local services).
6. Google Drive import. The picker and the import board exist; it only needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_API_KEY`. Suspended on request.

## Core redefinition, shared knowledge and modules

Architectural direction dated 2026-12-11. It is a direction, not an approved implementation plan: the first step is an analysis, and nothing here justifies an invasive rewrite.

### Goal

Clarify the responsibilities of the Core, the modules and the AI without redesigning Kotelo from scratch. Guiding principle: independent modules, shared knowledge, centralized permissions and no needless duplication of information. Kotelo must not make people re-enter data that is already available elsewhere.

### Starting point

The following came from reading the documentation, not from verifying the code. Each row must be confirmed against the current repository before relying on it.

| Component                                        | State                  |
| ------------------------------------------------ | ---------------------- |
| Identity, family and members                     | Documented             |
| Document archive                                 | Documented             |
| Granular permissions and sharing                 | Documented             |
| Deadlines, recurrences, reminders                | Documented             |
| Audit of relevant operations                     | Documented             |
| Modular architecture and separation of domains   | Planned and documented |
| Module SDK, modules depending only on SDK and UI | Planned and documented |
| Structured shared knowledge                      | To verify              |
| Information interoperability between modules     | To verify              |
| Dynamic AI tools registered by modules           | To verify              |
| Regulatory updates and rule versioning           | To design or verify    |

### Core responsibilities

- **Family and identity** are part of the Core, not an optional module. People are distinct from sign-in accounts. Essential personal data, family relationships, membership in one or more households when supported, delegations, protection of minors and of represented people, and individual use without a family. Belonging to the same family never grants access to someone else's personal documents. Modules refer to Core identities and never create duplicate registries.
- **Documents**: upload, storage, metadata, search, references, versions, security and routing to the competent modules. The Core offers generic acquisition; modules interpret the documents of their own domain. One document can feed several domains without being copied.
- **Shared knowledge**: infrastructure to publish, query and update structured information with sources, validity, permissions and traceability. The Core coordinates knowledge; modules own the meaning of their domain. A single physical database is not required.
- **Module management and interoperability**: install, activate, update, compatibility, dependencies, capability registration, API and SDK contracts, events. No direct dependencies between optional modules. Absence, deactivation or removal of a module is handled explicitly.
- **Privacy and security**: authentication, authorization, granular sharing, access control, audit, revocation and deletion of derived information. Permissions also apply to search, notifications, document extraction and AI queries.
- **Common services**: events, deadlines, notifications, reminders, global search, backup and restore. Advanced calendar or organization interfaces may be dedicated modules.
- **AI infrastructure**: configurable and controlled access to providers, documents, knowledge and module tools. Manual alternatives for essential features, minimal data sent outside, local options evaluated. The Core holds no specialist domain skills.

The Core does not need to know how to read a payslip, a medical report or the requirements of an ISEE.

### Shared knowledge model

Each module recognizes the documents of its domain, extracts information, validates it or asks for confirmation, and makes it queryable according to permissions. Information is acquired once and reused where relevant and authorized.

For each datum, where applicable: person, type of information, value and unit, responsible module, source document and section, extraction date, reference period and validity, verification state, extraction reliability, version, permissions, history of corrections.

- Distinguish documented facts, user-declared data, deductions and unverified data.
- Handle conflicts, superseded documents, updates, revocations and deletions without overwriting verified data indiscriminately.
- An AI confidence percentage is never proof of truth.
- The Module SDK should let modules register document types, information schemas, extraction capabilities, authorized queries, events and AI tools. Evaluate versioned contracts and compatibility tests. The exact model is decided after reading the code.

### Module: Procedures (Pratiche)

A generic, extensible module for administrative, bureaucratic and personal obligations, not built only around ISEE or maternity. Three areas: single procedures, life events, archive.

A procedure can hold description, requirements, people involved, owners, required and available documents, missing information, tasks, deadlines, reminders, dependencies, status, communication templates, legal sources, rules version and history. Reusable configurations and custom procedures are both supported. Examples: ISEE, leave, single allowance, change of residence, resignation, dismissal, unemployment benefit, succession, retirement. Real requirements must be verified and customized.

**Life events** coordinate several procedures, people, documents and tasks; propose or unlock follow-up tasks when conditions hold; produce reminders; show a timeline and overall progress. Examples: birth, marriage, moving, changing jobs, losing a job, retirement. The life-events engine belongs to Procedures at first, designed to evolve and integrate with other modules. It is not the Core technical event service.

**First path, "We are expecting a child"** (indicative, not legal advice; the real path depends on verified rules and the parents' data):

- Before the birth: maternity, paternity, certificates, communications to employers, contractual conditions.
- At birth: civil registration, tax code, health card, paediatrician, household composition.
- After the birth: single allowance, ISEE, benefits, parental leave.
- Return to work: rest periods, permits, remaining leave, childcare services, protections.

Recording the birth recalculates the deadlines and proposes the next procedures.

### Module: Work (Lavoro)

An autonomous, lean module specialized in understanding work documents. Not an HR system, not attendance tracking, not a copy of the company portal, and not built only to serve Procedures.

- Documents: contracts, hiring letters, payslips, annual tax certificates, contract amendments, company communications, collective agreement documents, termination papers.
- Extractable information: employer, contract, collective agreement, level, classification, duties, hiring and end dates, seniority, hours, pay, deductions, severance, leave and permit balances as stated on the payslip, contractual conditions. Never infer what cannot be derived with enough grounds.
- First version: work profile generated from documents, specialized archive, automatic recognition and extraction, handling of inconsistencies, reading of conditions, verified collective-agreement updates. Always show the reference period of the data. No manual entry of leave or permits is imposed, and a payslip balance is not a real-time balance.
- Operational procedures (resignation, leave, unemployment benefit) can live in Procedures while Work contributes to shared knowledge on its own. Calendar, finance and the AI assistant can reuse the relevant data with the needed authorizations. No mandatory dependency on Procedures, and Procedures must work without Work through minimal manual input or another authorized source.

### Regulatory updates and transparency

Evaluate a rules engine and versioned rule packages that update independently of app releases. Candidate sources: Normattiva, Gazzetta Ufficiale, INPS, Agenzia delle Entrate, Ministero del Lavoro, CNEL, local authorities and the official sources of collective agreements. Check real availability, access terms and monitoring options; do not presume APIs or feeds.

Flow: monitor sources, detect changes, AI-assisted analysis, update proposal, competent review, publication of approved rules, distribution and notification of affected users. Evaluate a dedicated repository, versions, tests, rollback and maintenance cost. The AI never publishes rules as verified on its own.

Every procedure shows: date of the last regulatory change, entry into force, last source check, last approved verification, model version, official sources and history. States: updated and verified, awaiting verification, potentially obsolete, unverified. Explain the possible consequences for the person and flag uncertainty.

### AI and deterministic rules

Rules decide, the AI interprets and assists. The AI recognizes documents, extracts information, enriches knowledge, finds missing or inconsistent data, personalizes paths, drafts, explains regulatory changes, answers with sources and proposes tasks, using the tools of installed modules within the user's authorizations. Requirements, deadlines, access conditions and calculations come from structured, versioned, verifiable rules. The assistant never invents information or hides missing data. Relevant actions and outbound sends need confirmation. Essential features work without AI.

### Interoperability example

Two family members upload their contracts and payslips. The Core stores the documents, binds them to the right identities and applies permissions. Work recognizes them and structures the data. Knowledge exposes what is authorized. Asked "my wife is about to start maternity leave, what do we need to do?", the assistant reads the available information, the verified rules of Procedures and the module tools, asks only for what is missing or ambiguous, proposes the "We are expecting a child" event, retrieves documents, builds the path, drafts communications and proposes reminders. At birth it updates the path from confirmed data. Nobody re-enters a collective agreement or employer that is already known, valid and authorized.

### Interface

Reuse Kotelo's real components, style and navigation. Core: family, documents, search, permissions, access to general services. Procedures: overview, timeline, tasks, available and missing documents, regulatory status, history, contextual assistant. Work: profile, documents, extracted information, contract conditions, alerts. No dashboards or manual fields that do not solve a real problem. Mockups only after checking the existing screens, and illustrative dates are never presented as real implementation or regulatory checks.

### Proposed sequence

A proposal, not an approved plan. Avoid invasive rewrites. Before touching code, present an architectural analysis with decisions, alternatives, risks, reusable components, incremental tasks and verification criteria.

1. Analyze the current implementation and separate documentation, actual code and gaps.
2. Formalize the boundaries of the Core (including family and identity) and of the modules, preserving existing features.
3. Verify or introduce the Knowledge Layer and the Module SDK contracts, with permissions, provenance, versions and event handling.
4. First document flow in Work: contract and payslip, extraction and verification of the data.
5. Design Procedures and the life-events engine, with the birth path and interoperability with Work.
6. Integrate versioned rules, review and transparency before giving users any operational regulatory guidance.
7. Connect the AI assistant to the authorized module tools and verify that everything works without AI.
8. Coherent mockups, integration, privacy and compatibility tests; split the work into GitHub issues with priorities, dependencies and acceptance criteria.

### Status

- Done: Home extracted into `modules/home`; `packages/module-sdk` with manifests and a registry; shared `facts` table with provenance, status, validity, append-only versions and visibility inherited from the source document; Home publishes contract facts; Work v1 (payslips and employment contracts read by AI after explicit confirmation, facts, work profile on the person page); Oiva answers from facts and reports how reliable they are.
- Done in the Core: family page and tree, people and relations editing, person page, invitations by link and acceptance.
- Open: sign-up for invited people and email delivery of invitations, reminders by email, module enabling from configuration, Procedures, versioned regulatory rules.

### Responsibilities at a glance

| Element           | Responsibility                                                        |
| ----------------- | --------------------------------------------------------------------- |
| Core              | Identity and family, documents, permissions, knowledge, SDK, services |
| Work module       | Specialist knowledge of the work domain                               |
| Procedures module | Obligations, single procedures, life events and paths                 |
| Other modules     | Knowledge and features of their own domains                           |
| AI assistant      | Interpreting and coordinating authorized information and tools        |
| Verified rules    | Requirements, conditions, calculations and deadlines                  |

The more modules are installed, the better Kotelo understands and assists the person and the family, without asking them to re-enter information that is already available.
