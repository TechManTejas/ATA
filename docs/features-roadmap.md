# A.T.A. — Feature List & Harvey-Parity Roadmap

**Awaaz · Tathya · Adhikar** — voice-first Indian legal intelligence.

Honest status: **Done** = production-usable MVP; **Partial** = API/UI exists but depth ≠ Harvey; **Todo** = missing.

---

## 1. Built today

### Voice & talk
- [x] Voice-first Talk (mic, TTS listen/stop, auto-speak)
- [x] Multilingual oscillation (13 Indian languages + Hinglish / Roman script)
- [x] Clarifying questions before answering
- [x] Short summarized answers + “Show full explanation”
- [x] Live web-grounded answers (Gemini search) with source chips
- [x] BNSS/BNS/BSA ↔ old CrPC/IPC **verified map** (JSON + DB `StatuteMap` + `/api/legal/code-map`; Talk + citation integrity wired)

### Cases & documents
- [x] Cases workspace (create / list / open / delete)
- [x] Upload PDF + images + Office/email formats
- [x] AI document analysis + case rollup + **extracted_fields**
- [x] Matter workspace (parties, issues, timeline, exhibits, shares, ask)
- [x] “Talk about this case” with case context
- [x] **Vault extraction grid** (editable columns + verification flags)
- [x] **TipTap Analysis** work products (versions, export → HITL)
- [x] **Court pack ZIP** (cause title, pleading, verification, annexures) + HITL review
- [x] **Procedure agents** (FIR / bail / labour / eviction / consumer → checklist + draft + portal deep-links)

### Product shell
- [x] Web app (Talk, Cases, History, Settings) — Research folded into Case command center
- [x] Auth + Docker stack
- [ ] Mobile Cases (Talk/History/Settings only)

### Case command center
- [x] Unified matter UI (vault + KPIs/charts + research/precedents/draft/playbooks — no Research Lab tabs)
- [x] One “Research this matter” command (deep research + precedents + matter ask in parallel)
- [x] `/research` redirects to Cases

---

## 2. Research & reasoning (Harvey-class)

| # | Feature | Status |
|---|---------|--------|
| 1 | Deep legal research with verified primary sources + pin cites | Partial (**real 384-d embeddings** + curated BNS/BNSS/BSA/Constitution seed + pgvector hybrid; not full India Code) |
| 2 | Multi-jurisdiction research (all Indian states + central) | Partial (jurisdiction string; no state statute libraries) |
| 3 | Precedent finder | Partial (LLM/web + corpus; no full judgment DB) |
| 4 | Citation treatment checks | Partial (**landmark JudgmentNode/TreatmentEdge graph-first**; LLM gaps at low confidence — not Shepard’s completeness) |
| 5 | Matter-type playbooks / workflows | Partial (playbooks + **procedure_graph** runners; portal deep-links only, not live e-filing) |

---

## 3. Documents & vault (Harvey core)

| # | Feature | Status |
|---|---------|--------|
| 6 | Bulk document vault (folders, matters, versions, permissions) | Partial (folders + versions + ACL; **extraction spreadsheet** Done MVP) |
| 7 | Contract review & redlines | Partial (JSON risks + OOXML redline DOCX; not full track-changes UI) |
| 8 | Clause extraction & comparison | Partial (pairwise LLM; vault grid columns for clauses) |
| 9 | Due diligence Q&A | Partial (vault RAG + embeddings; not deal checklist engine) |
| 10 | Drafting: notices, complaints, petitions, memos, emails | Partial (templates + Analysis editor + **court pack ZIP**) |
| 11 | Table / chronology extraction | Partial (LLM chronology + extraction grid) |
| 12 | Multi-format + OCR | Partial (many formats; vision OCR when keyed) |

---

## 4. Matters / cases

| # | Feature | Status |
|---|---------|--------|
| 13 | Full matter workspace (parties, timeline, issues, strategy) | Done |
| 14 | Evidence timeline & exhibit binder | Done |
| 15 | Issue → authority mapping / brief outline | Done |
| 16 | Ask across the whole matter | Partial (RAG retrieval + ask; not page-perfect cites) |
| 17 | Collaboration (comments, shares, roles) | Partial (shares + roles; comments Todo) |

---

## 5. Assistant UX

| # | Feature | Status |
|---|---------|--------|
| 18 | Project-based chats | Done |
| 19 | Saved prompts / firm playbooks | Partial (per-user prompts; firm-wide share incomplete) |
| 20 | Citation integrity | Partial (deterministic+LLM-capped + **map-backed trust boost**) |
| 21 | Export to Word / PDF with footnotes | Partial (DOCX + HITL; Indic PDF limited) |
| 22 | Audit log | Done (per-user) |

---

## 6. Voice (A.T.A. edge)

| # | Feature | Status |
|---|---------|--------|
| 23 | Voice inside a matter | Done |
| 24 | Meeting → issues + follow-ups | Done |
| 25 | Voice drafting | Done (queues HITL review) |

---

## 7. Trust, security, enterprise

| # | Feature | Status |
|---|---------|--------|
| 26 | Indian data residency + encryption at rest | Partial (region flag + app Fernet; prod requires key; not dedicated IN VPC) |
| 27 | Privilege / no-training controls | Done (Settings + LLM metadata) |
| 28 | SSO, firm admin, usage billing | Todo |
| 29 | Human-in-loop review before send | Partial (HITL for exports + **court packs**; second-reviewer for low integrity) |
| 30 | Hallucination guards + citation confidence | Partial (fail-closed parse; map-backed floor) |

---

## 8. India-specific

| # | Feature | Status |
|---|---------|--------|
| 31 | BNS / BNSS / BSA + old IPC / CrPC mapping | Done MVP (seeded map table + API + Talk/integrity wiring; expandable) |
| 32 | State labour / police / consumer portal integrations | Partial (URL catalogs / deep-links in procedure agents, not live APIs) |
| 33 | Vernacular drafting + voice in 13+ languages | Done (Talk + draft language) |
| 34 | Legal aid / DLSA pathways | Partial (bundles + prompts + portal links) |

---

## 9. Harvey MVP shipped (this epic)

1. Primary law corpus + real embeddings + pgvector hybrid_search  
2. Verified old↔new statute map  
3. Landmark treatment graph  
4. TipTap Analysis + CaseWorkProduct versions  
5. Vault extraction grid  
6. Court-ready pack ZIP + HITL  
7. India procedure agents (checklist/draft/portals — **not** live e-filing)

### Still out of scope
- Full India Code scrape / paid SCC license  
- Live e-filing to eCourts / CCTNS  
- Multiplayer collaborative editing / firm SSO  

---

## 10. Product positioning

| | Harvey | A.T.A. |
|---|--------|--------|
| Primary user | Law firms / BigLaw | Citizens + students + professionals |
| Interface | Text / documents first | **Voice first** + documents |
| Geography | US / global firm work | **India-first** |
| Languages | Mostly English | **13+ Indian languages** |
| Access | Enterprise | Citizen-accessible + research tool |

A.T.A. should match Harvey on **vault, draft, research, citations**, and win on **voice + vernacular + Indian procedure**.
