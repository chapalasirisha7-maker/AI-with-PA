/* AI with PA - bilingual voice-first personal assistant prototype.
   This app runs in the browser and stores tasks locally on the device.
   It does not call an external AI service and does not require API keys. */
"use strict";

// DOM references are collected once so event handlers stay readable.
const voiceButton = document.getElementById("voiceButton");
const voiceButtonText = document.getElementById("voiceButtonText");
const voiceStatus = document.getElementById("voiceStatus");
const languageSelect = document.getElementById("languageSelect");
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const dateInput = document.getElementById("dateInput");
const taskList = document.getElementById("taskList");
const taskCount = document.getElementById("taskCount");
const emptyMessage = document.getElementById("emptyMessage");
const clearCompletedButton = document.getElementById("clearCompleted");

// A stable storage key keeps this prototype's data separate from other apps.
const STORAGE_KEY = "ai-with-pa.tasks.v1";
let tasks = loadTasks();
let recognition = null;
let isListening = false;

// Read saved tasks safely. Broken storage data should never stop the app.
function loadTasks() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Could not read saved tasks:", error);
    return [];
  }
}

// Save after every change so a refresh does not erase the task list.
function saveTasks() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    setStatus("Storage is unavailable. Your changes may not be saved.");
    console.warn("Could not save tasks:", error);
  }
}

// Small helper for safe text display. User input is assigned with textContent.
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (typeof text === "string") element.textContent = text;
  return element;
}

// Return a readable date without throwing for an invalid value.
function formatDate(value) {
  if (!value) return "No time set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not set";
  return date.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  });
}

// Update the small status line under the microphone.
function setStatus(message) {
  voiceStatus.textContent = message;
}

// Count unfinished tasks for the heading badge.
function updateCount() {
  const remaining = tasks.filter((task) => !task.completed).length;
  taskCount.textContent = `${remaining} active`;
}

// Create one task object and refresh the interface.
function addTask(title, dueAt = "") {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) {
    setStatus("Please say or type a task first.");
    return false;
  }

  const task = {
    id: createId(),
    title: cleanTitle,
    dueAt: dueAt || "",
    completed: false,
    createdAt: new Date().toISOString()
  };

  tasks.unshift(task);
  saveTasks();
  renderTasks();
  speak(languageSelect.value === "te-IN"
    ? "మీ పని జాబితాలో చేర్చాను."
    : "I added that to your task list.");
  setStatus("Task added successfully.");
  return true;
}

// Generate a simple unique identifier without needing a server.
function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Draw the full task list from current application state.
function renderTasks() {
  taskList.replaceChildren();
  emptyMessage.hidden = tasks.length > 0;
  updateCount();

  tasks.forEach((task) => {
    const item = makeElement("li", "task-item");
    if (task.completed) item.classList.add("done");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute("aria-label", `Complete ${task.title}`);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const content = makeElement("div", "task-content");
    const title = makeElement("span", "task-title", task.title);
    const date = makeElement("span", "task-date", formatDate(task.dueAt));
    content.append(title, date);

    const remove = makeElement("button", "delete-button", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteTask(task.id));

    item.append(checkbox, content, remove);
    taskList.append(item);
  });
}

// Mark a task complete or active.
function toggleTask(id) {
  tasks = tasks.map((task) => task.id === id
    ? { ...task, completed: !task.completed }
    : task);
  saveTasks();
  renderTasks();
}

// Remove one task by its identifier.
function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks();
  renderTasks();
  setStatus("Task deleted.");
}

// Remove all completed tasks, leaving active reminders untouched.
function clearCompleted() {
  const before = tasks.length;
  tasks = tasks.filter((task) => !task.completed);
  if (tasks.length === before) {
    setStatus("There are no completed tasks to clear.");
    return;
  }
  saveTasks();
  renderTasks();
  setStatus("Completed tasks cleared.");
}

// Browser speech synthesis provides spoken feedback when supported.
function speak(message) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = languageSelect.value;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn("Speech output is unavailable:", error);
  }
}

// Convert a voice phrase into a simple app command.
function handleVoiceCommand(rawText) {
  const phrase = String(rawText || "").trim();
  if (!phrase) {
    setStatus("I did not hear anything. Please try again.");
    return;
  }

  const lower = phrase.toLowerCase();

  // A show/list command simply confirms the visible task list.
  if (lower.includes("show my tasks") ||
      lower.includes("list my tasks") ||
      lower.includes("నా పనులు") ||
      lower.includes("పనులు చూపించు")) {
    setStatus(`You have ${tasks.filter((task) => !task.completed).length} active tasks.`);
    speak(languageSelect.value === "te-IN"
      ? `మీకు ${tasks.filter((task) => !task.completed).length} పనులు ఉన్నాయి.`
      : `You have ${tasks.filter((task) => !task.completed).length} active tasks.`);
    return;
  }

  // Clear command is intentionally limited to completed tasks.
  if (lower.includes("clear completed") ||
      lower.includes("పూర్తైన పనులు తొలగించు")) {
    clearCompleted();
    return;
  }

  // Remove a command prefix if the speaker used one.
  const prefixes = [
    "add task:", "add task", "remind me to", "remember to",
    "నాకు గుర్తు చేయి", "పని చేర్చు"
  ];
  let taskText = phrase;
  for (const prefix of prefixes) {
    if (lower.startsWith(prefix)) {
      taskText = phrase.slice(prefix.length).trim();
      break;
    }
  }

  if (!taskText) {
    setStatus("Please say the task after the command.");
    return;
  }

  addTask(taskText);
}

// Set up the browser's built-in speech recognition when available.
function setupSpeechRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceButtonText.textContent = "Voice not supported";
    setStatus("This browser does not support speech recognition. Please type your task.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.lang = languageSelect.value;

  recognition.onstart = () => {
    isListening = true;
    voiceButton.classList.add("listening");
    voiceButtonText.textContent = "Listening… tap to stop";
    setStatus("Listening. Speak your task now.");
  };

  recognition.onresult = (event) => {
    const result = event.results && event.results[0] && event.results[0][0];
    const transcript = result ? result.transcript : "";
    setStatus(`Heard: ${transcript}`);
    handleVoiceCommand(transcript);
  };

  recognition.onerror = (event) => {
    const message = event.error === "not-allowed"
      ? "Microphone permission was denied. Allow it in browser settings."
      : `Voice error: ${event.error}. You can type your task instead.`;
    setStatus(message);
  };

  recognition.onend = () => {
    isListening = false;
    voiceButton.classList.remove("listening");
    voiceButtonText.textContent = "Start speaking";
  };
}

// Start or stop listening based on the current state.
function toggleListening() {
  if (!recognition) {
    setStatus("Voice is unavailable. Please type your task.");
    return;
  }
  if (isListening) {
    recognition.stop();
    return;
  }
  recognition.lang = languageSelect.value;
  try {
    recognition.start();
  } catch (error) {
    setStatus("Please wait a moment and tap the microphone again.");
    console.warn("Could not start speech recognition:", error);
  }
}

// Form submission supports typing as a reliable alternative to voice.
function handleFormSubmit(event) {
  event.preventDefault();
  const added = addTask(taskInput.value, dateInput.value);
  if (added) {
    taskInput.value = "";
    dateInput.value = "";
    taskInput.focus();
  }
}

// Changing language updates future recognition and spoken responses.
function handleLanguageChange() {
  if (recognition && !isListening) {
    recognition.lang = languageSelect.value;
  }
  setStatus(languageSelect.value === "te-IN"
    ? "తెలుగు ఎంచుకున్నారు. మైక్ నొక్కి మాట్లాడండి."
    : "English selected. Tap the microphone and speak.");
}

// Give a friendly welcome message without requesting personal data.
function showWelcome() {
  if (tasks.length === 0) {
    setStatus("Ready. Add your first task using voice or text.");
  } else {
    setStatus(`Welcome back. ${tasks.length} saved tasks are available on this device.`);
  }
}

// Attach all user interaction handlers.
voiceButton.addEventListener("click", toggleListening);
taskForm.addEventListener("submit", handleFormSubmit);
languageSelect.addEventListener("change", handleLanguageChange);
clearCompletedButton.addEventListener("click", clearCompleted);

// Render saved tasks immediately when the page opens.
renderTasks();
setupSpeechRecognition();
showWelcome();

// The browser stores tasks only on this device; clearing browser data may remove them.
