// Selectors 

function getVideos() {
    return document.querySelectorAll(
        "ytd-video-renderer, ytd-rich-item-renderer"
    );
}

function getContainer() {
    return document.querySelector("#contents");
}

// Helpers

function parseViews(text) {
    if (!text) return 0;

    text = text.toLowerCase();
    let num = parseFloat(text.replace(/[^0-9.]/g, ""));

    if (text.includes("b")) return num * 1e9;
    if (text.includes("m")) return num * 1e6;
    if (text.includes("k")) return num * 1e3;

    return num || 0;
}

function extractViews(video) {
    const meta = video.querySelector("#metadata-line");
    if (!meta) return 0;

    return parseViews(meta.innerText);
}

function parseDuration(video) {
    const badge = video.querySelector(
        "ytd-thumbnail-overlay-time-status-renderer span#text"
    );

    if (!badge) return 0;

    const parts = badge.innerText.trim().split(":").map(Number);

    if (parts.length === 3)
        return parts[0] * 3600 + parts[1] * 60 + parts[2];

    if (parts.length === 2)
        return parts[0] * 60 + parts[1];

    return 0;
}


function extractTime(video) {
    const meta = video.querySelector("#metadata-line");
    if (!meta) return Infinity;

    const text = meta.innerText.toLowerCase();

    if (text.includes("live")) return 0;

    const match = text.match(
        /(\d+)\s+(second|minute|hour|day|week|month|year)/
    );

    if (!match) return Infinity;

    const val = parseInt(match[1]);
    const unit = match[2];

    const map = {
        second: 1,
        minute: 60,
        hour: 3600,
        day: 86400,
        week: 604800,
        month: 2592000,
        year: 31536000,
    };

    return val * (map[unit] || 0);
}

// Structured Data

function getStructuredVideos() {
    return Array.from(getVideos()).map((v) => ({
        element: v,
        views: extractViews(v),
        duration: parseDuration(v),
        time: extractTime(v),
    }));
}

// Sorting

let currentMode = null;

function applySort(mode) {
    currentMode = mode;
    chrome.storage.local.set({ mode });

    const videos = getStructuredVideos();
    const container = getContainer();

    if (!container || videos.length === 0) return;

    if (mode === "views") {
        videos.sort((a, b) => b.views - a.views);
    } else if (mode === "duration-desc") {
        videos.sort((a, b) => b.duration - a.duration);
    } else if (mode === "duration-asc") {
        videos.sort((a, b) => a.duration - b.duration);
    } else if (mode === "newest") {
        videos.sort((a, b) => a.time - b.time);
    }

    videos.forEach((v) => container.appendChild(v.element));
    updateActiveButton(mode);
}

// UI

function updateActiveButton(mode) {
    document.querySelectorAll("#yt-sort-panel button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.mode === mode);
    });
}

function createUI() {
    if (document.getElementById("yt-sort-panel")) return;

    const panel = document.createElement("div");
    panel.id = "yt-sort-panel";

    const title = document.createElement("strong");
    title.innerText = "Advanced Sort";
    panel.appendChild(title);

    const buttons = [
        { label: "Most Viewed", mode: "views" },
        { label: "Longest First", mode: "duration-desc" },
        { label: "Shortest First", mode: "duration-asc" },
        { label: "Newest First", mode: "newest" },
    ];

    buttons.forEach(({ label, mode }) => {
        const btn = document.createElement("button");
        btn.innerText = label;
        btn.dataset.mode = mode;
        btn.onclick = () => applySort(mode);
        panel.appendChild(btn);
    });

    document.body.appendChild(panel);

    chrome.storage.local.get("mode", ({ mode }) => {
        if (mode) {
            currentMode = mode;
            setTimeout(() => applySort(mode), 800);
        }
    });
}

// Observer (FIXED)

let timeout = null;

function observeDOM() {
    const observer = new MutationObserver(() => {
        createUI();

        if (currentMode) {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                applySort(currentMode);
            }, 1000);
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
    });
}

// Init

function init() {
    createUI();
    observeDOM();
}

init();