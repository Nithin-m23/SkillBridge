
import json
from pathlib import Path
from urllib.parse import urlparse


COURSES_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "courses.json"
)


def normalize_skill(skill):
    return skill.strip().casefold()


def load_courses():
    with open(COURSES_PATH, encoding="utf-8") as file:
        courses = json.load(file)

    if not isinstance(courses, list):
        raise ValueError("Invalid course catalogue")

    return courses


def recommend_courses(
    missing_skills,
    market_skills=None,
    free_only=False,
    difficulty="All",
    limit=30
):
    courses = load_courses()

    market_skills = market_skills or []

    missing = {
        normalize_skill(skill): skill
        for skill in missing_skills
        if isinstance(skill, str) and skill.strip()
    }

    market = {
        normalize_skill(skill)
        for skill in market_skills
        if isinstance(skill, str) and skill.strip()
    }

    recommendations = []
    seen_ids = set()

    for course in courses:

        course_id = course["id"]

        if course_id in seen_ids:
            continue

        parsed_url = urlparse(course["url"])

        if parsed_url.scheme != "https" or not parsed_url.netloc:
            continue

        course_skills = {
            normalize_skill(skill)
            for skill in course.get("skills", [])
        }

        matched = course_skills.intersection(missing)

        if not matched:
            continue

        cost = course.get("cost", "").casefold()

        is_free = cost.startswith("free") and "paid" not in cost

        if free_only and not is_free:
            continue

        course_difficulty = course.get(
            "difficulty", ""
        ).casefold()

        if difficulty.casefold() != "all":
            if difficulty.casefold() not in course_difficulty:
                continue

        market_matches = matched.intersection(market)

        # Ranking based on skill coverage and market priority
        score = (
            len(matched) * 10
            + len(market_matches) * 5
            + (2 if is_free else 0)
        )

        recommendation = {
            **course,
            "matched_skills": [
                missing[skill]
                for skill in sorted(matched)
            ],
            "market_priority_skills": [
                missing[skill]
                for skill in sorted(market_matches)
            ],
            "match_score": score,
            "free_learning": is_free,
            "recommendation_reason": (
                "Helps you learn "
                + ", ".join(
                    missing[skill]
                    for skill in sorted(matched)
                )
                + "."
            )
        }

        recommendations.append(recommendation)
        seen_ids.add(course_id)

    recommendations.sort(
        key=lambda course: (
            -course["match_score"],
            course["title"].casefold()
        )
    )

    recommendations = recommendations[:limit]

    covered = {
        normalize_skill(skill)
        for course in recommendations
        for skill in course["matched_skills"]
    }

    uncovered_skills = [
        original
        for normalized, original in missing.items()
        if normalized not in covered
    ]

    return {
        "success": True,
        "total_courses": len(recommendations),
        "free_courses": sum(
            course["free_learning"]
            for course in recommendations
        ),
        "covered_skills": [
            missing[skill]
            for skill in sorted(covered)
        ],
        "uncovered_skills": uncovered_skills,
        "recommendations": recommendations,
        "source": "Curated SkillBridge Course Catalogue",
        "disclaimer": (
            "Course availability, pricing and certification "
            "conditions may change. Check the official provider "
            "before enrolling."
        )
    }
