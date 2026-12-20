"""Checks that decide whether a story may be published without an editor.

1. fact_check: the model must quote the source for every claim, code checks the
   quotes, and the source must not be a rumour, satire, advertising or opinion.
2. unsupported_numbers: figures are compared in plain code, not by the model.
3. compare_reports: a second, independent source must confirm sensitive stories
   and every story from a source that is not marked as trusted.
"""

import html
import os
import re

from services.ai import ask_json

DEFAULT_THRESHOLD = 0.80
SOURCE_KINDS = {
    "report": None,
    "rumour": "स्रोत हल्ला वा अपुष्ट दाबीमा मात्र आधारित छ।",
    "satire": "स्रोत व्यङ्ग्य हो।",
    "advertisement": "स्रोत विज्ञापन हो।",
    "opinion": "स्रोत विचार हो, समाचार होइन।",
}
VERDICTS = ["confirms", "contradicts", "repeats", "different"]

# Devanagari letters and signs, without the sentence marks । and ॥.
_WORD = re.compile(r"[\w\u0900-\u0963\u0966-\u097f]+")
_NUMBER = re.compile(r"\d+(?:\.\d+)?")
_NUMBER_WORDS = {
    word: str(value)
    for words in (
        "one two three four five six seven eight nine ten eleven twelve",
        "एक दुई तीन चार पाँच छ सात आठ नौ दश एघार बाह्र",
    )
    for value, word in enumerate(words.split(), start=1)
}


def plain_text(value: str) -> str:
    return html.unescape(re.sub(r"<[^>]*>", " ", value)).strip()


def _numbers(text: str) -> set[str]:
    # str.isdecimal covers Devanagari digits, so ५ and 5 compare as equal.
    text = "".join(str(int(char)) if char.isdecimal() else char for char in text)
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    return {
        f"{float(number):g}" if "." in number else str(int(number))
        for number in _NUMBER.findall(text)
    }


def unsupported_numbers(source_text: str, article_text: str) -> list[str]:
    """Figures in the article that the source never mentions."""
    known = _numbers(source_text)
    for word in re.findall(r"[a-z]+|[\u0900-\u097f]+", source_text.lower()):
        if word in _NUMBER_WORDS:
            known.add(_NUMBER_WORDS[word])
    return sorted(_numbers(article_text) - known)


def threshold() -> float:
    return float(os.getenv("FACT_CHECK_MIN_CONFIDENCE", str(DEFAULT_THRESHOLD)))


def _ask(name: str, instructions: str, evidence: str, properties: dict) -> dict:
    # A stronger model can be used here than for writing.
    return ask_json(name, instructions, evidence, properties, os.getenv("FACT_CHECK_MODEL"))


def _is_quoted(quote: str, source_text: str) -> bool:
    """Whether the quote really comes from the source; small copying slips are allowed."""
    words = _WORD.findall(quote.lower())
    known = set(_WORD.findall(source_text.lower()))
    return bool(words) and sum(word in known for word in words) >= 0.8 * len(words)


def fact_check(headline: str, excerpt: str, draft: dict) -> dict:
    """Judge a draft. It passes only if every claim is backed by words found in the source."""
    result = _ask(
        "fact_check",
        "You are a strict fact-checker for a Nepali news portal.\n"
        "claims: split the proposed headline, summary and content into every separate claim: who, what, "
        "where, when, figures, quotes, cause, blame, purpose, current situation, reactions and who said it. "
        "Include small additions such as 'treatment is under way', 'the reason is not known yet' or "
        "'to help local people'. Write each claim in Nepali. For each claim copy into quote the exact words of the source headline or "
        "excerpt, in the source's language, that state it. Leave quote empty if the source does not state "
        "it. Set supported to false if quote is empty, or if the claim is stronger, more certain or more "
        "specific than the quote. Faithful translation and paraphrase are supported. Do not use outside "
        "knowledge, and do not excuse a claim because it is likely or harmless.\n"
        "source_kind: rumour if the only evidence is a social media post, an unnamed person or an "
        "unconfirmed claim, even when the source openly calls it unconfirmed; satire; advertisement; "
        "opinion if it presents a view or a horoscope as fact; otherwise report.\n"
        "high_risk: true if being wrong could cause harm: deaths or injuries, disasters, crime or "
        "wrongdoing by a named person or group, elections, government decisions, religious or ethnic "
        "conflict, health advice, banks, prices or markets, or anything based on unnamed people or "
        "social media posts.\n"
        "confidence: how sure you are of these answers, from 0 to 1.",
        f"Source headline: {headline}\nSource excerpt: {excerpt}\n\n"
        f"Proposed headline: {draft['headline']}\n"
        f"Proposed summary: {draft.get('summary', '')}\n"
        f"Proposed content: {draft['content']}",
        {
            "claims": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "claim": {"type": "string"},
                        "quote": {"type": "string"},
                        "supported": {"type": "boolean"},
                    },
                    "required": ["claim", "quote", "supported"],
                    "additionalProperties": False,
                },
            },
            "source_kind": {"type": "string", "enum": list(SOURCE_KINDS)},
            "high_risk": {"type": "boolean"},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        },
    )
    try:
        claims = [(str(item["claim"]), str(item["quote"]), item["supported"] is True) for item in result["claims"]]
        confidence, kind = float(result["confidence"]), result["source_kind"]
        if not claims or not 0 <= confidence <= 1 or kind not in SOURCE_KINDS or not isinstance(result["high_risk"], bool):
            raise ValueError("Incomplete fact check")
    except (KeyError, TypeError, ValueError) as error:
        raise RuntimeError("AI returned an invalid fact-check result") from error

    source_text = f"{headline}\n{excerpt}"
    issues = [
        f"स्रोतमा नभेटिएको दाबी: {claim}"
        for claim, quote, supported in claims
        if not supported or not _is_quoted(quote, source_text)
    ]
    if SOURCE_KINDS[kind]:
        issues.append(SOURCE_KINDS[kind])
    return {
        "passes": not issues and confidence >= threshold(),
        "high_risk": result["high_risk"],
        "confidence": confidence,
        "issues": issues,
    }


def compare_reports(article_text: str, headline: str, excerpt: str) -> str:
    """How another outlet's report relates to an article the portal already has."""
    result = _ask(
        "report_comparison",
        "Compare a news article with a report from another news outlet. Choose one verdict.\n"
        "different: the report is about another event.\n"
        "contradicts: same event, but the report denies it or disagrees on a main fact such as who, "
        "what, where or the number of victims.\n"
        "repeats: same event, but the report only passes on what another outlet or a social media "
        "post said, so it is not independent evidence.\n"
        "confirms: same event, and the report itself states the article's main claims.\n"
        "When unsure between confirms and another verdict, do not choose confirms.",
        f"Article:\n{article_text}\n\nOther report headline: {headline}\nOther report excerpt: {excerpt}",
        {"verdict": {"type": "string", "enum": VERDICTS}},
    )
    if result.get("verdict") not in VERDICTS:
        raise RuntimeError("AI returned an invalid comparison result")
    return result["verdict"]
