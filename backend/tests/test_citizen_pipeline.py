import pytest

from app.agents.citizen_graph import (
    classify_intent,
    clear_language_from_texts,
    detect_language,
    extract_facts,
    missing_information,
    resolve_reply_language,
    run_citizen_pipeline,
    split_summary_details,
)


def test_split_summary_details():
    summary, details = split_summary_details(
        "**In short:** You must be told why.\n**The law:**\n- Grounds of arrest (Art. 22(1))\n"
        "===DETAILS===\n### Jurisdiction\nMaharashtra"
    )
    assert summary.startswith("**In short:**")
    assert "===DETAILS===" not in summary
    assert details == "### Jurisdiction\nMaharashtra"


def test_split_without_marker_keeps_answer():
    assert split_summary_details("Plain answer") == ("Plain answer", None)


def test_detect_hinglish():
    assert detect_language("Mere employer ne salary nahi di") == "hi"


def test_intent_unpaid_wages():
    assert classify_intent("My employer has not paid salary for 2 months") == "unpaid_wages"


def test_missing_state_triggers_clarification_fields():
    facts = extract_facts("Mere employer ne do mahine se salary nahi di.")
    assert "unpaid_months" in facts
    missing = missing_information("unpaid_wages", facts)
    assert "state" in missing


def test_english_place_reply_does_not_stick_to_marathi():
    """English 'I am in Maharashtra, Pune' must stay English even if prior hint was mr."""
    text = "I am in Maharashtra, Pune city."
    assert resolve_reply_language(text, "mr") == "en"
    assert detect_language(text, "mr") == "en"


def test_clear_language_skips_weak_place_keeps_english_question():
    texts = [
        "Hello, police stopped me for bribes. What are my rights so I can fight against it?",
        "I am in Maharashtra, Pune city.",
    ]
    assert clear_language_from_texts(texts, fallback="mr") == "en"


def test_clear_language_keeps_marathi_question():
    texts = [
        "माझे एम्प्लॉयरनी मला पेमेंट नाही केली.",
        "Pune Maharashtra",
    ]
    assert clear_language_from_texts(texts, fallback="en") == "mr"


@pytest.mark.asyncio
async def test_pipeline_asks_clarification():
    result = await run_citizen_pipeline(
        "Mere employer ne do mahine se salary nahi di.",
        language_hint="hi",
        db=None,
    )
    assert result["clarification"]
    assert result["missing_fields"]
    assert "state" in result["missing_fields"]


@pytest.mark.asyncio
async def test_pipeline_english_followup_stays_english():
    first = "Hello, police stopped me for bribes. What are my rights so I can fight against it?"
    r1 = await run_citizen_pipeline(first, language_hint="mr", db=None)
    assert r1["language"] == "en"
    r2 = await run_citizen_pipeline(
        "I am in Maharashtra, Pune city.",
        language_hint=r1["language"],
        db=None,
        prior_user_texts=[first],
        prior_facts=r1.get("facts"),
        prior_intent=r1.get("intent"),
        prior_missing_field=(r1.get("missing_fields") or [None])[0],
        clarification_attempts=1,
    )
    assert r2["language"] == "en"


@pytest.mark.asyncio
async def test_pipeline_with_state_and_employment():
    result = await run_citizen_pipeline(
        "Mere employer ne do mahine se salary nahi di. Maharashtra, Pune. Main full-time employee hoon.",
        language_hint="hi",
        db=None,
    )
    assert result.get("jurisdiction") == "Maharashtra"
    assert not result.get("clarification")
    full = f"{result['answer']}\n{result.get('details') or ''}".lower()
    assert result["answer"].strip()
    assert "disclaimer" in full or "in short" in full
