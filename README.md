# AI-with-PA

A bilingual (Telugu + English) voice-first personal assistant prototype.

## What it does
- Adds tasks using typed input.
- Uses browser speech recognition when supported to add tasks by voice.
- Supports Telugu (`te-IN`) and Indian English (`en-IN`) language selection.
- Reads short confirmations aloud when browser speech synthesis is available.
- Saves tasks in the browser's local storage on the same device.
- Lets users mark tasks complete, delete tasks, and clear completed tasks.

## Run locally
Open `index.html` in a modern browser. Microphone features generally require HTTPS or localhost and browser permission.

## Run with Docker
Run:
```bash
docker compose up --build
```
Then open `http://localhost:3000`.

## Important limitations
This is a prototype, not a cloud AI assistant. Speech recognition support depends on the browser/device and internet availability. Tasks remain in the current browser on the current device. There is no login, cloud sync, external AI model, or API key.

## Privacy
The app does not send task text to a backend. Tasks are stored in browser local storage.

## Project files
- `index.html` - app interface
- `style.css` - responsive styling
- `app.js` - task logic, voice commands, local storage
- `Dockerfile` and `docker-compose.yml` - container setup
