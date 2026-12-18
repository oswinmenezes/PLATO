# Plato

Plato is a desktop app for proctored assessments, built with Electron, React, Tailwind and shadcn/ui.
It checks face continuity, monitors the exam environment and uses a
full-screen exam window. All analysis runs on the device; no video or audio leaves the computer.

## Quick start

```bash
npm install          # also downloads the on-device AI models (~60 MB, one time)
npm run dev          # kiosk mode, like production
npm run dev:windowed # normal window, for UI work
```

Open the installed app and sign in with the same student email and password you use on the website.
Use **Upcoming** to register, **Ongoing** to enter a registered exam and **Attended** to review exam history.
The app keeps the session in memory until sign-out or exit. Students who use Google sign-in can still
launch a registered exam directly from the website.

For a local demo, select **Try a practice demo**, enter a name and candidate ID and select the **Demo Quiz**.

> In development builds, **Ctrl+Alt+Shift+Q** force-quits the app. Packaged builds have no such
> shortcut. The only way out is the **Exit** button.

## Connect website events

1. Apply [event questions](../PLATO_WEB_APP/supabase/migrations/20261218000100_event_questions.sql) and then [desktop attempts](../PLATO_WEB_APP/supabase/migrations/20261218000200_desktop_attempts.sql)
   after the existing web migrations. It uses the project's pg_cron extension for deadline submissions.
   The web server needs its existing Supabase public settings and server-only SUPABASE_SECRET_KEY.
2. For local development, run the website on http://localhost:3000. Run `npm run download:local`
   in this directory on Linux x64 to build the development download for the student Events page.
   Select **Download Plato** and run `sh ~/Downloads/plato-local-linux-x64.sh` once.
   The installer adds Plato Exam to your applications menu and registers `plato-exam://` links.
   Keep the local **web server** running. You do not need a desktop development server or
   a second terminal to launch an installed exam.
3. For distribution, export `PLATO_SITE_URL` pointing to the HTTPS website before running a packaging
   command. The app pins requests to this origin. Host the connected packages and configure
   `PLATO_WINDOWS_URL`, `PLATO_LINUX_URL` and/or `PLATO_MAC_URL` on the web server.
   The local archive defaults to localhost and is only suitable for same-machine testing.
4. Publish an MCQ assessment with questions in Company or Organization → Events. Choose a registration
   deadline, scheduled window and submission policy. Register a student before registration closes.
   At the scheduled start, open the event from the student dashboard and choose **Enter test**.
   Allow the browser to open Plato. The app redeems a five-minute single-use link and opens the rules in fullscreen for the registered student. No second login or manual code is needed.
5. The student reads the rules and accepts monitoring, completes system checks and enrolls their face.
   The app then starts the attempt and receives questions without the answer key. Face matching uses
   the local check-in sample. The server trusts the app to perform these checks.
6. Use **Submit** in the top bar or **Review & submit**. Early submission can be allowed immediately,
   delayed from the verified start, or disabled. The scheduled end always wins. Only answers saved
   before that deadline count. A force-quit consumes the attempt and the server grades the last save.
7. Organizers see percentages on the event page and can publish them after the event ends.
   The server receives answer choices. Camera, microphone, face samples and incident reports stay local.

## Local demo flow

1. **Sign in**: name and candidate ID.
2. **Assessments**: ongoing (open now), upcoming (with when they open) and completed/closed. Press
   **Start assessment** on an ongoing one to begin the checks below. Schedules live in
   `src/renderer/src/data/exams.ts` (`opensAt` / `closesAt`).
3. **Rules** — read the instructions and accept monitoring.
4. **System check**: camera, microphone, model loading, single display, full-screen mode, no external
   devices, face visible, nobody else in view, no phone, and a 3-second room-noise calibration. When
   every check passes it moves on by itself after 3 seconds (or press **Continue now**).
5. **Identity**: capture starts by itself once one face is steady in the oval; six samples are averaged
   into a reference. If this face already used up an attempt under *any* candidate ID, entry is
   refused. Otherwise the assessment starts after the countdown.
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

## Adding local demo assessments

Add an entry to `EXAMS` in `src/renderer/src/data/exams.ts`. The question types are `single`,
`multiple` and `text`.

## Local desktop downloads

The development website looks for installers and Mac apps in `PLATO_WEB_APP/public/downloads`. Local builds
connect to the website on the same computer at `http://localhost:3000`. The generated archives
are ignored by Git. Build after changing the desktop app so the download contains your changes.

| System | Build from the desktop directory | First launch |
| --- | --- | --- |
| Windows x64 | `npm run download:windows` | Run the installer once, then open Plato from Start. |
| macOS 13+ on Apple silicon | `npm run download:portable -- darwin-arm64` | Extract the ZIP and move Plato.app to Applications. |
| macOS 13+ on Intel | `npm run download:portable -- darwin-x64` | Extract the ZIP and move Plato.app to Applications. |
| Linux x64 | `npm run download:local` | Run `sh ~/Downloads/plato-local-linux-x64.sh` once. |

The Events button selects the local Windows installer, Linux installer or matching Mac app. Run `npm run download:portable` on Linux for both Mac apps and an optional portable Windows ZIP. The script needs Python
3.11+, curl, unzip, and rcodesign on PATH for the Mac targets. It verifies the runtime ZIPs against
the installed Electron checksums. Set `PLATO_RUNTIME_CACHE` to reuse a local cache.
Open the app to sign in or to register the website link.

These preview archives lack publisher signatures. macOS builds use ad hoc signing. For distribution,
build on the target OS with publisher signing and notarize macOS builds. Use the website's
`PLATO_MAC_URL` for a universal installer, or leave it empty and configure both
`PLATO_MAC_ARM64_URL` and `PLATO_MAC_X64_URL`. Configured release URLs take precedence over local builds.

## Packaging

```bash
npm run dist:linux   # AppImage + deb
npm run dist:win     # NSIS installer
npm run dist:mac     # dmg
```

## Limits

- Ctrl+Alt+Del, and shortcuts the Wayland compositor or OS keeps for itself, cannot be blocked by any
  app. Plato detects the resulting focus loss and pauses the exam.
- The website enforces one attempt per account and event. Device checks are client-side and do
  not establish a match to an external ID document or provide remote device attestation.
- Local demo attempts use only the local session store.
