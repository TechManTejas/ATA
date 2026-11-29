from __future__ import annotations

from sqlalchemy import select

from app.agents.citizen_graph import run_citizen_pipeline
from app.models.conversation import Conversation, ConversationMode, Message, MessageRole
from app.models.user import User
from app.services.case_context import format_case_prompt_block, load_case_context
from app.services.llm import get_llm


async def run_assistant_turn(
    db,
    conversation: Conversation,
    user_message: Message,
    user: User,
) -> Message:
    case_ctx = await load_case_context(db, user.id, conversation.case_id)

    if conversation.mode == ConversationMode.citizen:
        history = (
            await db.execute(
                select(Message)
                .where(
                    Message.conversation_id == conversation.id,
                    Message.id != user_message.id,
                )
                .order_by(Message.created_at.asc())
            )
        ).scalars().all()
        prior_user_texts = [m.content for m in history if m.role == MessageRole.user]
        prior_assistant = next((m for m in reversed(history) if m.role == MessageRole.assistant), None)
        prior_struct = (prior_assistant.structured or {}) if prior_assistant else {}
        prior_facts = prior_struct.get("facts")
        prior_intent = prior_struct.get("intent")
        prior_missing = (prior_struct.get("missing_fields") or [None])[0]
        meta = dict(conversation.meta or {})
        if not prior_intent:
            prior_intent = meta.get("last_intent")
        if not prior_facts:
            prior_facts = meta.get("last_facts")
        if not prior_missing:
            prior_missing = meta.get("last_missing_field")
        clarification_attempts = int(meta.get("clarification_attempts") or 0)
        if prior_missing and prior_missing == meta.get("last_missing_field"):
            clarification_attempts = clarification_attempts
        else:
            clarification_attempts = 0

        result = await run_citizen_pipeline(
            user_message.content,
            language_hint=conversation.language or user.preferred_language,
            db=db,
            prior_user_texts=prior_user_texts,
            prior_facts=prior_facts if isinstance(prior_facts, dict) else None,
            prior_intent=prior_intent if isinstance(prior_intent, str) else None,
            prior_missing_field=prior_missing if isinstance(prior_missing, str) else None,
            clarification_attempts=clarification_attempts,
            prior_answer=(
                {
                    "content": prior_assistant.content,
                    "details": prior_struct.get("details"),
                    "citations": prior_assistant.citations or [],
                }
                if prior_assistant is not None and prior_struct.get("kind") == "legal_answer"
                else None
            ),
            case_context=case_ctx,
        )
        if result.get("jurisdiction"):
            conversation.jurisdiction = result["jurisdiction"]
        # Persist language oscillation on the conversation
        if result.get("language"):
            conversation.language = result["language"]
        next_missing = (result.get("missing_fields") or [None])[0]
        meta["last_intent"] = result.get("intent")
        meta["last_facts"] = result.get("facts")
        meta["last_missing_field"] = next_missing
        if result.get("clarification") and next_missing:
            meta["clarification_attempts"] = (
                clarification_attempts + 1
                if next_missing == prior_missing
                else 1
            )
        else:
            meta["clarification_attempts"] = 0
        conversation.meta = meta
        structured = {
            "intent": result.get("intent"),
            "facts": result.get("facts"),
            "jurisdiction": result.get("jurisdiction"),
            "missing_fields": result.get("missing_fields"),
            "clarification": result.get("clarification"),
            "uncertainty": result.get("uncertainty"),
            "language": result.get("language"),
            "kind": "clarification" if result.get("clarification") else "legal_answer",
            "details": result.get("details"),
        }
        return Message(
            conversation_id=conversation.id,
            role=MessageRole.assistant,
            content=result.get("answer") or "",
            language=result.get("language"),
            structured=structured,
            citations=result.get("sources") or [],
        )

    llm = get_llm()
    mode = conversation.mode.value
    system = {
        ConversationMode.student: (
            "You are A.T.A. Student Learning Mentor. Explain Indian law clearly, "
            "use examples, invite follow-ups, never fabricate citations."
        ),
        ConversationMode.professional: (
            "You are A.T.A. Professional Research Assistant. Distinguish retrieved "
            "sources from AI analysis. Never invent case citations or URLs."
        ),
    }.get(conversation.mode, "You are A.T.A.")
    if case_ctx:
        system = f"{system}\n\n{format_case_prompt_block(case_ctx)}"

    content = await llm.complete(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user_message.content},
        ],
        mode=mode,
        training_consent=bool(getattr(user, "training_consent", False)),
    )
    return Message(
        conversation_id=conversation.id,
        role=MessageRole.assistant,
        content=content,
        language=conversation.language,
        structured={"kind": f"{mode}_answer", "case_id": case_ctx.get("case_id") if case_ctx else None},
        citations=[],
    )
