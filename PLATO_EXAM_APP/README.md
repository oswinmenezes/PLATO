# Plato

Plato is a desktop app for proctored assessments, built with Electron, React, Tailwind and shadcn/ui.
It verifies who the candidate is, watches the exam environment, and locks the computer into a
full-screen exam window. All analysis runs on the device; no video or audio leaves the computer.

## Quick start

```bash
npm install          # also downloads the on-device AI models (~60 MB, one time)
npm run dev          # kiosk mode, like production
npm run dev:windowed # normal window, for UI work
```

Sign in with any name and candidate ID, then pick an assessment from the dashboard (the 5-question
**Demo Quiz** is always open).

> In development builds, **Ctrl+Alt+Shift+Q** force-quits the app. Packaged builds have no such
> shortcut. The only way out is the **Exit** button.

## Candidate flow

1. **Sign in**: name and candidate ID.
2. **Assessments**: ongoing (open now), upcoming (with when they open) and completed/closed. Press
   **Start assessment** on an ongoing one to begin the checks below. Schedules live in
   `src/renderer/src/data/exams.ts` (`opensAt` / `closesAt`).
3. **System check**: camera, microphone, model loading, single display, full-screen mode, no external
   devices, face visible, nobody else in view, no phone, and a 3-second room-noise calibration. When
   every check passes it moves on by itself after 3 seconds (or press **Continue now**).
4. **Identity**: capture starts by itself once one face is steady in the oval; six samples are averaged
   into a reference. If this face already used up an attempt under *any* candidate ID, entry is
   refused. Otherwise it moves on to the rules after 3 seconds.
5. **Rules**: the candidate must accept them; the attempt is recorded the moment it starts.
6. **Assessment**: questions with **Previous / Next**, **Mark for review**, a navigator, timer and live
   proctoring panel. **Review & submit** (sidebar, or Next on the last question) lists every question by
   status with filters, then **Submit assessment**. **Leave exam** ends the attempt early and shows the result.
7. **Result**: score plus an integrity report with a camera snapshot for every incident.

## Proctoring rules

| Detection | Model / method | What happens |
|---|---|---|
| Face left the frame (>5 s, or >15 s while the body detector still sees the candidate seated, e.g. looking down) | TinyFaceDetector + D-FINE body box | Exam pauses, resumes on its own when the face is back |
| Another person in view | a second face, or a second body from D-FINE (seen from behind, side-on or partly out of frame) in two scans in a row | Exam pauses until only the candidate is visible |
| Phone or device | D-FINE-S detector (ONNX Runtime on WebGPU, CPU fallback, in a Web Worker), about 2 scans a second; 2 of 3 scans, or one at ≥ 80 % | Exam pauses until it is gone |
| External device | Main process scans USB ports, display connectors, card readers, Thunderbolt and connected Bluetooth every 2 s | Exam pauses until it is unplugged (keyboard, mouse and webcam are allowed) |
| Different person (identity) | FaceRecognitionNet, 128-d descriptor, checked every 1.5 s, only while the face is frontal; 4 mismatches in a row | Exam pauses until the registered candidate is back |
| Voice | Web Audio: speech louder than **-20 dB** (speech-band ratio + spectral flatness) for most of a second | Exam pauses; **Resume** unlocks after 3 s of silence |
| Sustained noise | Any sound louder than **-20 dB** for most of a second | Same as voice |
| Looking away (>8 s) | Head pose from 68 facial landmarks vs. enrollment baseline | Warning banner + logged |
| Window focus lost / Alt-Tab | Electron `blur` + `visibilitychange` | Exam pauses until acknowledged |
| Extra display connected | Electron `screen` events | Exam pauses (packaged builds) |
| Restricted shortcut | `before-input-event` + global shortcuts | Blocked + logged |

Every incident is logged with a timestamp, how long it lasted, and a snapshot. The timer keeps running
while the exam is paused. Thresholds can be tuned per assessment in `src/renderer/src/data/exams.ts`
(`proctoring`):

- `voiceThresholdDb` (default `-20`): speech louder than this pauses the exam. 0 dB is the loudest a
  microphone can report; quieter speech is ignored. Lower it (e.g. `-35`) to catch normal talking.
- `noiseThresholdDb` (default `-20`): any other sustained sound louder than this pauses the exam. The
  system check requires the room to be at least 6 dB quieter than the lower of the two.
- `phoneConfidence` (default `0.5`): lower values catch more angles but more look-alikes.
- `personConfidence` (default `0.5`): how sure the body detector must be before a second person counts.
- `allowedDeviceKinds` (default `['input', 'camera']`): external devices that may stay plugged in.
  Other kinds are `phone`, `storage`, `display`, `network`, `audio`, `wireless` and `other`.

### Phone detection accuracy

Tested on 33 photos with phones and 36 without (including TV remotes, wallets and calculators):

| Detector | Phones caught | False alarms |
|---|---|---|
| COCO-SSD (first version) | 12 / 33 | 1 |
| EfficientDet-Lite2 ensemble (second version) | 21 / 33 | 7 |
| **D-FINE-S (current, at 50 %)** | **29 / 33** | **5, all remotes or calculators** |

D-FINE-S catches front, back and side views, tilted phones, phones in a hand, at the ear and lying on a
desk. Its only false alarms in the test were TV remotes and calculators, which the rules ban anyway;
faces, hands, pens and keyboards stayed below 10 %. Missed: an extreme close-up of a camera lens, a
tiny phone at a distance, and a phone lying flat at the far edge of a desk. A scan takes about 110 ms
on the GPU (about 250 ms on the CPU fallback).

The model is [D-FINE-S](https://huggingface.co/onnx-community/dfine_s_obj2coco-ONNX) (Apache-2.0),
run with ONNX Runtime Web (MIT). The same pass also finds people (`src/renderer/src/proctor/scene.ts`).

### People without a visible face

Tested on 21 webcam-style frames with a second person behind the candidate facing away (left, right,
half out of frame, small in the distance) and 9 frames with the candidate alone:

| Detector | Second person caught | False extra person |
|---|---|---|
| COCO-SSD `person` ≥ 60 % (previous) | 11 / 21 | 0 (but 3–4 phantom people on single-person street photos) |
| **D-FINE ≥ 50 % (current)** | **18 / 21** | **0** (highest stray score 39 %, a hand holding a phone) |

Missed: a bare back at the side of the frame, and a person mostly cut off by the frame edge.

### External devices

The main process (`src/main/devices.ts`) lists what is attached to the computer's external ports and
the renderer pauses the exam for anything not in `allowedDeviceKinds`:

- **USB**: storage, phones (MTP/PTP/ADB, iPhone), USB network adapters and tethering, headsets,
  wireless adapters and unknown devices. Built-in hardware (the laptop's camera, Bluetooth radio) is
  ignored: Linux reports which ports are wired internally.
- **Display connectors**: a cable in HDMI/DisplayPort/USB-C counts even if the screen is mirrored.
- **Memory cards**, discs in an optical drive, **Thunderbolt** docks.
- **Bluetooth**: connected headphones, phones and other devices (keyboards and mice are allowed).

Linux is fully supported. On Windows and macOS the scan covers USB storage, phones and USB network
adapters; it has not been tested on those systems yet.

## Lockdown

- Kiosk, full-screen, always-on-top, frameless window; close, minimise and leave-fullscreen are all
  undone at once. Wayland desktops (Hyprland, GNOME, KDE) can ignore the first full-screen request, so
  Plato re-applies it after the window appears and every 1.5 s, and the system check will not pass
  until the window is really full screen (so panels and bars cannot cover the exam).
- Reload, devtools, zoom, print, new window, Alt+F4, Super-key and function-key shortcuts are blocked.
- Copy, paste, the context menu and drag-and-drop are disabled.
- Screen capture of the window is blocked on Windows and macOS (`setContentProtection`).
- The display is kept awake during the exam.
- **Exit** (top right) asks for confirmation. During an assessment, exiting submits the answers as they
  are and permanently ends the attempt. The same candidate ID, or the same face, cannot rejoin. An
  attempt cut short by a crash or a killed process is also treated as final.

Attempt records live in a tamper-evident (HMAC-signed) file in the app's data folder
(`~/.config/Plato/sessions.json` on Linux). Results are saved as JSON in `…/Plato/results/`.

To let candidates retake an assessment on this machine (admin only):

```bash
npm run reset-sessions
```

## Adding assessments

Add an entry to `EXAMS` in `src/renderer/src/data/exams.ts`. The question types are `single`,
`multiple` and `text`.

## Packaging

```bash
npm run dist:linux   # AppImage + deb
npm run dist:win     # NSIS installer
npm run dist:mac     # dmg
```

## Limits

- Ctrl+Alt+Del, and shortcuts the Wayland compositor or OS keeps for itself, cannot be blocked by any
  app. Plato detects the resulting focus loss and pauses the exam.
- Attempt records are stored locally. A determined user with admin rights could delete them. For
  high-stakes use, send `startSession` / `endSession` to a server.
