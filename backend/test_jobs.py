
import os
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

api_key = os.getenv("RAPIDAPI_KEY")

if not api_key:
    raise ValueError("RapidAPI key not found")

url = "https://jsearch.p.rapidapi.com/search-v2"

headers = {
    "x-rapidapi-key": api_key,
    "x-rapidapi-host": "jsearch.p.rapidapi.com"
}

params = {
    "query": "Data Analyst internships in India",
    "num_pages": 1,
    "country": "in",
    "date_posted": "all"
}

response = requests.get(
    url,
    headers=headers,
    params=params,
    timeout=30
)

print("Status code:", response.status_code)

if response.status_code == 200:

    jobs = response.json().get("data", {}).get("jobs", [])

    print("Total jobs found:", len(jobs))

    for job in jobs[:5]:
        print("----------------------------")
        print("Title:", job.get("job_title"))
        print("Company:", job.get("employer_name"))
        print("Source:", job.get("job_publisher"))
        print("Apply:", job.get("job_apply_link"))

else:
    print(response.text)
