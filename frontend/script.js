
// ==========================================
// SKILLBRIDGE - FRONTEND APPLICATION
// ==========================================

const API_URL = "/api";
const STORAGE_KEY = "skillbridge_analysis";
const PROGRESS_KEY = "skillbridge_progress";

const $ = (id) => document.getElementById(id);

function setText(id, value) {
    const element = $(id);
    if (element) {
        element.textContent = value ?? "";
    }
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}

function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value === undefined || value === null || value === "") {
        return [];
    }
    return [value];
}

function displayValue(value) {
    if (value === undefined || value === null) {
        return "";
    }

    if (typeof value === "object") {
        return Object.values(value)
            .map(displayValue)
            .filter(Boolean)
            .join(" — ");
    }

    return String(value);
}

function percentage(value) {
    return Math.min(100, Math.max(0, Number(value) || 0));
}

function safeUrl(value) {
    try {
        const url = new URL(value);

        if (["http:", "https:"].includes(url.protocol)) {
            return url.href;
        }
    } catch (error) {
        return null;
    }

    return null;
}


// ==========================================
// INITIALISE APPLICATION
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    if ($("analysisForm")) {
        initialiseForm();
    }

    if ($("dashboardContent")) {
        initialiseDashboard();
    }

});


// ==========================================
// LANDING PAGE
// ==========================================

function initialiseForm() {

    const hoursInput = $("hours");

    function updateHours() {
        setText("hoursValue", `${hoursInput.value} hours`);
    }

    hoursInput.addEventListener("input", updateHours);

    updateHours();

    $("analysisForm").addEventListener(
        "submit",
        submitAnalysis
    );

}


// ==========================================
// SEND DATA TO FLASK BACKEND
// ==========================================

async function submitAnalysis(event) {

    event.preventDefault();

    const career = $("career").value;

    const skills = [
        ...new Set(
            $("skills").value
                .split(/[,\n]+/)
                .map(skill => skill.trim())
                .filter(Boolean)
        )
    ];

    const hours = Number($("hours").value);

    const location = $("location").value.trim() || "India";

    const errorMessage = $("errorMessage");

    errorMessage.hidden = true;

    if (!career) {
        showError("Please select your target career.");
        return;
    }

    const payload = {
        career: career,
        skills: skills,
        hours_per_week: hours,
        location: location
    };

    const button = $("analyzeBtn");

    button.disabled = true;

    button.textContent = "Analysing your career...";

    $("loadingOverlay").hidden = false;

    const loadingMessages = [
        "Analysing your existing skills...",
        "Searching relevant job opportunities...",
        "Preparing employer skill demand insights...",
        "Generating your personalised learning roadmap...",
        "Preparing your career dashboard..."
    ];

    let messageIndex = 0;

    setText("loadingText", loadingMessages[0]);

    const loadingInterval = setInterval(() => {

        messageIndex = Math.min(
            messageIndex + 1,
            loadingMessages.length - 1
        );

        setText(
            "loadingText",
            loadingMessages[messageIndex]
        );

    }, 3500);

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        180000
    );

    try {

        const response = await fetch(`${API_URL}/analyze`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(payload),

            signal: controller.signal

        });

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.error ||
                result.message ||
                "Career analysis failed."
            );

        }

        // Save results for dashboard page.

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(result)
        );

        // Reset progress for a new analysis.

        sessionStorage.removeItem(PROGRESS_KEY);

        // Redirect to dashboard.

        window.location.href = "dashboard.html";

    } catch (error) {

        console.error("Analysis error:", error);

        if (error.name === "AbortError") {

            showError(
                "Analysis timed out. Please try again."
            );

        } else if (error instanceof TypeError) {

            showError(
                "Cannot connect to SkillBridge backend. " +
                "Make sure Flask is running on port 5000."
            );

        } else {

            showError(error.message);

        }

    } finally {

        clearInterval(loadingInterval);
        clearTimeout(timeout);

        $("loadingOverlay").hidden = true;

        button.disabled = false;

        button.textContent =
            "✦ Generate My Career Roadmap";

    }

}


function showError(message) {

    const element = $("errorMessage");

    element.textContent = message;

    element.hidden = false;

}


// ==========================================
// DASHBOARD INITIALISATION
// ==========================================

function initialiseDashboard() {

    let data;

    try {

        const stored = sessionStorage.getItem(STORAGE_KEY);

        data = stored ? JSON.parse(stored) : null;

    } catch (error) {

        console.error("Invalid stored analysis:", error);

    }

    if (!data || !data.success) {

        $("dashboardContent").hidden = true;

        $("emptyState").hidden = false;

        return;

    }

    renderDashboard(data);

    $("downloadReport").addEventListener("click", () => {

        window.print();

    });

}


// ==========================================
// RENDER DASHBOARD
// ==========================================

function renderDashboard(data) {

    const analysis = data.skill_analysis || {};

    const market = data.job_market || {};

    const roadmap = data.learning_roadmap || {};

    const career = data.career || analysis.career || "Career";

    const hours = Number(data.hours_per_week) || 0;

    setText("careerTitle", `${career} Dashboard`);

    setText(
        "dashboardSubtitle",
        `Your personalised career analysis • ${hours} hours/week`
    );

    renderSummary(analysis, market, roadmap, hours);

    renderSkillAnalysis(analysis);

    renderJobMarket(market);

    renderJobs(market);

    renderRoadmap(roadmap);
    initialiseCourses(analysis, market);
    renderProject(roadmap.final_project || {});

    setText(
        "careerAdvice",
        displayValue(roadmap.career_advice) ||
        "Keep practising and build real-world projects."
    );

}


// ==========================================
// SUMMARY STATISTICS
// ==========================================

function renderSummary(analysis, market, roadmap, hours) {

    const score = percentage(analysis.readiness_score);

    const missing = asArray(analysis.missing_skills);

    const platforms = market.platforms || {};

    const weeks = roadmap.estimated_weeks ??
        asArray(roadmap.roadmap).length;

    const analysedJobs =
        market.analyzed_jobs ??
        market.total_jobs ??
        0;

    setText("readinessScore", `${score}%`);

    $("readinessBar").style.width = `${score}%`;

    setText("totalJobs", analysedJobs);

    setText(
        "platformCount",
        `${Object.keys(platforms).length} job platforms`
    );

    setText("missingCount", missing.length);

    setText("estimatedWeeks", `${weeks} weeks`);

    const plannedHours = asArray(roadmap.roadmap)
        .reduce(
            (sum, week) => sum + (Number(week.hours) || 0),
            0
        );

    setText(
        "totalLearningHours",
        `${plannedHours || Number(weeks) * hours} estimated hours`
    );

}


// ==========================================
// SKILL GAP ANALYSIS
// ==========================================

function renderSkillAnalysis(analysis) {

    renderTags(
        $("matchedSkills"),
        analysis.matched_skills,
        "matched",
        "No matching career skills identified yet."
    );

    renderTags(
        $("missingSkills"),
        analysis.missing_skills,
        "missing",
        "All listed career skills are covered!"
    );

}


function renderTags(
    container,
    skills,
    type = "",
    emptyMessage = "No skills listed."
) {

    container.replaceChildren();

    const list = asArray(skills);

    if (!list.length) {

        container.appendChild(
            createElement("small", "", emptyMessage)
        );

        return;

    }

    list.forEach(skill => {

        const name = typeof skill === "object"
            ? skill.skill || skill.name || displayValue(skill)
            : skill;

        const tag = createElement(
            "span",
            `skill-tag ${type}`,
            name
        );

        container.appendChild(tag);

    });

}


// ==========================================
// JOB MARKET INTELLIGENCE
// ==========================================

function renderJobMarket(market) {

    const status = $("liveStatus");

    if (market.live_data === true) {

        status.textContent = "● Live Job Data";

        status.className = "status-badge live";

    } else {

        status.textContent = "Live Data Unavailable";

        status.className = "status-badge fallback";

    }

    renderDemandChart(market.skill_demand || []);

    renderPlatforms(market.platforms || {});

    renderTags(
        $("marketMissingSkills"),
        market.missing_market_skills,
        "missing",
        "No additional market skill gaps identified."
    );

    const note = [
        `Source: ${market.source || "Job market analysis"}.`,
        `Location: ${market.location || "Not specified"}.`,
        market.message || "",
        "Percentages reflect skill mentions in the retrieved job sample, not the entire job market or mandatory hiring requirements."
    ];

    setText("marketNote", note.filter(Boolean).join(" "));

}


// ==========================================
// EMPLOYER SKILL DEMAND CHART
// ==========================================

function renderDemandChart(demand) {

    const container = $("skillDemandChart");

    container.replaceChildren();

    const skills = asArray(demand)
        .sort(
            (a, b) =>
                Number(b.demand_percentage) -
                Number(a.demand_percentage)
        );

    if (!skills.length) {

        container.appendChild(
            createElement(
                "p",
                "",
                "No job skill demand data is available."
            )
        );

        return;

    }

    skills.forEach(item => {

        const percent = percentage(item.demand_percentage);

        const hasSkill = item.student_has_skill === true;

        const row = createElement("div", "demand-row");

        const label = createElement("div", "demand-label");

        label.appendChild(
            createElement("span", "", item.skill)
        );

        label.appendChild(
            createElement(
                "span",
                "",
                `${percent}% (${item.job_count ?? 0} jobs)`
            )
        );

        const track = createElement("div", "demand-track");

        const fill = createElement(
            "div",
            `demand-fill ${hasSkill ? "matched" : ""}`
        );

        fill.style.width = `${percent}%`;

        track.appendChild(fill);

        row.append(label, track);

        container.appendChild(row);

    });

}


// ==========================================
// JOB PLATFORM DISTRIBUTION
// ==========================================

function renderPlatforms(platforms) {

    const container = $("platformDistribution");

    container.replaceChildren();

    const entries = Object.entries(platforms)
        .sort((a, b) => Number(b[1]) - Number(a[1]));

    if (!entries.length) {

        container.appendChild(
            createElement("p", "", "No platform data available.")
        );

        return;

    }

    entries.forEach(([platform, count]) => {

        const row = createElement("div", "platform-row");

        row.appendChild(
            createElement("span", "", platform)
        );

        row.appendChild(
            createElement("strong", "", `${count} jobs`)
        );

        container.appendChild(row);

    });

}


// ==========================================
// JOB OPPORTUNITIES
// ==========================================

function renderJobs(market) {

    const container = $("jobListings");

    container.replaceChildren();

    const jobs = asArray(market.jobs);

    if (!jobs.length) {

        container.appendChild(
            createElement(
                "p",
                "",
                "No job listings available. Explore the platforms below."
            )
        );

    }

    jobs.forEach(job => {

        const card = createElement("article", "job-card");

        card.appendChild(
            createElement(
                "span",
                "job-platform",
                job.platform || "Job listing"
            )
        );

        card.appendChild(
            createElement(
                "h3",
                "",
                job.title || "Job Opportunity"
            )
        );

        card.appendChild(
            createElement(
                "p",
                "",
                `Company: ${job.company || "Not specified"}`
            )
        );

        card.appendChild(
            createElement(
                "p",
                "",
                `Location: ${job.location || "Not specified"}`
            )
        );

        const tags = createElement("div", "skill-tags");

        renderTags(
            tags,
            job.required_skills,
            "",
            "No skills extracted from this listing."
        );

        card.appendChild(tags);

        const url = safeUrl(job.apply_link);

        if (url && market.live_data === true) {

            const link = createElement(
                "a",
                "apply-button",
                "View Opportunity ↗"
            );

            link.href = url;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            card.appendChild(link);

        } else {

            card.appendChild(
                createElement(
                    "small",
                    "",
                    market.live_data === true
                        ? "Application link unavailable"
                        : "Sample or non-live listing"
                )
            );

        }

        container.appendChild(card);

    });

    const searchLinks = market.search_links || {};

    Object.entries(searchLinks).forEach(([name, value]) => {

        const url = safeUrl(value);

        if (!url) return;

        const platform = name.toLowerCase();

        if (platform.includes("linkedin")) {

            $("linkedinLink").href = url;

        }

        if (platform.includes("internshala")) {

            $("internshalaLink").href = url;

        }

    });

}


// ==========================================
// AI LEARNING ROADMAP
// ==========================================

function renderRoadmap(roadmap) {

    setText(
        "roadmapSummary",
        displayValue(roadmap.summary) ||
        "Follow your personalised weekly learning plan."
    );

    const source = roadmap.source || "Roadmap source unavailable";

    setText("roadmapSource", source);

    $("roadmapSource").className =
        String(source).toLowerCase().includes("fallback")
            ? "status-badge fallback"
            : "status-badge";

    const timeline = $("roadmapTimeline");

    timeline.replaceChildren();

    const weeks = asArray(roadmap.roadmap);

    if (!weeks.length) {

        timeline.appendChild(
            createElement("p", "", "No roadmap available.")
        );

        return;

    }

    let completed = [];

    try {

        const stored = JSON.parse(
            sessionStorage.getItem(PROGRESS_KEY) || "[]"
        );

        if (Array.isArray(stored)) {
            completed = stored;
        }

    } catch (error) {

        completed = [];

    }

    weeks.forEach((week, index) => {

        const weekNumber = week.week ?? index + 1;

        const key = String(index);

        const card = createElement("article", "roadmap-card");

        const header = createElement("div", "week-header");

        const weekLabel = String(weekNumber)
            .toLowerCase().startsWith("week")
                ? String(weekNumber)
                : `Week ${weekNumber}`;

        header.appendChild(
            createElement("span", "week-badge", weekLabel)
        );

        header.appendChild(
            createElement(
                "span",
                "week-hours",
                `${week.hours ?? "—"} hours`
            )
        );

        card.appendChild(header);

        card.appendChild(
            createElement(
                "h3",
                "",
                week.skill || "Learning Module"
            )
        );

        // Topics to learn

        card.appendChild(
            createElement("h4", "", "Topics to Learn")
        );

        const topics = createElement("ul");

        asArray(week.topics).forEach(topic => {

            topics.appendChild(
                createElement("li", "", displayValue(topic))
            );

        });

        card.appendChild(topics);

        // Learning resource

        card.appendChild(
            createElement("h4", "", "Recommended Resource")
        );

        const resourceBox = createElement(
            "div",
            "resource-box"
        );

        const resource = week.resource;

        const resourceUrl = safeUrl(
            typeof resource === "object" && resource
                ? resource.url || resource.link
                : resource
        );

        if (resourceUrl) {

            const link = createElement(
                "a",
                "",
                typeof resource === "object"
                    ? resource.title || resource.name || resourceUrl
                    : resourceUrl
            );

            link.href = resourceUrl;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            resourceBox.appendChild(link);

        } else {

            resourceBox.appendChild(
                createElement(
                    "p",
                    "",
                    displayValue(resource) ||
                    "Explore relevant learning resources."
                )
            );

        }

        card.appendChild(resourceBox);

        // Practical exercise

        card.appendChild(
            createElement("h4", "", "Practical Exercise")
        );

        const practice = createElement("div", "practice-box");

        practice.appendChild(
            createElement(
                "p",
                "",
                displayValue(week.practice) ||
                "Practise the concepts learned this week."
            )
        );

        card.appendChild(practice);

        // Learning progress checkbox

        const label = createElement("label", "complete-week");

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.checked = completed.includes(key);

        card.classList.toggle("completed", checkbox.checked);

        label.appendChild(checkbox);

        label.appendChild(
            createElement("span", "", "Mark week as completed")
        );

        checkbox.addEventListener("change", () => {

            if (checkbox.checked) {

                completed = [...new Set([...completed, key])];

            } else {

                completed = completed.filter(item => item !== key);

            }

            card.classList.toggle(
                "completed",
                checkbox.checked
            );

            sessionStorage.setItem(
                PROGRESS_KEY,
                JSON.stringify(completed)
            );

            updateLearningProgress(completed, weeks.length);

        });

        card.appendChild(label);

        timeline.appendChild(card);

    });

    updateLearningProgress(completed, weeks.length);

}


// ==========================================
// LEARNING PROGRESS TRACKER
// ==========================================

function updateLearningProgress(completed, total) {

    const percent = total
        ? percentage(Math.round(completed.length / total * 100))
        : 0;

    setText(
        "learningProgressText",
        `${percent}% Completed`
    );

    $("learningProgressBar").style.width = `${percent}%`;

}


// ==========================================
// RECOMMENDED PORTFOLIO PROJECT
// ==========================================

function renderProject(project) {

    setText(
        "projectTitle",
        project.title || "Career Portfolio Project"
    );

    setText(
        "projectDescription",
        displayValue(project.description) ||
        "Build a practical project using your newly acquired skills."
    );

    renderTags(
        $("projectSkills"),
        project.skills_used
    );

}

// ==========================================
// PERSONALISED COURSE RECOMMENDATIONS
// ==========================================

function initialiseCourses(analysis, market) {

    if (!$("courseListings")) return;

    const marketSkills = asArray(
        market.missing_market_skills
    ).filter(skill => typeof skill === "string");

    const missingSkills = [
        ...new Map(
            [
                ...asArray(analysis.missing_skills),
                ...marketSkills
            ]
            .filter(skill =>
                typeof skill === "string" && skill.trim()
            )
            .map(skill => [
                skill.trim().toLowerCase(),
                skill.trim()
            ])
        ).values()
    ];

    const load = () => loadCourseRecommendations(
        missingSkills,
        marketSkills
    );

    $("courseDifficulty").addEventListener(
        "change",
        load
    );

    $("courseFreeOnly").addEventListener(
        "change",
        load
    );

    $("courseRefresh").addEventListener(
        "click",
        load
    );

    load();
}


let activeCourseRequest = null;


async function loadCourseRecommendations(
    missingSkills,
    marketSkills
) {

    if (activeCourseRequest) {
        activeCourseRequest.abort();
    }

    const controller = new AbortController();

    activeCourseRequest = controller;

    const container = $("courseListings");

    const refreshButton = $("courseRefresh");

    const timeout = setTimeout(
        () => controller.abort(),
        15000
    );

    container.replaceChildren();

    refreshButton.disabled = true;

    setText("courseTotal", "--");
    setText("courseFree", "--");
    setText("courseCoverage", "--");
    setText("courseUncovered", "");

    setText(
        "courseStatus",
        "Finding learning resources for your skill gaps..."
    );

    try {

        const response = await fetch(
            `${API_URL}/courses`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    missing_skills: missingSkills,
                    market_skills: marketSkills,
                    free_only: $("courseFreeOnly").checked,
                    difficulty: $("courseDifficulty").value
                }),

                signal: controller.signal
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.error ||
                "Unable to load courses."
            );
        }

        if (activeCourseRequest !== controller) {
            return;
        }

        renderCourseRecommendations(
            result,
            missingSkills.length
        );

    } catch (error) {

        if (activeCourseRequest !== controller) {
            return;
        }

        console.error("Course API error:", error);

        setText(
            "courseStatus",
            "Course recommendations are temporarily unavailable. " +
            "Please try Refresh Courses. Your career report is unaffected."
        );

    } finally {

        clearTimeout(timeout);

        if (activeCourseRequest === controller) {

            refreshButton.disabled = false;

            activeCourseRequest = null;
        }
    }
}


function renderCourseRecommendations(
    result,
    totalMissingSkills
) {

    const container = $("courseListings");

    container.replaceChildren();

    const courses = asArray(result.recommendations);

    const covered = asArray(result.covered_skills);

    const uncovered = asArray(result.uncovered_skills);

    const coverage = totalMissingSkills
        ? percentage(
            Math.round(
                covered.length / totalMissingSkills * 100
            )
        )
        : 100;

    setText("courseTotal", result.total_courses || 0);

    setText("courseFree", result.free_courses || 0);

    setText("courseCoverage", `${coverage}%`);

    setText(
        "courseDisclaimer",
        result.disclaimer ||
        "Check official providers before enrolling."
    );

    setText(
        "courseUncovered",
        uncovered.length
            ? "Skills without a matching resource under the current filters: " +
              uncovered.join(", ")
            : "All identified skill gaps have matching resources, or no gaps remain."
    );

    if (!courses.length) {

        setText(
            "courseStatus",
            totalMissingSkills === 0
                ? "Great work! No missing skills were identified."
                : "No matching courses found. Try changing your filters."
        );

        return;
    }

    setText(
        "courseStatus",
        `${courses.length} learning resources matched to your skill gaps.`
    );

    courses.forEach(course => {

        const card = createElement(
            "article",
            "course-card"
        );

        const header = createElement(
            "div",
            "course-card-header"
        );

        header.appendChild(
            createElement(
                "span",
                "job-platform",
                course.provider || "Learning Provider"
            )
        );

        header.appendChild(
            createElement(
                "span",
                course.free_learning
                    ? "course-cost free"
                    : "course-cost",
                course.free_learning
                    ? "Free Learning"
                    : "Check Pricing"
            )
        );

        card.appendChild(header);

        card.appendChild(
            createElement(
                "h3",
                "",
                course.title || "Learning Resource"
            )
        );

        const tags = createElement(
            "div",
            "skill-tags"
        );

        renderTags(
            tags,
            course.matched_skills,
            "",
            "Relevant learning resource"
        );

        card.appendChild(tags);

        const details = createElement(
            "div",
            "course-details"
        );

        const fields = [
            ["Difficulty", course.difficulty],
            ["Duration", course.duration],
            ["Cost", course.cost],
            ["Certificate", course.certificate]
        ];

        fields.forEach(([label, value]) => {

            const row = createElement(
                "div",
                "course-detail"
            );

            row.appendChild(
                createElement("strong", "", label)
            );

            row.appendChild(
                createElement(
                    "span",
                    "",
                    value || "Check provider"
                )
            );

            details.appendChild(row);
        });

        card.appendChild(details);

        const priority = asArray(
            course.market_priority_skills
        );

        if (priority.length) {

            card.appendChild(
                createElement(
                    "p",
                    "course-priority",
                    "Market priority: " + priority.join(", ")
                )
            );
        }

        card.appendChild(
            createElement(
                "p",
                "course-reason",
                course.recommendation_reason || ""
            )
        );

        card.appendChild(
            createElement(
                "small",
                "course-verification",
                course.verified === true
                    ? "Provider information previously checked"
                    : "Verification pending"
            )
        );

        const url = safeUrl(course.url);

        if (url) {

            const link = createElement(
                "a",
                "apply-button course-link",
                "Explore Learning Resource"
            );

            link.href = url;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            card.appendChild(link);
        }

        container.appendChild(card);
    });
}
