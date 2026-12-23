"""Coarse question categories for usage metrics. Question text is never stored."""

import re

# First match wins, so the more specific intents come first.
CATEGORIES = [
    ("contact", r"contact|e-?mail|reach|linkedin|github|resume|hire him"),
    ("availability", r"availab|immediate|join|notice period|relocat|start date"),
    ("education", r"degree|educat|universit|stud(y|ied)|master|college|coursework"),
    ("ai", r"\b(ai|ml|rag|llm)\b|langchain|retriev|embedding|clinical|agentic|model"),
    ("projects", r"project|built|portfolio|hackathon"),
    ("skills", r"skill|database|messaging|technolog|stack|java|spring|python|kafka|cloud|aws|docker|test"),
    ("experience", r"experience|work|compan|role|job|intern"),
    ("overview", r"about|who|summary|background|tell me"),
]


def categorise(question: str) -> str:
    for name, pattern in CATEGORIES:
        if re.search(pattern, question, re.I):
            return name
    return "other"
