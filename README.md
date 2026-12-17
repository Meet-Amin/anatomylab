<div align="center">

# AnatomyLab · 3D Anatomy Atlas

**An interactive 3D human anatomy atlas — with a study lab, gesture control, and an AI spatial tutor.**

Explore the body region by region, isolate systems, take cross-sections, pin notes, and talk to a tutor that can actually move the model.

![AnatomyLab 3D anatomy atlas showing the full-body model, body systems panel, and study tools](docs/screenshots/atlas.png)

![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r187-000000?logo=three.js&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Node 22.12+](https://img.shields.io/badge/Node-22.12%2B-5fa04e?logo=node.js&logoColor=white)
![OpenAI optional](https://img.shields.io/badge/OpenAI-optional-412991?logo=openai&logoColor=white)

</div>

## Why AnatomyLab?

Most anatomy viewers stop at "here is a model." AnatomyLab connects the model to **how you study**:

- **Explore naturally** — click a structure, search 3,400+ named concepts, or drill down through a curated hierarchy (`Head → Brain → Cerebrum → Frontal lobe`).
- **Study actively** — a built-in lab with a tutor, animated physiology, zoomed-in micro lessons, and scored quizzes with explanations.
- **Control without touching** — hand tracking turns gestures into rotation, zoom, selection, and layer separation.
- **Ask in plain language** — type or speak questions, and let the AI tutor navigate and demonstrate the model for you.
- **Go beyond the desktop** — annotate, measure, edit parts, and place the spatial tutor models in AR on supported WebXR devices.

## Two experiences, one codebase

| Route | Experience | Highlights |
| --- | --- | --- |
| `/` | **AnatomyLab · 3D Anatomy Atlas** | Full-body atlas, body systems, Search/Library, Notes & bookmarks, Study lab, hand tracking, continuous voice commands |
| `/?model=car` | **AnatomyLab · Spatial Tutor** | Procedural 2026 F1 car teaching model, exploded/cutaway views, AI tutoring, hand gestures, WebXR AR |
| `/?model=heart` | **AnatomyLab · Spatial Tutor** | Procedural human heart with selectable groups, live voice tutoring, gestures, AR |

> The spatial tutor models are simplified, original teaching illustrations — not manufacturer CAD or patient-specific anatomy.

## Feature showcase

### 1. Explore the atlas

- **2,248 meshes** across **eight body systems** (muscular, skeletal, nervous, circulatory, respiratory, digestive, urinary, lymphatic), with system isolation, per-system visibility, opacity control, and layer labels.
- **Search and Library** — press `/` or `⌘K`, jump to any structure by name, or start from the region menu.
- **Clinical connections** — key structures include short notes on related conditions (e.g., stroke, tachycardia, asthma) with direct links into comparisons.
- **Simple controls** — drag to rotate, scroll/pinch to zoom, use Front/Back/Left/Right/Top/Oblique views, fullscreen, and one-click reset.

![Brain structure detail view with labels, clinical connections, and explore deeper links](docs/screenshots/brain.png)

### 2. Study lab

Open **Study lab** beside **Labels**. All four tabs share the same 3D viewport:

| Tab | What it does |
| --- | --- |
| **Tutor** | Ask questions about the current structure, or give commands like “Show me the brain”, “Explain the frontal lobe”, “Play blood flow”, or “Quiz me”. Works offline with the built-in guide and browser speech; uses live AI when configured. |
| **Motion** | Play, pause, and slow down illustrative animations: heartbeat (compare **72 vs 120 bpm**), breathing, blood circulation, neural impulse, asthma, and ischemic stroke. |
| **Micro** | Follow guided micro-scale pathways — brain to DNA, heart muscle to cardiomyocyte, lungs to alveoli — with enlarged schematic diagrams. |
| **Quiz** | Five-question multiple-choice rounds with instant feedback and explanations. Atlas quizzes work offline; topic-specific AI quizzes appear when configured. |

Lesson completion and quiz scores persist in browser storage.

![Study lab Motion tab showing the beating heart with 72 and 120 bpm comparison controls](docs/screenshots/study-lab.png)

### 3. Voice and AI tutor

- **Continuous voice commands** in the top bar: enable the microphone, then say things like “show me the brain”, “zoom in”, “go back”, or “what does this do?”. Listening survives panel changes and resumes after spoken answers.
- **Live AI voice** (optional): add `OPENAI_API_KEY` to `.env`, restart, and the local server negotiates OpenAI Realtime voice sessions and Responses API calls for explanations and generated quizzes.
- **No key required for the basics**: typed questions fall back to atlas explanations and keyword commands, and voice input/output can use the browser’s speech APIs.

### 4. Hand tracking

Turn on **Hand tracking** and grant camera access. Frames are processed **locally** by MediaPipe; video never leaves the device.

| Gesture | Action |
| --- | --- |
| Point and hold | Fill the ring to activate a button, label, structure, or slider |
| Fist + drag | Rotate the model |
| Pinch + drag | Pan, scroll a panel, adjust a slider, or move the selected part in the editor |
| Two pinches | Zoom in/out |
| Two open palms | Separate or reassemble layers |
| Hold V sign | Go back or close a dialog |
| Hold three fingers | Return to the full body |
| Hold one open palm | Reset the current view and edits |

Point at a text field to open the gesture keyboard, or at a color/section plane to cycle options. Lower your hands to pause interaction; **Stop tracking** closes the camera.

### 5. Hands-on tools

- **Cross-sections** — Coronal, Sagittal, and Axial slice planes with adjustable depth.
- **Measure** — straight-line measurement in millimeters on life-size atlas structures.
- **Pin annotations** — attach notes to points on the model; manage them in **My notes**.
- **Edit model** — move, resize, rotate, and recolor meshes, or explode and recolor the whole model. Edits apply to the current view.
- **Bookmarks** — save structures for quick return; notes and bookmarks persist in `localStorage`.

### 6. AnatomyLab spatial tutor demos

Open `/?model=car` or `/?model=heart`.

![AnatomyLab Spatial Tutor showing the Red Bull RB22 teaching model with labeled components](docs/screenshots/spatial-tutor.png)

- **2026 Red Bull RB22-style F1 teaching model** — select components, ask “What does this do?”, say “Isolate the rear wing” or “Explode the car”, and use **See inside** to remove body panels and reveal the engine, gearbox, radiators, brakes, steering, battery, seat, and harness.
- **Procedural human heart** — eight selectable groups including adjoining vessels and surface branches; valve leaflets move forward when highlighted.
- **Hand tracking** with a dedicated gesture set: point to select, pinch-drag to move a part, fist to rotate, two-hand pinch to zoom, open palms to pull layers apart, V sign to isolate, three fingers to remove, and palm hold to reset.
- **AR** — on an HTTPS site with an immersive WebXR device supporting hit testing, choose **View in AR**, scan a flat surface, and tap to place; tap a part to select it. In immersive mode, hand gestures can use WebXR hand joints instead of the webcam.

## Quick start

**Requirements:** Node **22.12+** and a browser with **WebGL 2** and **`DecompressionStream`**.

```sh
npm ci
npm run dev
```

Open **http://localhost:5173**.

For a production build:

```sh
npm run build
npm start
```

The server uses `PORT` if set, otherwise `5173`. Serve over HTTPS on any device other than localhost (required for camera, microphone, and AR features).

### Try it in 60 seconds

1. Select **Head → Brain → Cerebrum → Frontal lobe**, then pick a named fold. Use the back arrow to go up or the location menu to switch regions.
2. Toggle systems in the **Body systems** panel, or click a system name to isolate it; adjust **Model opacity**.
3. Press `/` and search for **Heart**, then open **Study lab → Motion** and compare the **72** and **120 bpm** heartbeat.
4. Try **Hand tracking** from the top bar, hold up a hand, and point at a structure.
5. In **Study lab → Tutor**, type “Explain the frontal lobe” or “Show me the brain”.

## Configuration

Create a `.env` file in the project root:

```sh
OPENAI_API_KEY=your_key_here
```

Restart the dev server after changing `.env`. The key enables:

- `POST /api/session` — OpenAI Realtime WebRTC session negotiation for AnatomyLab voice mode and atlas voice control.
- `POST /api/study` — Responses API-backed answers and topic-specific quizzes.
- `GET /api/status` — reports whether voice is configured.

Without a key, the app still runs with local explanations, browser speech, all atlas features, and the built-in Study lab.

> **Deployment note:** the API endpoints are intended for private local demos. Add authentication, rate limiting, and access controls before exposing them publicly.

## Tech stack

| Layer | Tools |
| --- | --- |
| UI | React 19, Lucide icons, Inter variable font |
| 3D | Three.js, `@react-three/fiber`, custom shaders and viewer |
| Build | Vite 8 |
| Server | Express 5, `dotenv` |
| Hand tracking | MediaPipe Tasks Vision (`@mediapipe/tasks-vision`), local WASM and worker |
| Voice / AI | Browser Speech Recognition & Synthesis, Web Audio, OpenAI Realtime and Responses APIs (optional) |
| Testing | Node.js built-in test runner (`node --test`), Playwright (dev dependency) |

## Project layout

```text
├── index.html
├── server.js              # Express server, Vite middleware, OpenAI proxy endpoints
├── src/
│   ├── entry.js           # Routes between the atlas and spatial tutor demos
│   ├── main.jsx           # Spatial tutor UI
│   ├── Scene.jsx          # Spatial tutor 3D scene
│   ├── car.js, heart.js   # Procedural teaching models
│   ├── gestures.js        # Shared gesture state machine
│   ├── interaction.js     # Voice and local tutor answers
│   ├── tracker.worker.js  # MediaPipe worker
│   └── atlas/
│       ├── App.jsx        # Atlas shell, panels, tools, dialogs
│       ├── viewer.js      # Three.js atlas viewer and shaders
│       ├── data.js        # Atlas loading and hierarchy construction
│       ├── StudyLab.jsx   # Tutor, Motion, Micro, Quiz tabs
│       ├── models.js      # Enlarged teaching diagrams and animations
│       ├── study.js       # Commands, local quiz, micro paths
│       ├── listener.js    # Continuous speech recognition
│       ├── HandControls.jsx, motion.js, hands.css, atlas.css, ...
├── public/
│   ├── atlas/             # ~37 MB compressed geometry, manifests, images, attribution
│   ├── hand_landmarker.task
│   └── wasm/              # Local MediaPipe runtime
└── test/                  # Gesture, listening, and study-lab tests
```

## Testing

```sh
node --test
```

Covers the gesture state machine, continuous voice-listener behavior, study commands, micro-path integrity, and atlas quiz generation.

## Data, attribution, and licenses

- Anatomy geometry is adapted from **BodyParts3D**, © The Database Center for Life Science, licensed under **CC BY 4.0**.
- Selected supplemental meshes derive from BodyParts3D 3.0 conversions and are distributed under **CC BY-SA 2.1 Japan**.
- The F1 engine-cover artwork uses a cropped, recolored **Red Bull icon from Simple Icons**.
- Earlier releases included female reference anatomy from HuBMAP/Human Reference Atlas (CC BY 4.0); those historical assets are not part of the current release.

See [`public/atlas/ATTRIBUTION.md`](public/atlas/ATTRIBUTION.md) for full sources, modifications, and license details.

The displayed 2,248 meshes and eight system filters are curated educational groupings, not a complete anatomical classification. Anatomy, measurements, motion comparisons, and clinical examples are for education only and are not patient-specific or clinically validated.
