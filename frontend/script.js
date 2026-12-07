
const container = document.getElementById("window-container");
const startMenu = document.getElementById("start-menu");
const taskbar = document.getElementById("taskbar-apps");

let highestZ = 10;
let activeApp = null;

// Virtual file system
let virtualFiles = JSON.parse(
    localStorage.getItem("system1_files") || "null"
) || [
    { id: 1, name: "Documents", type: "folder", content: "" },
    { id: 2, name: "Pictures", type: "folder", content: "" },
    { id: 3, name: "Welcome.txt", type: "file",
      content: "Welcome to SYSTEM-1 MINI OS!" },
    { id: 4, name: "Downloads", type: "folder", content: "" }
];

let currentFolder = null;
let folderStack = [];
let currentLocationLabel = null;
let activeNoteFileId = null;

const WALLPAPERS = {
    1: "radial-gradient(ellipse at 70% 40%, #163b58, transparent 45%), linear-gradient(135deg,#080d18,#101c30)",
    2: "linear-gradient(135deg,#24143c,#633b83)",
    3: "linear-gradient(135deg,#102c25,#26765c)"
};

function applyWallpaper(wallId) {
    document.getElementById("desktop").style.background =
        WALLPAPERS[wallId] || WALLPAPERS[1];
}

function saveFiles() {
    localStorage.setItem(
        "system1_files",
        JSON.stringify(virtualFiles)
    );
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        headers: { "Content-Type": "application/json" },
        ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || "Request failed");
        error.status = response.status;
        throw error;
    }
    return data;
}

// Application definitions
const applications = {
    computer: {
        title: "My Computer",
        icon: "🖥️",
        html: `
            <h2>My Computer</h2>
            <p>Welcome to SYSTEM-1 MINI OS.</p>
            <br>
            <div class="file-list">
                <div class="file-item" data-computer-location="local">
                    <span class="file-icon">💽</span>
                    Local Disk (C:)
                </div>
                <div class="file-item" data-computer-location="Documents">
                    <span class="file-icon">📁</span>
                    Documents
                </div>
                <div class="file-item" data-computer-location="Downloads">
                    <span class="file-icon">📁</span>
                    Downloads
                </div>
                <div class="file-item" data-computer-location="system">
                    <span class="file-icon">⚙️</span>
                    System Files
                </div>
            </div>
        `
    },

    files: {
        title: "File Manager",
        icon: "📁",
        html: `
            <h2>File Manager</h2>
            <p id="folder-location">Home</p>
            <br>

            <div class="file-toolbar">
                <button class="os-button" id="new-folder">+ Folder</button>
                <button class="os-button" id="new-file">+ File</button>
                <button class="os-button" id="go-back">Back</button>
                <button class="os-button" id="go-home">Home</button>
                <button class="os-button" id="delete-file">Delete</button>
            </div>

            <div id="file-list" class="file-list"></div>
        `
    },

    notepad: {
        title: "Notepad",
        icon: "📝",
        html: `
            <h2>Notepad</h2>

            <div class="file-toolbar">
                <input class="app-input"
                    id="note-name"
                    value="MyNote.txt"
                    placeholder="File name">

                <button class="os-button" id="save-note">
                    Save
                </button>
                <button class="os-button" id="clear-note">
                    Clear
                </button>
            </div>

            <textarea
                class="notepad-input"
                id="note-content"
                placeholder="Start writing here..."
            ></textarea>

            <p id="note-status">Ready</p>
        `
    },

    terminal: {
        title: "Terminal",
        icon: "⌨️",
        html: `
            <h2>System Terminal</h2>

            <div id="terminal-output"
                style="height:220px;overflow:auto;
                background:#07111e;padding:12px;
                font:13px Consolas,monospace;
                color:#00e6a0;border-radius:5px;">
                SYSTEM-1 MINI OS Terminal<br>
                Type help to see commands.<br>
            </div>

            <br>
            <input id="terminal-input"
                class="app-input"
                style="width:100%"
                placeholder="Enter command and press Enter">
        `
    },

    calculator: {
        title: "Calculator",
        icon: "🧮",
        html: `
            <h2>Calculator</h2>

            <input id="calc-input"
                class="app-input"
                style="width:100%"
                placeholder="Example: 25 * 4 + 10">

            <br><br>

            <button class="os-button" id="calc-button">
                Calculate
            </button>

            <h3 id="calc-result" style="margin-top:20px;">
                Result:
            </h3>
        `
    },

    settings: {
        title: "Settings",
        icon: "⚙️",
        html: `
            <h2>System Settings</h2>
            <p>Operating System: SYSTEM-1 MINI OS</p>
            <p>Version: 2.0</p>
            <p>Interface: Dark Mode</p>
            <br>

            <h3>Choose Wallpaper</h3>

            <div class="wallpaper-options">
                <button class="wallpaper-choice"
                    data-wall="1"
                    style="background:linear-gradient(135deg,#080d18,#164765)">
                </button>

                <button class="wallpaper-choice"
                    data-wall="2"
                    style="background:linear-gradient(135deg,#24143c,#633b83)">
                </button>

                <button class="wallpaper-choice"
                    data-wall="3"
                    style="background:linear-gradient(135deg,#102c25,#26765c)">
                </button>
            </div>

            <p style="margin-top:15px">
                Backend: Python Flask
            </p>
        `
    },

    cpu: {
        title: "CPU Scheduling",
        icon: "📊",
        windowClass: "app-window-wide",
        noPadding: true,
        html: `
            <iframe
                src="/static/apps/cpu-scheduling.html"
                class="app-iframe"
                title="CPU Scheduling Simulator"
            ></iframe>
        `
    }
};

// Save notes to backend SQLite and local storage
async function saveNote() {
    const name = document.getElementById("note-name").value.trim();
    const content = document.getElementById("note-content").value;

    if (!name) {
        alert("Please enter a file name.");
        return;
    }

    const notes = JSON.parse(
        localStorage.getItem("system1_notes") || "{}"
    );

    notes[name] = content;

    localStorage.setItem(
        "system1_notes",
        JSON.stringify(notes)
    );

    const statusEl = document.getElementById("note-status");
    statusEl.textContent = "Saving...";

    try {
        await apiRequest("/api/notes", {
            method: "POST",
            body: JSON.stringify({ name, content })
        });

        const matchingFile = virtualFiles.find(file =>
            file.type === "file" &&
            ((activeNoteFileId && file.id === activeNoteFileId && file.name === name) ||
                (!activeNoteFileId && file.name === name))
        );

        if (matchingFile) {
            matchingFile.content = content;
            saveFiles();
            await apiRequest(`/api/files/${matchingFile.id}`, {
                method: "PUT",
                body: JSON.stringify({ content })
            });
        }

        statusEl.textContent = "Saved to database!";
    } catch {
        statusEl.textContent = "Saved locally (offline)!";
    }
}

// Open an application
function openApp(appName) {

    if (!applications[appName]) return;

    let existing = document.getElementById("window-" + appName);

    if (existing) {
        existing.classList.remove("minimized");
        existing.style.display = "flex";
        focusWindow(existing);
        startMenu.classList.add("hidden");
        updateTaskbar();
        return;
    }

    const app = applications[appName];

    const win = document.createElement("div");

    win.className = app.windowClass
        ? `os-window ${app.windowClass}`
        : "os-window";
    win.id = "window-" + appName;

    win.innerHTML = `
        <div class="window-header">
            <span class="window-title">
                ${app.icon} ${app.title}
            </span>

            <div class="window-controls">
                <button class="minimize-window" title="Minimize">−</button>
                <button class="maximize-window" title="Maximize">□</button>
                <button class="close-window" title="Close">✕</button>
            </div>
        </div>

        <div class="window-content${app.noPadding ? " no-padding" : ""}">
            ${app.html}
        </div>
    `;

    container.appendChild(win);

    // Initial position clamped to the desktop viewport
    const offset = Object.keys(applications).indexOf(appName) * 20;
    const maxTop = Math.max(48, window.innerHeight - win.offsetHeight - 65);
    const maxLeft = Math.max(0, window.innerWidth - win.offsetWidth - 16);
    win.style.top = Math.min(90 + offset, maxTop) + "px";
    win.style.left = Math.min(180 + offset, maxLeft) + "px";

    focusWindow(win);
    makeDraggable(win);

    // Window controls
    win.querySelector(".close-window").onclick = () => {
        win.remove();
        updateTaskbar();
    };

    win.querySelector(".minimize-window").onclick = () => {
        win.classList.add("minimized");
        win.style.display = "none";
        updateTaskbar();
    };

    win.querySelector(".maximize-window").onclick = () => {
        win.classList.toggle("maximized");
        focusWindow(win);
    };

    win.addEventListener("pointerdown", () => focusWindow(win));

    startMenu.classList.add("hidden");

    setupApplication(appName);
    updateTaskbar();
}

// Bring a window to the front
function focusWindow(win) {
    highestZ++;
    win.style.zIndex = highestZ;
    activeApp = win.id;
    updateTaskbar();
}

// Drag windows using the title bar
function makeDraggable(win) {

    const header = win.querySelector(".window-header");

    let startX = 0;
    let startY = 0;
    let originalX = 0;
    let originalY = 0;

    header.addEventListener("pointerdown", event => {

        if (event.target.closest("button")) return;
        if (win.classList.contains("maximized")) return;

        event.preventDefault();

        focusWindow(win);

        startX = event.clientX;
        startY = event.clientY;

        originalX = win.offsetLeft;
        originalY = win.offsetTop;

        header.setPointerCapture(event.pointerId);
    });

    header.addEventListener("pointermove", event => {

        if (!header.hasPointerCapture(event.pointerId)) return;

        const x = originalX + event.clientX - startX;
        const y = originalY + event.clientY - startY;

        const maxX = window.innerWidth - win.offsetWidth;
        const maxY = window.innerHeight - 100;

        win.style.left = Math.max(0, Math.min(x, maxX)) + "px";
        win.style.top = Math.max(48, Math.min(y, maxY)) + "px";
    });
}

// Taskbar
function updateTaskbar() {

    taskbar.innerHTML = "";

    document.querySelectorAll(".os-window").forEach(win => {

        const name = win.id.replace("window-", "");

        const button = document.createElement("button");

        button.className = "task-item";

        if (win.style.display !== "none") {
            button.classList.toggle("active", win.id === activeApp);
        }

        button.textContent = applications[name].title;

        button.onclick = () => {

            if (win.style.display === "none") {
                win.style.display = "flex";
                win.classList.remove("minimized");
                focusWindow(win);
            } else if (win.id === activeApp) {
                win.style.display = "none";
                updateTaskbar();
            } else {
                focusWindow(win);
            }
        };

        taskbar.appendChild(button);
    });
}

// File Manager
function renderFiles() {

    const list = document.getElementById("file-list");

    if (!list) return;

    list.innerHTML = "";

    document.getElementById("folder-location").textContent =
        currentFolder === null
            ? (currentLocationLabel || "Home")
            : virtualFiles.find(file =>
                String(file.id) === String(currentFolder)
            )?.name || "Folder";

    const items = virtualFiles.filter(file =>
        String(file.parent ?? "") === (
            currentFolder === null ? "" : String(currentFolder)
        )
    );

    items.forEach(file => {

        const item = document.createElement("div");

        item.className = "file-item";
        item.dataset.id = file.id;

        const icon = file.type === "folder" ? "📁" : "📄";

        const iconSpan = document.createElement("span");
        iconSpan.className = "file-icon";
        iconSpan.textContent = icon;

        const name = document.createElement("span");
        name.textContent = file.name;

        item.append(iconSpan, name);

        item.onclick = () => {

            document.querySelectorAll(".file-item").forEach(el =>
                el.classList.remove("selected")
            );

            item.classList.add("selected");
            item.dataset.selected = "true";

            if (file.type === "folder") {
                folderStack.push({
                    id: currentFolder,
                    name: currentFolder === null
                        ? "Home"
                        : virtualFiles.find(entry =>
                            String(entry.id) === String(currentFolder)
                        )?.name || "Folder"
                });
                currentFolder = file.id;
                renderFiles();
            }
        };

        item.ondblclick = () => {

            if (file.type === "folder") {
                return;
            } else {
                openApp("notepad");
                activeNoteFileId = file.id;

                setTimeout(() => {
                    document.getElementById("note-name").value = file.name;
                    document.getElementById("note-content").value =
                        file.content || "";
                }, 50);
            }
        };

        list.appendChild(item);
    });

    if (items.length === 0) {
        list.textContent = "This folder is empty.";
    }
}

async function createVirtualItem(type) {

    const name = prompt(
        "Enter " + (type === "folder" ? "folder" : "file") + " name:"
    );

    if (!name || !name.trim()) return;

    const trimmedName = name.trim();

    if (virtualFiles.some(file =>
        String(file.parent ?? "") === (
            currentFolder === null ? "" : String(currentFolder)
        ) && file.name === trimmedName
    )) {
        alert("An item with this name already exists.");
        return;
    }

    try {
        const data = await apiRequest("/api/files", {
            method: "POST",
            body: JSON.stringify({
                name: trimmedName,
                type: type,
                content: "",
                parent: currentFolder
            })
        });
        virtualFiles.push(data.file);
    } catch (error) {
        if (error.status >= 400 && error.status < 500) {
            alert(error.message);
            return;
        }
        virtualFiles.push({
            id: Date.now(),
            name: trimmedName,
            type: type,
            content: "",
            parent: currentFolder
        });
    }

    saveFiles();
    renderFiles();
}

async function deleteVirtualItem() {

    const selected = document.querySelector(
        "#file-list .file-item.selected"
    );

    if (!selected) {
        alert("Select a file or folder first.");
        return;
    }

    const id = Number(selected.dataset.id);
    const file = virtualFiles.find(item => item.id === id);

    if (!file) return;

    if (!confirm("Delete " + file.name + "?")) return;

    if (file.type === "folder") {

        const hasChildren = virtualFiles.some(item =>
            String(item.parent ?? "") === String(file.id) ||
            item.parent === file.name
        );

        if (hasChildren) {
            alert("Delete the contents of this folder first.");
            return;
        }
    }

    try {
        await apiRequest(`/api/files/${id}`, { method: "DELETE" });
    } catch (error) {
        if (error.status >= 400 && error.status < 500) {
            alert(error.message);
            return;
        }
    }

    virtualFiles = virtualFiles.filter(item => item.id !== id);

    saveFiles();
    renderFiles();
}

// Application-specific functions
function setupApplication(name) {

    if (name === "computer") {
        document.querySelectorAll("[data-computer-location]").forEach(card => {
            card.onclick = () => {
                const location = card.dataset.computerLocation;

                openApp("files");
                currentFolder = null;
                folderStack = [];

                if (location === "Documents" || location === "Downloads") {
                    const folder = virtualFiles.find(file =>
                        file.type === "folder" && file.name === location
                    );
                    if (folder) {
                        currentFolder = folder.id;
                        currentLocationLabel = null;
                    } else {
                        currentLocationLabel = location;
                    }
                } else if (location === "system") {
                    currentLocationLabel = "System Files";
                } else {
                    currentLocationLabel = "Local Disk (C:)";
                }

                renderFiles();
            };
        });
    }

    if (name === "files") {

        currentFolder = null;
        folderStack = [];
        currentLocationLabel = null;
        renderFiles();

        document.getElementById("new-folder").onclick =
            () => createVirtualItem("folder");

        document.getElementById("new-file").onclick =
            () => createVirtualItem("file");

        document.getElementById("go-home").onclick = () => {
            currentFolder = null;
            folderStack = [];
            currentLocationLabel = null;
            renderFiles();
        };

        document.getElementById("go-back").onclick = () => {
            const previous = folderStack.pop();
            currentFolder = previous ? previous.id : null;
            if (currentFolder === null) {
                currentLocationLabel = null;
            }
            renderFiles();
        };

        document.getElementById("delete-file").onclick =
            deleteVirtualItem;
    }

    if (name === "notepad") {
        activeNoteFileId = null;

        const notes = JSON.parse(
            localStorage.getItem("system1_notes") || "{}"
        );

        document.getElementById("note-content").value =
            notes["MyNote.txt"] || "";

        document.getElementById("save-note").onclick = saveNote;

        document.getElementById("clear-note").onclick = () => {
            document.getElementById("note-content").value = "";
        };

        apiRequest("/api/notes")
            .then(data => {
                localStorage.setItem(
                    "system1_notes",
                    JSON.stringify(data.notes || {})
                );
                const noteNameEl = document.getElementById("note-name");
                const noteContentEl = document.getElementById("note-content");
                if (noteNameEl && noteContentEl && !activeNoteFileId) {
                    const currentName = noteNameEl.value.trim();
                    if (data.notes && currentName in data.notes) {
                        noteContentEl.value = data.notes[currentName];
                    }
                }
            })
            .catch(() => {});
    }

    if (name === "terminal") {

        const input = document.getElementById("terminal-input");
        const output = document.getElementById("terminal-output");

        input.addEventListener("keydown", event => {

            if (event.key !== "Enter") return;

            const command = input.value.trim().toLowerCase();

            const commands = {
                help: "Commands: help, ls, pwd, date, clear, system",
                ls: virtualFiles.map(f => f.name).join("  "),
                pwd: "/system1/home/user",
                date: new Date().toLocaleString(),
                system: "SYSTEM-1 MINI OS v2.0 - Running",
                clear: ""
            };

            const result = commands[command] ?? "Command not found";

            if (command === "clear") {
                output.innerHTML = "";
            } else {
                const line = document.createElement("div");
                line.textContent = "> " + command + "\n" + result;
                output.appendChild(line);
            }

            input.value = "";
            output.scrollTop = output.scrollHeight;
        });
    }

    if (name === "calculator") {

        const input = document.getElementById("calc-input");
        const button = document.getElementById("calc-button");
        const result = document.getElementById("calc-result");

        button.onclick = () => {

            const expression = input.value.trim();

            if (!expression ||
                !/^[0-9+\-*/().%\s]+$/.test(expression)) {
                result.textContent = "Invalid calculation";
                return;
            }

            try {
                const answer = Function(
                    '"use strict"; return (' + expression + ')'
                )();

                if (!Number.isFinite(answer)) {
                    throw new Error("Invalid result");
                }

                result.textContent = "Result: " + answer;

            } catch {
                result.textContent = "Calculation error";
            }
        };
    }

    if (name === "settings") {

        document.querySelectorAll(".wallpaper-choice").forEach(button => {

            button.onclick = () => {
                const wallId = button.dataset.wall;
                applyWallpaper(wallId);

                localStorage.setItem("system1_wallpaper", wallId);

                apiRequest("/api/settings", {
                    method: "POST",
                    body: JSON.stringify({ key: "wallpaper", value: wallId })
                }).catch(() => {});
            };
        });
    }
}

// Desktop icons
document.querySelectorAll(".app-icon").forEach(icon => {

    icon.addEventListener("click", () => {

        document.querySelectorAll(".app-icon").forEach(item =>
            item.classList.remove("selected")
        );

        icon.classList.add("selected");
        openApp(icon.dataset.app);
    });
});

// Start menu
document.getElementById("start-button").onclick = () => {
    startMenu.classList.toggle("hidden");
};

document.querySelectorAll("[data-launch]").forEach(button => {
    button.onclick = () => openApp(button.dataset.launch);
});

// Clock
function updateClock() {

    const now = new Date();

    document.getElementById("clock").textContent =
        now.toLocaleTimeString();

    document.getElementById("date").textContent =
        now.toLocaleDateString();
}

updateClock();
setInterval(updateClock, 1000);

// Backend connection
async function checkBackend() {

    const status = document.getElementById("connection");

    try {
        const response = await fetch("/api/status");

        if (!response.ok) throw new Error("Offline");

        const data = await response.json();

        status.textContent = data.status;

    } catch {
        status.textContent = "Backend Offline";
    }
}

// Sync initial data from SQLite backend when available
async function syncBackendState() {
    try {
        const [filesData, settingsData] = await Promise.all([
            apiRequest("/api/files"),
            apiRequest("/api/settings")
        ]);

        if (Array.isArray(filesData.files)) {
            virtualFiles = filesData.files;
            saveFiles();
            renderFiles();
        }

        if (settingsData.settings && settingsData.settings.wallpaper) {
            applyWallpaper(settingsData.settings.wallpaper);
            localStorage.setItem(
                "system1_wallpaper",
                settingsData.settings.wallpaper
            );
        }
    } catch {
        // Offline fallback already loaded from localStorage
    }
}

// Restore wallpaper from local cache immediately, then sync backend
const savedWallpaper = localStorage.getItem("system1_wallpaper");
if (savedWallpaper) {
    applyWallpaper(savedWallpaper);
}

checkBackend();
syncBackendState();
