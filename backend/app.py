
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

import os
import json
from pathlib import Path
from course_recommender import recommend_courses

from skill_analyzer import analyze_skills
from job_analyzer import analyze_jobs
from roadmap_generator import generate_roadmap


BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
DATA_PATH = BASE_DIR / "data" / "career_skills.json"


app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIR),
    static_url_path=""
)

CORS(app)


# Serve frontend homepage
@app.route("/", methods=["GET"])
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


# Serve dashboard
@app.route("/dashboard.html", methods=["GET"])
def dashboard():
    return send_from_directory(FRONTEND_DIR, "dashboard.html")


# API health check
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "message": "SkillBridge API is running",
        "status": "success"
    })


# Get available careers
@app.route("/api/careers", methods=["GET"])
def get_careers():

    with open(DATA_PATH, encoding="utf-8") as file:
        careers = json.load(file)

    return jsonify({
        "careers": list(careers.keys())
    })


# Main analysis endpoint
@app.route("/api/analyze", methods=["POST"])
def analyze():

    try:
        data = request.get_json(silent=True) or {}

        career = data.get("career", "").strip()
        skills = data.get("skills", [])
        location = data.get("location", "India")

        hours = int(data.get("hours_per_week", 10))

        if isinstance(skills, str):
            skills = [
                skill.strip()
                for skill in skills.split(",")
                if skill.strip()
            ]

        if not career:
            return jsonify({
                "error": "Please select a career"
            }), 400

        if not isinstance(skills, list) or not all(
            isinstance(s, str) for s in skills
        ):
            return jsonify({
                "error": "Skills must be a list of strings"
            }), 400

        if not 1 <= hours <= 80:
            return jsonify({
                "error": "Study hours must be between 1 and 80"
            }), 400

        # Step 1: Career skill gap analysis
        skill_analysis = analyze_skills(
            skills,
            career
        )

        # Step 2: Live job market analysis
        job_analysis = analyze_jobs(
            career=career,
            student_skills=skills,
            location=location
        )

        # Step 3: Prioritize market-demanded skills
        market_missing = job_analysis.get(
            "missing_market_skills", []
        )

        career_missing = skill_analysis.get(
            "missing_skills", []
        )

        prioritized_skills = list(dict.fromkeys(
            market_missing + career_missing
        ))

        # Step 4: Generate personalized roadmap
        roadmap = generate_roadmap(
            career=career,
            existing_skills=skills,
            missing_skills=prioritized_skills,
            hours_per_week=hours
        )

        # Step 5: Return combined results
        return jsonify({
            "success": True,
            "career": career,
            "student_skills": skills,
            "hours_per_week": hours,
            "skill_analysis": skill_analysis,
            "job_market": job_analysis,
            "learning_roadmap": roadmap
        })

    except ValueError as e:

        return jsonify({
            "success": False,
            "error": str(e)
        }), 400

    except Exception as e:

        print("Analysis error:", type(e).__name__)

        return jsonify({
            "success": False,
            "error": "Analysis failed. Please try again."
        }), 500


@app.route("/api/courses", methods=["POST"])
def get_course_recommendations():
    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "error": "Invalid request data"
            }), 400

        missing_skills = data.get("missing_skills", [])
        market_skills = data.get("market_skills", [])
        free_only = data.get("free_only", False)
        difficulty = data.get("difficulty", "All")

        if not isinstance(missing_skills, list) or not all(
            isinstance(skill, str)
            for skill in missing_skills
        ):
            return jsonify({
                "success": False,
                "error": "missing_skills must be a list of strings"
            }), 400

        if not isinstance(market_skills, list) or not all(
            isinstance(skill, str)
            for skill in market_skills
        ):
            return jsonify({
                "success": False,
                "error": "market_skills must be a list of strings"
            }), 400

        if not isinstance(free_only, bool):
            return jsonify({
                "success": False,
                "error": "free_only must be a boolean"
            }), 400

        if difficulty not in [
            "All", "Beginner", "Intermediate", "Advanced"
        ]:
            return jsonify({
                "success": False,
                "error": "Invalid difficulty level"
            }), 400

        result = recommend_courses(
            missing_skills=missing_skills,
            market_skills=market_skills,
            free_only=free_only,
            difficulty=difficulty
        )

        return jsonify(result), 200

    except Exception:
        app.logger.exception(
            "Course recommendation failed"
        )

        return jsonify({
            "success": False,
            "error": "Course recommendations temporarily unavailable"
        }), 500

if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=False
    )
