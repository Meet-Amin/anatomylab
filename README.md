<div align="center">

# AnatomyLab · 3D Anatomy Atlas

**Explore the body in 3D, from the full skeleton to a single neuron.**

Isolate a body system, slice through a structure, or ask the tutor to show how it works. Control the same model with a mouse, touch, hand gestures, or voice.

[Quick start](#quick-start) · [Feature showcase](#feature-showcase) · [How it works](#how-it-works)

![AnatomyLab homepage with an annotated brain and body system shortcuts](docs/screenshots/home.png)

![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r187-000000?logo=three.js&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Node 22.12+](https://img.shields.io/badge/Node-22.12%2B-5fa04e?logo=node.js&logoColor=white)
![OpenAI optional](https://img.shields.io/badge/OpenAI-optional-412991?logo=openai&logoColor=white)

</div>

## Quick start

Use Node.js **22.12+** and a browser with **WebGL 2** and **`DecompressionStream`**.

```sh
npm ci
npm run dev
```

Open **[localhost:5173](http://localhost:5173)**. The atlas, study exercises, hand tracking, and built-in tutor work without an API key.

**Try a lesson:** Open [the brain](http://localhost:5173/#brain), select **Cerebrum → Frontal lobe**, then open **Study lab → Micro → Neuron**. Follow the impulse along the axon. Switch to **Quiz** for a five-question review.

## Feature showcase

### 1. Explore the atlas

![Full-body model with body systems, structure labels, and 3D tools](docs/screenshots/atlas.png)

Open **Explore** for the full body, or browse **Library** by system, region, structure, or microscopic pathway. **My learning** collects recent structures, bookmarks, notes, and practice results on this device.

- **2,248 meshes** across **eight body systems** (muscular, skeletal, nervous, circulatory, respiratory, digestive, urinary, lymphatic), with system isolation, per-system visibility, opacity control, and layer labels.
- **Search and Library** — press `/` or `Ctrl/⌘ + K` to search 2,342 atlas entries. Use ↑ and ↓ to navigate, then Enter to open a result. Copy the URL to share a structure.
- **Clinical connections** — key structures include short notes on related conditions (e.g., stroke, tachycardia, asthma) with direct links into comparisons.
- **Simple controls** — drag to rotate, scroll/pinch to zoom, use Front/Back/Left/Right/Top/Oblique views, fullscreen, and one-click reset.

| Structure detail | Anatomy search |
| --- | --- |
| ![Brain with labels for the cerebrum, cerebellum and brainstem](docs/screenshots/brain.png) | ![Search with organ shortcuts and keyboard navigation](docs/screenshots/search.png) |

### 2. Study lab

Open **Study lab** beside **Labels**. Tutor, Motion, and Micro share the 3D viewport. Quiz switches to a focused reading layout.

| Tab | What it does |
| --- | --- |
| **Tutor** | Ask “What does this do?” about the current selection, or give commands like “Show me the brain”, “Play blood flow”, or “Quiz me”. The built-in guide reads from the atlas. Browser speech recognition may use an online service. |
| **Motion** | Play, pause, and slow down illustrative animations: heartbeat (compare **72 vs 120 bpm**), breathing, blood circulation, neural impulse, asthma, and ischemic stroke. |
| **Micro** | Follow guided micro-scale pathways — brain to DNA, heart muscle to cardiomyocyte, lungs to alveoli — with enlarged schematic diagrams. |
| **Quiz** | Choose and check each answer, read the explanation, and review missed questions at the end. Atlas quizzes use local data; topic-specific AI quizzes appear when configured. |

Lesson completion and quiz scores persist in browser storage.

| Motion · heartbeat comparison | Micro · neural pathway |
| --- | --- |
| ![Heartbeat controls for 72 and 120 bpm](docs/screenshots/study-lab.png) | ![Enlarged neuron and progress through the neural pathway](docs/screenshots/neuron.png) |

| Browse the library | Practice quiz |
| --- | --- |
| ![Anatomy library grouped by body system](docs/screenshots/library.png) | ![Five-question practice quiz](docs/screenshots/quiz.png) |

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

## How it works

- **Progressive loading:** The homepage uses a small WebP rendering from the atlas. Library browsing and search fetch the anatomical index; the geometry downloads only when entering the 3D workspace.

- **3D rendering:** The browser decompresses 16 geometry chunks and builds a searchable hierarchy. Three.js renders on demand when the view changes, skips fine geometry while orbiting large assemblies, and restores it when the camera settles.
- **Hands-free interaction:** A MediaPipe worker tracks hand landmarks. The application maps gestures to the same native controls used by a mouse or keyboard. A dwell lock prevents selecting a second structure when the view changes under the pointer.
- **Interface:** A modern anatomical folio: warm paper reading pages, a carbon-green 3D workspace, hairline rules and ochre highlights. Instrument Serif, Inter Variable and IBM Plex Mono are self-hosted. Local JSX adaptations of shadcn/ui controls use the same theme; Motion animates panels and feedback, and a Magic UI Number Ticker displays quiz scores. These transitions respect reduced-motion preferences and run independently of the WebGL scene.

### Design theme previews

The default **Folio** interface ships with three complete alternative skins. Preview them with a query parameter; no files or settings need to change.

| Theme | Preview | Direction |
| --- | --- | --- |
| **Folio** (default) | [`/?themes=1`](http://localhost:5173/?themes=1) | Warm paper reading pages, carbon-green workspace, ochre highlights, Instrument Serif |
| **Swiss Clinical** | [`/?theme=swiss`](http://localhost:5173/?theme=swiss) | Bright teaching-hospital journal: Inter display, signal red, neutral black, 2px corners |
| **Nocturne Museum** | [`/?theme=nocturne`](http://localhost:5173/?theme=nocturne) | After-hours gallery: dark umber paper, antique brass, Instrument Serif, 4px corners |
| **Blueprint** | [`/?theme=blueprint`](http://localhost:5173/?theme=blueprint) | Surgical planning sheet: vellum grid, cobalt ink, uppercase IBM Plex Mono, 2px corners |

Add `?themes=1` to any preview URL (for example `/?theme=nocturne&themes=1`) to show a floating switcher that applies each theme in place. The theme query is preserved across hash navigation, and removing it returns to Folio. Overrides live in `src/atlas/themes.css`.

## Production build

```sh
npm run build
npm start
```

The server uses `PORT` if set, otherwise `5173`. Serve over HTTPS on any device other than localhost (required for camera and microphone features).

## Optional AI configuration

Create a `.env` file in the project root:

```sh
OPENAI_API_KEY=your_key_here
```

Restart the dev server after changing `.env`. The key enables:

- `POST /api/session` — OpenAI Realtime WebRTC session negotiation for AnatomyLab voice control.
- `POST /api/study` — Responses API-backed answers and topic-specific quizzes.
- `GET /api/status` — reports whether voice is configured.

Without a key, the app still runs with local explanations, browser speech, all atlas features, and the built-in Study lab.

> **Deployment note:** the API endpoints are intended for private local demos. Add authentication, rate limiting, and access controls before exposing them publicly.

## Tech stack

| Layer | Tools |
| --- | --- |
| UI | React 19, shadcn/ui adaptations, Lucide icons, self-hosted Instrument Serif, Inter Variable and IBM Plex Mono |
| UI animation | Motion, adapted Magic UI Number Ticker |
| 3D | Three.js, custom shaders and viewer |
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
│   ├── ui/                # Shared controls, transitions and score ticker
│   ├── gestures.js        # Hand landmark recognizer and tracking overlay
│   ├── interaction.js     # Voice control and MediaPipe hand tracking
│   ├── tracker.worker.js  # MediaPipe worker
│   └── atlas/
│       ├── App.jsx        # Atlas shell, panels, tools, dialogs
│       ├── LearningPages.jsx # Home, library, study and personal learning
│       ├── editorial.css  # Paper reading pages and carbon workspace themes
│       ├── themes.css     # Swiss Clinical, Nocturne Museum and Blueprint preview skins
│       ├── fonts.css      # Self-hosted Instrument Serif and IBM Plex Mono
│       ├── StructureSearch.jsx # Ranked search and keyboard navigation
│       ├── viewer.js      # Three.js atlas viewer and shaders
│       ├── data.js        # Atlas loading and hierarchy construction
│       ├── StudyLab.jsx   # Tutor, Motion, Micro, Quiz tabs
│       ├── models.js      # Enlarged teaching diagrams and animations
│       ├── study.js       # Commands, local quiz, micro paths
│       ├── listener.js    # Continuous speech recognition
│       └── HandControls.jsx, motion.js, hands.css, atlas.css, ...
├── public/
│   ├── atlas/             # ~37 MB compressed geometry, manifests, images, attribution
│   ├── fonts/             # Self-hosted Instrument Serif and IBM Plex Mono files
│   ├── hand_landmarker.task
│   └── wasm/              # Local MediaPipe runtime
└── test/                  # Gesture, listening, and study-lab tests
```

## Testing

```sh
node --test
```

Covers the atlas gesture controls, continuous voice-listener behavior, study commands, micro-path integrity, and atlas quiz generation.

## Data, attribution, and licenses

- Anatomy geometry is adapted from **BodyParts3D**, © The Database Center for Life Science, licensed under **CC BY 4.0**.
- Selected supplemental meshes derive from BodyParts3D 3.0 conversions and are distributed under **CC BY-SA 2.1 Japan**.
- Earlier releases included female reference anatomy from HuBMAP/Human Reference Atlas (CC BY 4.0); those historical assets are not part of the current release.

See [anatomy sources and modifications](public/atlas/ATTRIBUTION.md) and [interface credits and licenses](public/THIRD_PARTY_NOTICES.md).

The displayed 2,248 meshes and eight system filters are curated educational groupings, not a complete anatomical classification. Anatomy, measurements, motion comparisons, and clinical examples are for education only and are not patient-specific or clinically validated.
