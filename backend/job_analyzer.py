
import os
import re
import json
import requests

from collections import Counter
from pathlib import Path
from dotenv import load_dotenv
from urllib.parse import quote_plus

load_dotenv(Path(__file__).parent / ".env")

API_KEY = os.getenv("RAPIDAPI_KEY")

URL = "https://jsearch.p.rapidapi.com/search-v2"

DATA_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "career_skills.json"
)

EXTRA_SKILLS = [
    "Python", "SQL", "Excel", "Power BI",
    "Tableau", "Statistics", "Pandas",
    "NumPy", "Machine Learning",
    "Deep Learning", "TensorFlow", "PyTorch",
    "HTML", "CSS", "JavaScript", "React",
    "Node.js", "Java", "C++", "C#",
    "Git", "GitHub", "Docker", "Kubernetes",
    "AWS", "Azure", "Linux", "MongoDB",
    "MySQL", "PostgreSQL", "Flask", "Django",
    "REST API", "Data Visualization",
    "Data Analysis", "Data Cleaning",
    "Communication", "Problem Solving",
    "Teamwork", "Leadership", "Figma",
    "Networking", "Cybersecurity",
    "Artificial Intelligence", "Generative AI"
]


def get_skill_dictionary():

    skills = set(EXTRA_SKILLS)

    if DATA_PATH.exists():
        with open(DATA_PATH, encoding="utf-8") as file:
            career_data = json.load(file)

        for career_skills in career_data.values():
            skills.update(career_skills)

    return sorted(skills)


def extract_skills(description):

    found_skills = []

    for skill in get_skill_dictionary():

        pattern = (
            r"(?<!\w)"
            + re.escape(skill)
            + r"(?!\w)"
        )

        if re.search(pattern, description, re.IGNORECASE):
            found_skills.append(skill)

    return found_skills


def analyze_jobs(
    career,
    student_skills=None,
    location="India"
):

    student_skills = student_skills or []

    existing_skills = {
        skill.strip().lower()
        for skill in student_skills
    }

    search_query = f"{career} internships in {location}"

    search_links = {
        "LinkedIn": (
            "https://www.linkedin.com/jobs/search/"
            f"?keywords={quote_plus(career + ' intern')}"
            f"&location={quote_plus(location)}"
        ),
        "Internshala": (
            "https://internshala.com/internships/"
        )
    }

    try:

        if not API_KEY:
            raise ValueError("RapidAPI key not configured")

        response = requests.get(
            URL,
            headers={
                "x-rapidapi-key": API_KEY,
                "x-rapidapi-host": "jsearch.p.rapidapi.com"
            },
            params={
                "query": search_query,
                "num_pages": 1,
                "country": "in",
                "date_posted": "all"
            },
            timeout=30
        )

        response.raise_for_status()

        jobs = response.json().get(
            "data", {}
        ).get("jobs", [])

        skill_counts = Counter()
        platform_counts = Counter()
        job_results = []
        seen_jobs = set()
        analyzed_count = 0

        for job in jobs:

            job_id = (
                job.get("job_id")
                or job.get("job_apply_link")
            )

            if job_id and job_id in seen_jobs:
                continue

            if job_id:
                seen_jobs.add(job_id)

            title = job.get("job_title") or ""
            description = job.get("job_description") or ""

            publisher = (
                job.get("job_publisher") or "Unknown"
            )

            required_skills = extract_skills(
                title + " " + description
            )

            if title or description:
                analyzed_count += 1
                skill_counts.update(required_skills)

            platform_counts[publisher] += 1

            job_results.append({
                "title": title,
                "company": job.get("employer_name"),
                "location": job.get("job_city") or location,
                "platform": publisher,
                "apply_link": job.get("job_apply_link"),
                "required_skills": required_skills
            })

        skill_demand = []

        for skill, count in skill_counts.most_common():

            percentage = round(
                count / analyzed_count * 100, 1
            )

            skill_demand.append({
                "skill": skill,
                "job_count": count,
                "demand_percentage": percentage,
                "student_has_skill": (
                    skill.lower() in existing_skills
                )
            })

        missing_market_skills = [
            item["skill"]
            for item in skill_demand
            if not item["student_has_skill"]
        ]

        return {
            "career": career,
            "location": location,
            "source": "JSearch API",
            "live_data": True,
            "total_jobs": len(job_results),
            "analyzed_jobs": analyzed_count,
            "platforms": dict(platform_counts),
            "skill_demand": skill_demand,
            "missing_market_skills": missing_market_skills,
            "jobs": job_results,
            "search_links": search_links
        }

    except (requests.RequestException, ValueError, TypeError) as e:

        print("Job market error:", type(e).__name__)

        return {
            "career": career,
            "location": location,
            "source": "Unavailable",
            "live_data": False,
            "total_jobs": 0,
            "analyzed_jobs": 0,
            "platforms": {},
            "skill_demand": [],
            "missing_market_skills": [],
            "jobs": [],
            "search_links": search_links,
            "message": "Job market data temporarily unavailable."
        }


if __name__ == "__main__":

    result = analyze_jobs(
        career="Data Analyst",
        student_skills=["Python", "Excel"]
    )

    print(json.dumps(result, indent=2))
