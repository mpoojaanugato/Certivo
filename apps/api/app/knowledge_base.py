from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from pypdf import PdfReader


STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "of",
    "on", "or", "that", "the", "their", "this", "to", "with", "shall", "should", "must",
}
CLAUSE_HEADING = re.compile(r"^\s*(\d+(?:\.\d+){0,3})\s+(.{3,140})\s*$")

# Running headers/footers and acquisition watermarks repeated on every page —
# they carry no clause content and pollute chunks when left in.
BOILERPLATE = re.compile(
    r"^(?:"
    r"©\s*ISO.*All rights reserved|"
    r"To use it on an internal network system.*|"
    r"This document was acquired by.*|"
    r"Machine Translated by Google|"
    r"ISO\s*\d{4,5}:\d{4}\(en\)|"
    r"^\d{1,3}$"  # bare page numbers
    r")\s*$",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ClauseSection:
    code: str
    title: str
    page: int
    text: str


def extract_clause_sections(pdf_path: str | Path) -> list[ClauseSection]:
    """Parse a standard's PDF into clause sections (code, title, page, text)."""
    path = Path(pdf_path)
    if not path.exists():
        raise FileNotFoundError(f"Knowledge-base PDF not found: {path}")

    sections: list[ClauseSection] = []
    current_code: Optional[str] = None
    current_title = ""
    current_page = 1
    current_lines: list[str] = []

    def flush() -> None:
        nonlocal current_code, current_title, current_page, current_lines
        if current_code and current_lines:
            # Repeated headings (e.g. a clause title reprinted at a page break)
            # would otherwise produce duplicate sections.
            if sections and sections[-1].code == current_code:
                prev = sections[-1]
                sections[-1] = ClauseSection(
                    prev.code,
                    prev.title,
                    prev.page,
                    prev.text + " " + " ".join(current_lines),
                )
            else:
                sections.append(ClauseSection(current_code, current_title, current_page, " ".join(current_lines)))
            current_lines = []

    done = False
    for page_number, page in enumerate(PdfReader(str(path)).pages, start=1):
        if done:
            break
        # Layout mode preserves reading order on complex two-column PDFs;
        # plain extraction interleaves text blocks and corrupts clause tagging.
        text = page.extract_text(extraction_mode="layout") or ""
        for raw_line in text.splitlines():
            line = re.sub(r"\s+", " ", raw_line).strip()
            if not line or BOILERPLATE.match(line):
                continue
            # Annexes/bibliography are guidance, not normative clauses — stop
            # there so their content isn't absorbed into the last clause
            # section. Only after clause 10 so TOC/front-matter mentions of
            # "Annex A" don't end parsing prematurely.
            in_clause_10 = current_code is not None and (current_code == "10" or current_code.startswith("10."))
            if in_clause_10 and re.match(r"^(Annex\s+[A-Z]\b|Bibliography\b)", line) and len(line) < 100:
                flush()
                done = True
                break
            match = CLAUSE_HEADING.match(line)
            # TOC entries end in dot leaders ("Title......... 12") — not real headings.
            if match and KnowledgeBase._is_clause(match.group(1)) and not re.search(r"\.{4,}", match.group(2)):
                flush()
                current_code = match.group(1)
                current_title = match.group(2).strip(" .")
                current_page = page_number
                current_lines = []
            elif current_code and line:
                current_lines.append(line)
    flush()
    # Front matter (cover, contents, foreword, intro, terms) can contain
    # clause-like lines that match the heading regex — drop everything before
    # the first clause-4 section, where the normative HLS clauses begin.
    for i, section in enumerate(sections):
        if section.code == "4" or section.code.startswith("4."):
            return sections[i:]
    return sections


class KnowledgeBase:
    def __init__(self, pdf_path: str):
        self.pdf_path = Path(pdf_path)
        self.sections = self._load()

    def _load(self) -> list[ClauseSection]:
        return extract_clause_sections(self.pdf_path)

    @staticmethod
    def _is_clause(code: str) -> bool:
        return code.split(".", 1)[0] in {"4", "5", "6", "7", "8", "9", "10"}

    def find(self, clause_code: str) -> list[ClauseSection]:
        normalized = clause_code.strip().lstrip("§")
        exact = [section for section in self.sections if section.code == normalized]
        if exact:
            return exact
        return [section for section in self.sections if section.code.startswith(normalized + ".")]

    def search(self, query: str, clause_code: Optional[str] = None, limit: int = 10) -> list[dict]:
        sections = self.find(clause_code) if clause_code else self.sections
        terms = self._terms(query)
        ranked = []
        for section in sections:
            haystack = self._terms(f"{section.code} {section.title} {section.text}")
            score = sum(term in haystack for term in terms)
            if score:
                ranked.append((score, section))
        ranked.sort(key=lambda item: (-item[0], item[1].page, item[1].code))
        return [
            {
                "clause_code": section.code,
                "title": section.title,
                "page": section.page,
                "excerpt": self._excerpt(section.text, terms),
                "score": score,
            }
            for score, section in ranked[:limit]
        ]

    def validate(self, clause_code: str, details: str) -> dict:
        sections = self.find(clause_code)
        if not sections:
            raise ValueError(f"Clause {clause_code} was not found in the PDF")
        source = " ".join(section.text for section in sections)
        requirements = self._requirements(source)
        detail_terms = self._terms(details)
        checks = []
        for requirement in requirements:
            terms = self._terms(requirement)
            matched = sorted(term for term in terms if len(term) > 3 and term in detail_terms)
            ratio = len(matched) / max(1, len([term for term in terms if len(term) > 3]))
            checks.append({
                "requirement": requirement,
                "status": "covered" if ratio >= 0.45 else "missing_or_incomplete",
                "matched_terms": matched[:8],
            })
        missing = sum(check["status"] != "covered" for check in checks)
        title = sections[0].title
        return {
            "clause_code": clause_code,
            "title": title,
            "result": "incomplete" if missing else "no_obvious_gaps",
            "summary": f"{missing} of {len(checks)} extracted requirement(s) need more evidence." if checks else "No normative requirement sentence was extracted for this section.",
            "requirements": checks,
            "pages": sorted({section.page for section in sections}),
            "limitation": "This is a text and keyword comparison against the supplied PDF, not a certification or legal conformity assessment.",
        }

    @staticmethod
    def _terms(value: str) -> set[str]:
        return {term for term in re.findall(r"[a-z0-9]+", value.lower()) if term not in STOP_WORDS}

    @staticmethod
    def _requirements(text: str) -> list[str]:
        sentences = re.split(r"(?<=[.;])\s+", text)
        result = []
        for sentence in sentences:
            sentence = sentence.strip(" .;")
            # "will" is included because machine-translated editions render
            # normative "shall" as "will".
            if 30 <= len(sentence) <= 600 and re.search(r"\b(shall|must|required to|will)\b", sentence, re.I):
                if sentence not in result:
                    result.append(sentence)
        return result[:20]

    @staticmethod
    def _excerpt(text: str, terms: set[str]) -> str:
        sentences = re.split(r"(?<=[.;])\s+", text)
        for sentence in sentences:
            if sum(term in KnowledgeBase._terms(sentence) for term in terms) >= max(1, min(3, len(terms))):
                return sentence[:600]
        return text[:600]