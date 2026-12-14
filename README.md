# Smart Conveyor PLC Lab V2 — Full package

## Deploy
Upload/replace these four files in the root of your GitHub repository:
- `index.html`
- `style.css`
- `app.js`
- `README.md`

Keep GitHub Pages configured to deploy from branch `main`, folder `/ (root)`. Commit directly to `main` if this is your personal project and you do not need review branches. Wait for Pages to build, then reload the published URL (hard refresh if old files are cached).

## Controls
- **START SYSTEM**: sets run memory when no fault/E-Stop latch is present.
- **STOP SYSTEM**: normal stop, clears run request.
- **EMERGENCY STOP**: latches simulated safety fault and immediately forces outputs OFF.
- **RESET**: clears E-Stop/fault, virtual inputs, and products; stays stopped.
- **MODE**: AUTO / MANUAL.
- **ADD PRODUCT**: inserts a virtual workpiece at the beginning of BT1, up to eight products.
- AUTO sensors derive from workpiece positions. MANUAL allows virtual sensor toggles and motor jog requests. Manual requests are interlocked by RUN and safety latch.

## Model overview
The browser executes a periodic scan: sample inputs → calculate memory and outputs → update motor and conveyor simulation → refresh HMI/Ladder. Products only move while their conveyor output is ON. Transfer requires a running receiving belt and clear capacity; blocked products wait and can trigger a jam fault. Output and Ladder states are derived from the same scan model.

## Educational limitations
This is a JavaScript teaching simulation, not a certified PLC runtime or hardware safety system. Browser throttling means scan timing is not deterministic. The simplified transfer model uses virtual position and occupancy, not physical dynamics, acceleration, real sensor debounce, or a safety-rated circuit. Do not connect it to machinery or treat its E-Stop as real safety equipment.

## Acceptance test
1. Reload: STOPPED, outputs OFF, no products.
2. START: run memory and BT1 output ON.
3. ADD PRODUCT: workpiece appears and moves only when relevant output is ON.
4. STOP while moving: all output OFF and products stop.
5. E-STOP: outputs OFF, fault latched; START is rejected.
6. RESET after E-STOP: fault clears but remains STOPPED.
7. AUTO: sensor status follows workpiece position; sensor buttons disabled.
8. MANUAL: toggle L1-L3 and jog individual motors; safety latch blocks requests.
9. Switch a belt OFF / stop system: product position remains unchanged while stopped.
10. Fill receiving belt: upstream product waits at transfer point; long wait raises jam fault.
11. Compare Ladder rung coil status with Q0.0-Q0.3 output module.
12. Clear event history; verify new events still append and log remains bounded.
13. Test on mobile and desktop; check browser console for errors.
