
// =============================================
// PROJECT ASM
// CENTRAL ENGINE BRIDGE v0.4
// =============================================

"use strict";

const SCRATCH = 50000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const $ = id => document.getElementById(id);

let ASM = null;
let timerInterval = null;
let lastTimerUpdate = 0;

let currentNote = -1;


// =============================================
// MEMORY BRIDGE
// =============================================

function writeText(value, maxBytes) {
    const output = [];

    for (const character of String(value)) {
        const bytes = encoder.encode(character);

        if (output.length + bytes.length > maxBytes) {
            break;
        }

        output.push(...bytes);
    }

    const data = new Uint8Array(output);

    new Uint8Array(ASM.memory.buffer).set(data, SCRATCH);

    return data.length;
}

function readText(pointer, length) {
    const memory = new Uint8Array(ASM.memory.buffer);

    return decoder.decode(
        memory.slice(pointer, pointer + length)
    );
}


// =============================================
// ENGINE STATUS
// =============================================

function setEngineStatus(message, success = true) {
    $("engineStatus").textContent = message;

    $("engineStatus").style.color = success
        ? "#4ade80"
        : "#ff6464";
}


// =============================================
// CALCULATOR
// =============================================

function calculate() {
    if (!ASM) return;

    const rawA = $("numberA").value;
    const rawB = $("numberB").value;

    const a = Number(rawA);
    const b = Number(rawB);

    const operation = $("operation").value;

    if (rawA.trim() === "" || !Number.isFinite(a)) {
        $("result").textContent = "Enter a valid first number.";
        return;
    }

    const singleInput = [
        "square",
        "square_root",
        "absolute"
    ].includes(operation);

    if (!singleInput && (rawB.trim() === "" || !Number.isFinite(b))) {
        $("result").textContent = "Enter a valid second number.";
        return;
    }

    if (operation === "div" && b === 0) {
        $("result").textContent = "Cannot divide by zero.";
        return;
    }

    if (operation === "square_root" && a < 0) {
        $("result").textContent = "Invalid square root.";
        return;
    }

    const operations = {
        add: () => ASM.add(a, b),
        sub: () => ASM.sub(a, b),
        mul: () => ASM.mul(a, b),
        div: () => ASM.div(a, b),
        square: () => ASM.square(a),
        square_root: () => ASM.square_root(a),
        absolute: () => ASM.absolute(a),
        percentage: () => ASM.percentage(a, b)
    };

    if (!operations[operation]) {
        $("result").textContent = "Unknown operation.";
        return;
    }

    const answer = operations[operation]();

    $("result").textContent = Number.isFinite(answer)
        ? String(answer)
        : "Result is outside the supported range.";
}


// =============================================
// NOTEPAD
// =============================================

function getNote(id) {
    if (!ASM.note_active(id)) return null;

    return {
        id,
        title: readText(
            ASM.note_title_ptr(id),
            ASM.note_title_len(id)
        ),
        content: readText(
            ASM.note_content_ptr(id),
            ASM.note_content_len(id)
        )
    };
}

function saveNotesToBrowser() {
    const notes = [];

    for (let id = 0; id < 16; id++) {
        const note = getNote(id);

        if (note) {
            notes.push(note);
        }
    }

    localStorage.setItem("asmNotes", JSON.stringify(notes));
}

function restoreNotes() {
    let notes = [];

    try {
        const stored = JSON.parse(
            localStorage.getItem("asmNotes") || "[]"
        );

        if (Array.isArray(stored)) {
            notes = stored;
        }
    } catch {
        notes = [];
    }

    for (const note of notes.slice(0, 16)) {
        const id = ASM.create_note();

        if (id === -1) break;

        const titleLength = writeText(
            typeof note.title === "string" ? note.title : "Untitled",
            128
        );

        ASM.set_title(id, SCRATCH, titleLength);

        const contentLength = writeText(
            typeof note.content === "string" ? note.content : "",
            884
        );

        ASM.set_content(id, SCRATCH, contentLength);
    }
}

function renderNotes() {
    const list = $("notesList");

    list.replaceChildren();

    for (let id = 0; id < 16; id++) {
        const note = getNote(id);

        if (!note) continue;

        const button = document.createElement("button");

        button.className = "note-item";
        button.textContent = note.title || "Untitled";

        if (currentNote === id) {
            button.classList.add("selected");
        }

        button.addEventListener("click", () => {
            currentNote = id;

            $("noteTitle").value = note.title;
            $("noteContent").value = note.content;

            $("noteStatus").textContent = "Note opened.";

            renderNotes();
        });

        list.appendChild(button);
    }
}

function saveNote() {
    if (!ASM) return;

    if (currentNote === -1) {
        currentNote = ASM.create_note();
    }

    if (currentNote === -1) {
        $("noteStatus").textContent = "Note storage is full.";
        return;
    }

    const titleLength = writeText(
        $("noteTitle").value || "Untitled",
        128
    );

    const contentLength = writeText(
        $("noteContent").value,
        884
    );

    ASM.set_title(currentNote, SCRATCH, titleLength);
    ASM.set_content(currentNote, SCRATCH, contentLength);

    try {
        saveNotesToBrowser();

        $("noteStatus").textContent =
            "Note saved successfully.";
    } catch {
        $("noteStatus").textContent =
            "Note saved in memory, but browser storage failed.";
    }

    renderNotes();
}

function newNote() {
    currentNote = -1;

    $("noteTitle").value = "";
    $("noteContent").value = "";

    $("noteStatus").textContent = "New note.";

    renderNotes();
}

function deleteNote() {
    if (!ASM || currentNote === -1) {
        $("noteStatus").textContent = "Select a note first.";
        return;
    }

    ASM.delete_note(currentNote);

    currentNote = -1;

    $("noteTitle").value = "";
    $("noteContent").value = "";

    saveNotesToBrowser();
    renderNotes();

    $("noteStatus").textContent = "Note deleted.";
}


// =============================================
// TIMER
// =============================================

function displayTimer() {
    const remaining = ASM.timer_remaining();

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    $("timerDisplay").textContent =
        String(minutes).padStart(2, "0") +
        ":" +
        String(seconds).padStart(2, "0");
}

function stopTimer() {
    if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function startTimer() {
    if (!ASM) return;

    if (ASM.timer_remaining() <= 0) {
        const minutes = Number($("timerMinutes").value);
        const seconds = Number($("timerSeconds").value);

        if (
            !Number.isInteger(minutes) ||
            !Number.isInteger(seconds) ||
            minutes < 0 ||
            minutes > 999 ||
            seconds < 0 ||
            seconds > 59 ||
            minutes * 60 + seconds <= 0
        ) {
            $("timerStatus").textContent =
                "Enter a valid timer duration.";
            return;
        }

        ASM.timer_set(minutes * 60 + seconds);
    }

    stopTimer();

    lastTimerUpdate = Date.now();

    $("timerStatus").textContent = "Timer running.";

    displayTimer();

    timerInterval = setInterval(() => {
        const now = Date.now();

        const elapsed = Math.floor(
            (now - lastTimerUpdate) / 1000
        );

        if (elapsed < 1) return;

        lastTimerUpdate += elapsed * 1000;

        const remaining = ASM.timer_remaining();

        for (let i = 0; i < Math.min(elapsed, remaining); i++) {
            ASM.timer_tick();
        }

        displayTimer();

        if (ASM.timer_remaining() <= 0) {
            stopTimer();

            $("timerStatus").textContent = "Time is up!";
        }
    }, 250);
}

function pauseTimer() {
    stopTimer();

    if (ASM && ASM.timer_remaining() > 0) {
        $("timerStatus").textContent = "Timer paused.";
    }
}

function resetTimer() {
    if (!ASM) return;

    stopTimer();

    ASM.timer_reset();

    displayTimer();

    $("timerStatus").textContent = "Timer reset.";
}


// =============================================
// CONVERTER
// =============================================

function convertValue() {
    if (!ASM) return;

    const rawValue = $("convertValue").value;
    const value = Number(rawValue);

    if (rawValue.trim() === "" || !Number.isFinite(value)) {
        $("convertResult").textContent =
            "Enter a valid number.";
        return;
    }

    const type = $("convertType").value;

    const conversions = {
        km_to_miles: ASM.km_to_miles,
        miles_to_km: ASM.miles_to_km,
        meters_to_feet: ASM.meters_to_feet,
        kg_to_pounds: ASM.kg_to_pounds,
        c_to_f: ASM.c_to_f,
        f_to_c: ASM.f_to_c
    };

    const conversion = conversions[type];

    if (!conversion) {
        $("convertResult").textContent =
            "Unknown conversion.";
        return;
    }

    const result = conversion(value);

    $("convertResult").textContent =
        Number.isFinite(result)
            ? String(Number(result.toFixed(6)))
            : "Invalid result.";
}


// =============================================
// TASK MANAGER
// =============================================

function getTask(id) {
    if (!ASM.task_active(id)) return null;

    return {
        id,
        title: readText(
            ASM.task_title_ptr(id),
            ASM.task_title_len(id)
        ),
        completed: ASM.task_done(id) === 1
    };
}

function saveTasks() {
    const tasks = [];

    for (let id = 0; id < 16; id++) {
        const task = getTask(id);

        if (task) tasks.push(task);
    }

    localStorage.setItem(
        "asmTasks",
        JSON.stringify(tasks)
    );
}

function restoreTasks() {
    let tasks = [];

    try {
        const stored = JSON.parse(
            localStorage.getItem("asmTasks") || "[]"
        );

        if (Array.isArray(stored)) {
            tasks = stored;
        }
    } catch {
        tasks = [];
    }

    for (const task of tasks.slice(0, 16)) {
        const id = ASM.task_create();

        if (id === -1) break;

        const length = writeText(
            typeof task.title === "string" ? task.title : "Untitled",
            244
        );

        ASM.task_set_title(id, SCRATCH, length);

        if (task.completed) {
            ASM.task_toggle(id);
        }
    }
}

function renderTasks() {
    const list = $("taskList");

    list.replaceChildren();

    let total = 0;
    let completed = 0;

    for (let id = 0; id < 16; id++) {
        const task = getTask(id);

        if (!task) continue;

        total++;

        if (task.completed) completed++;

        const row = document.createElement("div");
        row.className = "task-row";

        const title = document.createElement("span");
        title.textContent = task.title;
        title.className = task.completed ? "task-done" : "";

        const toggle = document.createElement("button");
        toggle.textContent = task.completed ? "Undo" : "Complete";
        toggle.className = "secondary";

        toggle.addEventListener("click", () => {
            ASM.task_toggle(id);

            saveTasks();
            renderTasks();
        });

        const remove = document.createElement("button");
        remove.textContent = "Delete";
        remove.className = "danger";

        remove.addEventListener("click", () => {
            ASM.task_delete(id);

            saveTasks();
            renderTasks();
        });

        row.append(title, toggle, remove);

        list.appendChild(row);
    }

    $("taskStatus").textContent =
        `${completed} completed / ${total} total`;
}

function addTask() {
    if (!ASM) return;

    const title = $("taskInput").value.trim();

    if (!title) {
        $("taskStatus").textContent =
            "Enter a task first.";
        return;
    }

    const id = ASM.task_create();

    if (id === -1) {
        $("taskStatus").textContent =
            "Task storage is full.";
        return;
    }

    const length = writeText(title, 244);

    ASM.task_set_title(id, SCRATCH, length);

    $("taskInput").value = "";

    saveTasks();
    renderTasks();
}


// =============================================
// CONNECT ALL CONTROLS
// =============================================

function connectControls() {
    $("calculateButton").addEventListener("click", calculate);

    $("saveNote").addEventListener("click", saveNote);
    $("newNote").addEventListener("click", newNote);
    $("deleteNote").addEventListener("click", deleteNote);

    $("timerStart").addEventListener("click", startTimer);
    $("timerPause").addEventListener("click", pauseTimer);
    $("timerReset").addEventListener("click", resetTimer);

    $("convertButton").addEventListener("click", convertValue);

    $("addTask").addEventListener("click", addTask);
}


// =============================================
// LOAD CENTRAL ASM ENGINE
// =============================================

async function loadASM() {
    try {
        setEngineStatus("Loading ASM Core...", false);

        const response = await fetch("./wasm/core.wasm");

        if (!response.ok) {
            throw new Error("Could not find core.wasm.");
        }

        const bytes = await response.arrayBuffer();

        const result = await WebAssembly.instantiate(bytes);

        ASM = result.instance.exports;

        // Restore browser-persisted data into WASM memory
        restoreNotes();
        restoreTasks();

        // Display restored data
        renderNotes();
        renderTasks();
        displayTimer();

        // Connect interface controls
        connectControls();

        setEngineStatus("ASM Core Online");

    } catch (error) {
        setEngineStatus("Engine Error: " + error.message, false);

        console.error("ASM Engine:", error);
    }
}

loadASM();
