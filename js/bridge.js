
"use strict";

/* =========================================
   PROJECT ASM — JAVASCRIPT BRIDGE
   Version 0.5
   ========================================= */

const SCRATCH = 50000;
const NOTE_STORAGE = "asmNotes";
const TASK_STORAGE = "asmTasks";

let ASM = null;
let activeNote = -1;
let timerInterval = null;
let lastTimerUpdate = 0;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/* =========================================
   DOM HELPERS
   ========================================= */

function $(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
}

function setStatus(id, message) {
    setText(id, message);
}

/* =========================================
   WASM MEMORY HELPERS
   ========================================= */

function writeString(value, maxLength = 4096) {
    const bytes = encoder.encode(String(value)).slice(0, maxLength);

    new Uint8Array(
        ASM.memory.buffer,
        SCRATCH,
        bytes.length
    ).set(bytes);

    return bytes.length;
}

function readString(pointer, length) {
    if (!length || length <= 0) return "";

    return decoder.decode(
        new Uint8Array(ASM.memory.buffer, pointer, length)
    );
}

/* =========================================
   CALCULATOR
   ========================================= */

function setupCalculator() {
    const button = $("calculateButton");

    if (!button) return;

    button.addEventListener("click", () => {
        const a = Number($("numberA")?.value);
        const b = Number($("numberB")?.value);
        const operation = $("operation")?.value;

        if (!Number.isFinite(a) || !Number.isFinite(b)) {
            setText("result", "Enter valid numbers.");
            return;
        }

        let result;

        switch (operation) {
            case "add":
            case "+":
                result = ASM.add(a, b);
                break;

            case "subtract":
            case "sub":
            case "-":
                result = ASM.sub(a, b);
                break;

            case "multiply":
            case "mul":
            case "*":
                result = ASM.mul(a, b);
                break;

            case "divide":
            case "div":
            case "/":
                if (b === 0) {
                    setText("result", "Cannot divide by zero.");
                    return;
                }
                result = ASM.div(a, b);
                break;

            case "square":
                result = ASM.square(a);
                break;

            case "square_root":
            case "sqrt":
                if (a < 0) {
                    setText("result", "Cannot square-root a negative number.");
                    return;
                }
                result = ASM.square_root(a);
                break;

            case "absolute":
            case "abs":
                result = ASM.absolute(a);
                break;

            case "percentage":
            case "percent":
                result = ASM.percentage(a, b);
                break;

            default:
                setText("result", "Unknown operation.");
                return;
        }

        setText(
            "result",
            Number.isFinite(result)
                ? String(Number(result.toFixed(8)))
                : "Calculation error."
        );
    });
}

/* =========================================
   NOTES
   ========================================= */

function getNotes() {
    const notes = [];

    for (let i = 0; i < 16; i++) {
        if (!ASM.note_active(i)) continue;

        notes.push({
            title: readString(
                ASM.note_title_ptr(i),
                ASM.note_title_len(i)
            ),
            content: readString(
                ASM.note_content_ptr(i),
                ASM.note_content_len(i)
            )
        });
    }

    return notes;
}

function saveNotesToStorage() {
    localStorage.setItem(
        NOTE_STORAGE,
        JSON.stringify(getNotes())
    );
}

function renderNotes() {
    const list = $("notesList");
    if (!list) return;

    list.replaceChildren();

    for (let i = 0; i < 16; i++) {
        if (!ASM.note_active(i)) continue;

        const title = readString(
            ASM.note_title_ptr(i),
            ASM.note_title_len(i)
        );

        const item = document.createElement("button");
        item.type = "button";
        item.className = "note-item";
        item.textContent = title || "Untitled note";

        if (i === activeNote) {
            item.classList.add("active");
        }

        item.addEventListener("click", () => {
            activeNote = i;

            if ($("noteTitle")) {
                $("noteTitle").value = readString(
                    ASM.note_title_ptr(i),
                    ASM.note_title_len(i)
                );
            }

            if ($("noteContent")) {
                $("noteContent").value = readString(
                    ASM.note_content_ptr(i),
                    ASM.note_content_len(i)
                );
            }

            renderNotes();
            setStatus("noteStatus", "Note opened.");
        });

        list.appendChild(item);
    }
}

function createNote() {
    const index = ASM.create_note();

    if (index < 0 || index >= 16) {
        setStatus("noteStatus", "No available note slots.");
        return;
    }

    activeNote = index;

    if ($("noteTitle")) $("noteTitle").value = "";
    if ($("noteContent")) $("noteContent").value = "";

    saveNotesToStorage();
    renderNotes();

    setStatus("noteStatus", "New note created.");
}

function setupNotes() {
    const saved = JSON.parse(
        localStorage.getItem(NOTE_STORAGE) || "[]"
    );

    saved.slice(0, 16).forEach(note => {
        const index = ASM.create_note();

        if (index < 0 || index >= 16) return;

        const titleLength = writeString(note.title || "", 128);
        ASM.set_title(index, SCRATCH, titleLength);

        const contentLength = writeString(note.content || "", 884);
        ASM.set_content(index, SCRATCH, contentLength);
    });

    if ($("saveNote")) {
        $("saveNote").addEventListener("click", () => {
            if (activeNote < 0) {
                setStatus("noteStatus", "Create or select a note first.");
                return;
            }

            const titleLength = writeString(
                $("noteTitle")?.value || "",
                128
            );

            ASM.set_title(activeNote, SCRATCH, titleLength);

            const contentLength = writeString(
                $("noteContent")?.value || "",
                884
            );

            ASM.set_content(activeNote, SCRATCH, contentLength);

            saveNotesToStorage();
            renderNotes();

            setStatus("noteStatus", "Note saved.");
        });
    }

    if ($("newNote")) {
        $("newNote").addEventListener("click", createNote);
    }

    if ($("deleteNote")) {
        $("deleteNote").addEventListener("click", () => {
            if (activeNote < 0) {
                setStatus("noteStatus", "Select a note first.");
                return;
            }

            ASM.delete_note(activeNote);
            activeNote = -1;

            if ($("noteTitle")) $("noteTitle").value = "";
            if ($("noteContent")) $("noteContent").value = "";

            saveNotesToStorage();
            renderNotes();

            setStatus("noteStatus", "Note deleted.");
        });
    }

    renderNotes();
}

/* =========================================
   TIMER
   ========================================= */

function updateTimerDisplay() {
    const remaining = Math.max(0, ASM.timer_remaining());

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    setText(
        "timerDisplay",
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    );

    if (remaining === 0 && timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
        setStatus("timerStatus", "Timer finished.");
    }
}

function setupTimer() {
    if ($("timerStart")) {
        $("timerStart").addEventListener("click", () => {
            const minutes = Number($("timerMinutes")?.value || 0);
            const seconds = Number($("timerSeconds")?.value || 0);

            if (
                !Number.isFinite(minutes) ||
                !Number.isFinite(seconds) ||
                minutes < 0 ||
                seconds < 0
            ) {
                setStatus("timerStatus", "Enter valid timer values.");
                return;
            }

            const total = Math.floor(minutes * 60 + seconds);

            if (total <= 0) {
                setStatus("timerStatus", "Set a time greater than zero.");
                return;
            }

            ASM.timer_set(total);
            updateTimerDisplay();

            if (timerInterval !== null) {
                clearInterval(timerInterval);
            }

            lastTimerUpdate = Date.now();

            timerInterval = setInterval(() => {
                const now = Date.now();
                const elapsed = Math.floor(
                    (now - lastTimerUpdate) / 1000
                );

                if (elapsed > 0) {
                    ASM.timer_tick(elapsed);
                    lastTimerUpdate += elapsed * 1000;
                    updateTimerDisplay();
                }
            }, 250);

            setStatus("timerStatus", "Timer running.");
        });
    }

    if ($("timerPause")) {
        $("timerPause").addEventListener("click", () => {
            if (timerInterval !== null) {
                clearInterval(timerInterval);
                timerInterval = null;
            }

            setStatus("timerStatus", "Timer paused.");
        });
    }

    if ($("timerReset")) {
        $("timerReset").addEventListener("click", () => {
            if (timerInterval !== null) {
                clearInterval(timerInterval);
                timerInterval = null;
            }

            ASM.timer_reset();
            updateTimerDisplay();

            setStatus("timerStatus", "Timer reset.");
        });
    }

    updateTimerDisplay();
}

/* =========================================
   CONVERTER
   ========================================= */

function setupConverter() {
    const button = $("convertButton");

    if (!button) return;

    button.addEventListener("click", () => {
        const value = Number($("convertValue")?.value);
        const type = $("convertType")?.value;

        if (!Number.isFinite(value)) {
            setText("convertResult", "Enter a valid number.");
            return;
        }

        let result;
        let unit = "";

        switch (type) {
            case "km-miles":
            case "km_to_miles":
                result = ASM.km_to_miles(value);
                unit = "miles";
                break;

            case "miles-km":
            case "miles_to_km":
                result = ASM.miles_to_km(value);
                unit = "km";
                break;

            case "meters-feet":
            case "meters_to_feet":
                result = ASM.meters_to_feet(value);
                unit = "feet";
                break;

            case "kg-pounds":
            case "kg_to_pounds":
                result = ASM.kg_to_pounds(value);
                unit = "pounds";
                break;

            case "c-f":
            case "c_to_f":
                result = ASM.c_to_f(value);
                unit = "°F";
                break;

            case "f-c":
            case "f_to_c":
                result = ASM.f_to_c(value);
                unit = "°C";
                break;

            default:
                setText("convertResult", "Unknown conversion.");
                return;
        }

        setText(
            "convertResult",
            Number.isFinite(result)
                ? `${Number(result.toFixed(4))} ${unit}`
                : "Conversion error."
        );
    });
}

/* =========================================
   TASKS
   ========================================= */

function getTasks() {
    const tasks = [];

    for (let i = 0; i < 16; i++) {
        if (!ASM.task_active(i)) continue;

        tasks.push({
            title: readString(
                ASM.task_title_ptr(i),
                ASM.task_title_len(i)
            ),
            done: Boolean(ASM.task_done(i))
        });
    }

    return tasks;
}

function saveTasksToStorage() {
    localStorage.setItem(
        TASK_STORAGE,
        JSON.stringify(getTasks())
    );
}

function renderTasks() {
    const list = $("taskList");
    if (!list) return;

    list.replaceChildren();

    const tasks = getTasks();
    const completed = tasks.filter(task => task.done).length;

    tasks.forEach((task, index) => {
        const row = document.createElement("div");
        row.className = "task-item";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.done;

        checkbox.addEventListener("change", () => {
            ASM.task_toggle(index);
            saveTasksToStorage();
            renderTasks();
        });

        const label = document.createElement("span");
        label.textContent = task.title;
        label.className = task.done ? "completed" : "";

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Delete";

        remove.addEventListener("click", () => {
            ASM.task_delete(index);
            saveTasksToStorage();
            renderTasks();
        });

        row.append(checkbox, label, remove);
        list.appendChild(row);
    });

    setText("taskStatus", `${completed} of ${tasks.length} completed`);

    const progress = $("taskProgressBar");

    if (progress) {
        const percentage = tasks.length
            ? (completed / tasks.length) * 100
            : 0;

        progress.style.width = `${percentage}%`;
    }
}

function setupTasks() {
    const saved = JSON.parse(
        localStorage.getItem(TASK_STORAGE) || "[]"
    );

    saved.slice(0, 16).forEach(task => {
        const index = ASM.task_create();

        if (index < 0 || index >= 16) return;

        const length = writeString(task.title || "", 244);
        ASM.task_set_title(index, SCRATCH, length);

        if (task.done) {
            ASM.task_toggle(index);
        }
    });

    if ($("addTask")) {
        $("addTask").addEventListener("click", () => {
            const title = $("taskInput")?.value.trim();

            if (!title) {
                setStatus("taskStatus", "Enter a task first.");
                return;
            }

            const index = ASM.task_create();

            if (index < 0 || index >= 16) {
                setStatus("taskStatus", "Task list is full.");
                return;
            }

            const length = writeString(title, 244);
            ASM.task_set_title(index, SCRATCH, length);

            if ($("taskInput")) $("taskInput").value = "";

            saveTasksToStorage();
            renderTasks();
        });
    }

    renderTasks();
}

/* =========================================
   STARTUP
   ========================================= */

async function startProjectASM() {
    setStatus("engineStatus", "Loading WebAssembly engine...");

    try {
        const wasmUrl = new URL(
            "./wasm/core.wasm",
            document.baseURI
        );

        const response = await fetch(wasmUrl);

        if (!response.ok) {
            throw new Error(
                `Could not load core.wasm: HTTP ${response.status}`
            );
        }

        const bytes = await response.arrayBuffer();

        if (bytes.byteLength === 0) {
            throw new Error("core.wasm was empty.");
        }

        const result = await WebAssembly.instantiate(bytes);

        ASM = result.instance.exports;

        if (!ASM.memory) {
            throw new Error("WASM memory export is missing.");
        }

        const requiredExports = [
            "add", "sub", "mul", "div",
            "square", "square_root", "absolute", "percentage",
            "note_active", "create_note", "set_title",
            "set_content", "delete_note",
            "note_title_ptr", "note_title_len",
            "note_content_ptr", "note_content_len",
            "timer_set", "timer_tick", "timer_remaining",
            "timer_reset",
            "km_to_miles", "miles_to_km",
            "meters_to_feet", "kg_to_pounds",
            "c_to_f", "f_to_c",
            "task_active", "task_create", "task_delete",
            "task_toggle", "task_done", "task_set_title",
            "task_title_ptr", "task_title_len"
        ];

        const missing = requiredExports.filter(
            name => typeof ASM[name] !== "function"
        );

        if (missing.length) {
            throw new Error(
                "Missing WASM exports: " + missing.join(", ")
            );
        }

        setupCalculator();
        setupNotes();
        setupTimer();
        setupConverter();
        setupTasks();

        setStatus("engineStatus", "WebAssembly engine online.");
        console.log("Project ASM started successfully.");

    } catch (error) {
        console.error("Project ASM engine error:", error);

        setStatus(
            "engineStatus",
            "Engine Error: " + error.message
        );
    }
}

document.addEventListener("DOMContentLoaded", startProjectASM);
