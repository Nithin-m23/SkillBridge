
from course_recommender import recommend_courses


result = recommend_courses(
    missing_skills=[
        "SQL",
        "Power BI",
        "Statistics",
        "Pandas",
        "Data Visualization"
    ],
    market_skills=[
        "SQL",
        "Power BI",
        "Pandas"
    ],
    free_only=False
)


print("\nSKILLBRIDGE COURSE RECOMMENDATIONS")
print("=" * 50)

print("Total courses:", result["total_courses"])
print("Free courses:", result["free_courses"])
print("Covered skills:", result["covered_skills"])
print("Uncovered skills:", result["uncovered_skills"])


for index, course in enumerate(
    result["recommendations"], start=1
):

    print(f"\n{index}. {course['title']}")
    print("Provider:", course["provider"])
    print("Skills:", ", ".join(course["matched_skills"]))
    print("Difficulty:", course["difficulty"])
    print("Duration:", course["duration"])
    print("Cost:", course["cost"])
    print("Certificate:", course["certificate"])
    print("URL:", course["url"])
    print("Match score:", course["match_score"])


# Test free course filter
free_result = recommend_courses(
    missing_skills=["SQL", "Power BI", "Python"],
    free_only=True
)

assert free_result["total_courses"] > 0

assert all(
    course["free_learning"]
    for course in free_result["recommendations"]
)


# Test empty skills
empty_result = recommend_courses([])

assert empty_result["total_courses"] == 0


# Test case-insensitive matching
case_result = recommend_courses(["sql"])

assert case_result["total_courses"] > 0


# Test unknown skills
unknown_result = recommend_courses(["Unknown Skill"])

assert unknown_result["total_courses"] == 0
assert "Unknown Skill" in unknown_result["uncovered_skills"]


# Test duplicate skills
duplicate_result = recommend_courses(["SQL", "SQL"])

assert duplicate_result["total_courses"] == 1


# Test difficulty filter
beginner_result = recommend_courses(
    ["SQL"],
    difficulty="Beginner"
)

assert beginner_result["total_courses"] > 0


print("\n" + "=" * 50)
print("ALL COURSE RECOMMENDATION TESTS PASSED")
