
import json
from pathlib import Path

DATA_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "career_skills.json"
)


def analyze_skills(student_skills, career):

    with open(DATA_PATH, encoding="utf-8") as file:
        career_data = json.load(file)

    required_skills = career_data.get(career, [])

    if not required_skills:
        raise ValueError("Unsupported career")

    normalized_skills = {
        skill.strip().lower()
        for skill in student_skills
        if skill.strip()
    }

    matched_skills = [
        skill for skill in required_skills
        if skill.lower() in normalized_skills
    ]

    missing_skills = [
        skill for skill in required_skills
        if skill.lower() not in normalized_skills
    ]

    readiness = round(
        len(matched_skills) / len(required_skills) * 100,
        2
    )

    return {
        "career": career,
        "readiness_score": readiness,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "required_skills": required_skills
    }


if __name__ == "__main__":

    result = analyze_skills(
        ["Python", "Excel"],
        "Data Analyst"
    )

    print(json.dumps(result, indent=2))
