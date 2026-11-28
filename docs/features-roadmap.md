# A.T.A. — Feature List & Harvey-Parity Roadmap

**Awaaz · Tathya · Adhikar** — voice-first Indian legal intelligence.

Honest status: **Done** = production-usable; **Partial** = API/UI exists but depth ≠ Harvey; **Todo** = missing.

---

## 1. Built today

### Voice & talk
- [x] Voice-first Talk (mic, TTS listen/stop, auto-speak)
- [x] Multilingual oscillation (13 Indian languages + Hinglish / Roman script)
- [x] Clarifying questions before answering
- [x] Short summarized answers + “Show full explanation”
- [x] Live web-grounded answers (Gemini search) with source chips
- [x] BNSS/BNS/BSA ↔ old CrPC/IPC mapping (prompt + section hints; not full statute DB)

### Cases & documents
- [x] Cases workspace (create / list / open / delete)
- [x] Upload PDF + images + Office/email formats
- [x] AI document analysis + case rollup
- [x] Matter workspace (parties, issues, timeline, exhibits, shares, ask)
- [x] “Talk about this case” with case context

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
| 1 | Deep legal research with verified primary sources + pin cites | Partial (LLM + web + thin seed corpus; stub embeddings) |
| 2 | Multi-jurisdiction research (all Indian states + central) | Partial (jurisdiction string; no state statute libraries) |
| 3 | Precedent finder | Partial (LLM/web analogous authorities; no judgment DB) |
| 4 | Citation treatment checks | Partial (heuristic, not Shepard’s/KeyCite) |
| 5 | Matter-type playbooks / workflows | Partial (4 playbooks + **runner** that creates issues; not full agent) |

---

## 3. Documents & vault (Harvey core)

| # | Feature | Status |
|---|---------|--------|
| 6 | Bulk document vault (folders, matters, versions, permissions) | Partial (folders + versions + **folder-scoped CaseShare ACL**; no bulk zip UX) |
| 7 | Contract review & redlines | Partial (JSON risks + **OOXML redline DOCX** download; not full track-changes UI) |
| 8 | Clause extraction & comparison | Partial (pairwise LLM over truncated text) |
| 9 | Due diligence Q&A | Partial (**vault RAG chunks** + LLM; not deal checklist engine) |
| 10 | Drafting: notices, complaints, petitions, memos, emails | Partial (8 templates → markdown; not court-form packs) |
| 11 | Table / chronology extraction | Partial (LLM chronology; not structural PDF tables) |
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
| 20 | Citation integrity | Partial (deterministic+LLM-capped; not India Code verified) |
| 21 | Export to Word / PDF with footnotes | Partial (DOCX footnote markers + authorities section; Indic PDF limited) |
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
| 29 | Human-in-loop review before send | Partial (second-reviewer required for low integrity; self-acknowledge only if send_ready) |
| 30 | Hallucination guards + citation confidence | Partial (fail-closed parse; source-grounded score floor) |

---

## 8. India-specific

| # | Feature | Status |
|---|---------|--------|
| 31 | BNS / BNSS / BSA + old IPC / CrPC mapping | Partial (prompt map; not full statute ingest) |
| 32 | State labour / police / consumer portal integrations | Partial (URL catalogs, not live APIs) |
| 33 | Vernacular drafting + voice in 13+ languages | Done (Talk + draft language) |
| 34 | Legal aid / DLSA pathways | Partial (bundles + prompts) |

---

## 9. Next build order (autonomy path)

1. **Primary law corpus + real embeddings** — replace stub retrieval  
2. **Matter agent** — playbook → draft → exhibits → HITL → export pack without babysitting  
3. **Court-ready export packs** — cause title, verification, annexures ZIP  
4. **True India Code pin verification**  
5. **SSO / firm roles / comments**  
6. **Mobile Cases**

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
