# A.T.A. — Feature List & Harvey-Parity Roadmap

**Awaaz · Tathya · Adhikar** — voice-first Indian legal intelligence.

This document lists **what exists today** and **what to add** to reach Harvey-class research / analysis capability, while keeping A.T.A.’s citizen + vernacular edge.

---

## 1. Built today

### Voice & talk
- [x] Voice-first Talk (mic, TTS listen/stop, auto-speak)
- [x] Multilingual oscillation (13 Indian languages + Hinglish / Roman script)
- [x] Clarifying questions before answering
- [x] Short summarized answers + “Show full explanation”
- [x] Live web-grounded answers (Gemini search) with source chips
- [x] Precise citations (Constitution, BNSS/BNS/BSA with old CrPC/IPC mapping)

### Cases & documents
- [x] Cases workspace (create / list / open / delete)
- [x] Upload PDF + images (JPEG, PNG, WebP, GIF, BMP, TIFF, HEIC)
- [x] AI document analysis (summary, facts, provisions, articles, next steps)
- [x] Case rollup of sections & articles across uploads
- [x] “Talk about this case” — voice/chat with case context

### Product shell
- [x] Web app (Talk, Cases, History, Settings)
- [x] Light / dark theme (maroon / rose palette)
- [x] Auth (register, login, demo user, delete account)
- [x] Docker one-command stack (Postgres, Redis, API, Web)
- [x] Mobile app baseline (Talk / History / Settings; Cases not yet)

### Backend
- [x] FastAPI + citizen LangGraph pipeline
- [x] Legal corpus search (seeded statutes / portals)
- [x] Research notes + upload APIs
- [x] Stub LLM fallback when keys / quota fail

---

## 2. Research & reasoning (Harvey-class)

| # | Feature | Status |
|---|---------|--------|
| 1 | Deep legal research with verified primary sources + pin cites | Done (`/research` + `/api/intelligence/research`) |
| 2 | Multi-jurisdiction research (all Indian states + central) | Done (jurisdiction param; UK/US later) |
| 3 | Precedent finder (similar cases, holdings, distinguishing factors) | Done |
| 4 | Citation treatment checks (followed / overruled / distinguished) | Done (grounded heuristic, not formal citator) |
| 5 | Matter-type playbooks / workflows (FIR, wages, bail, eviction, etc.) | Done |

---

## 3. Documents & vault (Harvey core)

| # | Feature | Status |
|---|---------|--------|
| 6 | Bulk document vault (folders, matters, versions, permissions) | Done (folders + versions + CaseShare ACL) |
| 7 | Contract review & redlines (risks, missing clauses, fallback language) | Done |
| 8 | Clause extraction & comparison across many docs | Done |
| 9 | Due diligence Q&A over a full deal / case file | Done |
| 10 | Drafting: notices, complaints, petitions, memos, emails | Done |
| 11 | Table / chronology extraction from large PDFs | Done |
| 12 | Multi-format: DOCX, PPTX, Excel, email + scaled OCR | Done (PDF/images/DOCX/PPTX/XLSX/CSV/EML/TXT) |

---

## 4. Matters / cases (extend what we started)

| # | Feature | Status |
|---|---------|--------|
| 13 | Full matter workspace (parties, timeline, issues, strategy) | Done |
| 14 | Evidence timeline & exhibit binder | Done |
| 15 | Issue → authority mapping (automatic brief outline) | Done (`/issues/{id}/brief`) |
| 16 | Ask across the whole matter (not one doc at a time) | Done (`POST /cases/{id}/ask`) |
| 17 | Collaboration (comments, shares, lawyer / associate / client roles) | Todo (ACL shares Done; comments/roles Todo) |

---

## 5. Assistant UX

| # | Feature | Status |
|---|---------|--------|
| 18 | Project-based chats (each matter = persistent AI workspace) | Done (case-linked chats + matter workspace) |
| 19 | Saved prompts / firm playbooks | Done (`/api/workspace/prompts` + Talk chips) |
| 20 | Citation integrity (every claim linked to a source) | Done (anchors + verify endpoint + UI) |
| 21 | Export to Word / PDF with footnotes | Done |
| 22 | Audit log (who asked what, which sources) | Done (`/api/workspace/audit`) |

---

## 6. Voice (A.T.A. edge)

| # | Feature | Status |
|---|---------|--------|
| 23 | Voice inside a matter | Done |
| 24 | Meeting / client-call transcription → issues + follow-ups | Done |
| 25 | Voice drafting (“dictate a legal notice…”) | Done |

---

## 7. Trust, security, enterprise

| # | Feature | Status |
|---|---------|--------|
| 26 | Indian data residency + encryption at rest | Done (region IN + app-layer crypto) |
| 27 | Privilege / no-training-on-client-data controls | Done (Settings + LLM no-train) |
| 28 | SSO, firm admin, usage billing | Todo |
| 29 | Human-in-loop review before send to court / client | Done (OutboundReview queue) |
| 30 | Hallucination guards + confidence on citations | Done (per-message integrity + guard) |

---

## 8. India-specific (beat Harvey here)

| # | Feature | Status |
|---|---------|--------|
| 31 | BNS / BNSS / BSA + old IPC / CrPC mapping | Done (prompt + section map) |
| 32 | State labour / police / consumer portal integrations | Done (`/api/workspace/portals`) |
| 33 | Vernacular drafting + voice in 13+ languages | Done (Talk + draft language) |
| 34 | Legal aid / DLSA pathways for citizens | Done (`/api/workspace/legal-aid` + answer prompts) |

---

## 9. Suggested build order

1. **Vault + bulk docs** — folders, versions, DOCX, matter-wide index  
2. **Draft / redline** — notices, petitions, contract risk flags  
3. **Matter-wide Q&A** — ask across all evidence in a case  
4. **Citation-safe research** — pin cites, treatment, export Word/PDF  
5. **Enterprise security** — residency, SSO, privilege, audit  
6. **Voice drafting + call notes** — keep the differentiator sharp  

---

## 10. Product positioning

| | Harvey | A.T.A. |
|---|--------|--------|
| Primary user | Law firms / BigLaw | Citizens + students + professionals |
| Interface | Text / documents first | **Voice first** + documents |
| Geography | US / global firm work | **India-first** (BNS/BNSS/BSA, state law) |
| Languages | Mostly English | **13+ Indian languages** |
| Access | Enterprise | Citizen-accessible + research tool |

A.T.A. should match Harvey on **vault, draft, research, citations**, and win on **voice + vernacular + Indian procedure**.
