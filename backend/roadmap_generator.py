import time
from google.genai import errors
import os
import json
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv(Path(__file__).parent / ".env")

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.5-flash-lite"
)


def generate_roadmap(
    career,
    existing_skills,
    missing_skills,
    hours_per_week=10
):
    prompt = f"""
    You are SkillBridge, an expert AI career mentor.

    Target career: {career}
    Existing skills: {existing_skills}
    Missing skills: {missing_skills}
    Available study hours per week: {hours_per_week}

    Create a personalised learning roadmap.

    Requirements:
    1. Prioritize missing skills.
    2. Avoid repeating existing skills unnecessarily.
    3. Organize learning into weekly milestones.
    4. Recommend free learning resources.
    5. Include practical exercises.
    6. Include a final portfolio project.
    7. Keep the workload realistic.
    8. Do not invent course URLs.

    Return a JSON object in this format:

    {{
        "career": "{career}",
        "estimated_weeks": 6,
        "summary": "Personalised roadmap summary",
        "roadmap": [
            {{
                "week": 1,
                "skill": "Skill name",
                "topics": ["Topic 1", "Topic 2"],
                "resource": "Resource name",
                "practice": "Practical exercise",
                "hours": 10
            }}
        ],
        "final_project": {{
            "title": "Project title",
            "description": "Project description",
            "skills_used": ["Skill 1", "Skill 2"]
        }},
        "career_advice": "Personalised career advice"
    }}

    Adjust the duration and hours to the student's
    actual requirements.
    """

    
    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )

            result = json.loads(response.text)
            result["source"] = "Gemini AI"
            return result

        except errors.APIError as e:
            print(f"AI request failed: {e.code}")

            if e.code not in (429, 500, 502, 503, 504):
                break

            if attempt < 2:
                print("Retrying AI request...")
                time.sleep(2 ** (attempt + 1))

        except (ValueError, TypeError):
            break

    print("Using fallback roadmap...")

    return {
        "career": career,
        "source": "Rule-based fallback",
        "estimated_weeks": len(missing_skills) + 1,
        "summary": (
            "AI is temporarily unavailable. "
            "This roadmap is based on your skill gaps."
        ),
        "roadmap": [
            {
                "week": i + 1,
                "skill": skill,
                "topics": [
                    f"{skill} fundamentals",
                    f"Practical applications of {skill}"
                ],
                "resource": f"Free tutorials for {skill}",
                "practice": f"Complete a practical {skill} exercise",
                "hours": hours_per_week
            }
            for i, skill in enumerate(missing_skills)
        ],
        "final_project": {
            "title": f"{career} Portfolio Project",
            "description": (
                "Build a practical project using "
                "your newly acquired skills."
            ),
            "skills_used": missing_skills
        },
        "career_advice": (
            "Practice consistently and build "
            "a strong project portfolio."
        )
    }



if __name__ == "__main__":

    result = generate_roadmap(
        career="Data Analyst",
        existing_skills=["Python", "Excel"],
        missing_skills=["SQL", "Power BI", "Statistics"],
        hours_per_week=10
    )

    print(json.dumps(result, indent=2))
