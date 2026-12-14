/* Smart Conveyor PLC Lab V3.3
 * Deterministic educational PLC model: input sample -> logic -> output -> conveyor motion.
 * This is a browser simulation only; it is not a safety-rated PLC or hardware controller.
 */
(function (root) {
  "use strict";

  const CONFIG = Object.freeze({
    scanMs: 100,
    speed: 0.34,             // normalized belt length per second
    sensorPosition: 0.88,    // virtual sensor near the end of BT1..BT3
    transferPosition: 0.97,
    minimumGap: 0.23,
    entryGap: 0.25,
    maxProducts: 8,
    maxLogs: 160,
    jamSeconds: 10
  });

  const BELTS = Object.freeze([
    { name: "BT1 Feed", short: "BT1 · FEED" },
    { name: "BT2 Transfer A", short: "BT2 · TRANSFER A" },
    { name: "BT3 Transfer B", short: "BT3 · TRANSFER B" },
    { name: "BT4 Discharge", short: "BT4 · DISCHARGE" }
  ]);

  class ConveyorModel {
    constructor() {
      this.mode = "AUTO";
      this.speedMultiplier = 1;
      this.run = false;
      this.estop = false;
      this.fault = null;
      this.manualInputs = [false, false, false];
      this.manualMotors = [false, false, false, false];
      this.inputs = [false, false, false];
      this.outputs = [false, false, false, false];
      this.products = [];
      this.nextId = 1;
      this.scanCycles = 0;
      this.sensorEvents = 0;
      this.completed = 0;
      this.faultCount = 0;
      this.runtime = 0;
      this.logs = [];
      this.lastRungs = [];
      this._previousInputs = [false, false, false];
      this.refreshLogic();
      this.log("V3.3 PLC simulator initialized.");
    }

    get safetyLatched() {
      return this.estop || Boolean(this.fault);
    }

    setSpeedMultiplier(value) {
      const multiplier = Number(value);
      if (![0.5, 1, 1.5, 2].includes(multiplier)) return false;
      this.speedMultiplier = multiplier;
      this.log(`Simulation speed set to ${multiplier.toFixed(1)}x.`);
      return true;
    }

    log(message, type = "") {
      this.logs.unshift({ time: new Date().toLocaleTimeString("vi-VN", { hour12: false }), message, type });
      if (this.logs.length > CONFIG.maxLogs) this.logs.length = CONFIG.maxLogs;
    }

    productOnBelt(index) {
      return this.products.some(product => product.belt === index);
    }

    sampleInputs() {
      if (this.mode === "MANUAL") {
        this.inputs = this.manualInputs.slice();
      } else {
        this.inputs = [0, 1, 2].map(index =>
          this.products.some(product => product.belt === index && product.position >= CONFIG.sensorPosition)
        );
      }
    }

    calculateOutputs() {
      if (!this.run || this.safetyLatched) return [false, false, false, false];
      if (this.mode === "MANUAL") return this.manualMotors.map(Boolean);

      // Q0.1..Q0.3 seal in while their own conveyor contains a workpiece.
      // The upstream sensor starts the receiving belt; occupancy keeps it running
      // after the workpiece has left that sensor. This prevents the old V2 deadlock.
      return [
        true,
        this.inputs[0] || this.productOnBelt(1),
        this.inputs[1] || this.productOnBelt(2),
        this.inputs[2] || this.productOnBelt(3)
      ];
    }

    refreshLogic() {
      this.sampleInputs();
      this.outputs = this.calculateOutputs();
      this.lastRungs = this.buildRungs();
    }

    start() {
      if (this.safetyLatched) {
        this.log("START rejected: safety latch active. Press RESET first.", "warn");
        this.refreshLogic();
        return false;
      }
      if (this.run) return true;
      this.run = true;
      this.log("START accepted. Run memory M0.0 = ON.");
      this.refreshLogic();
      return true;
    }

    stop() {
      this.run = false;
      this.manualMotors.fill(false);
      this.log("STOP command: run memory cleared; all motor outputs OFF.");
      this.refreshLogic();
    }

    emergencyStop() {
      if (this.safetyLatched) return;
      this.estop = true;
      this.run = false;
      this.manualMotors.fill(false);
      this.faultCount += 1;
      this.outputs.fill(false);
      this.log("E-STOP activated. Safety latch set; all outputs forced OFF.", "fault");
      this.refreshLogic();
    }

    reset() {
      this.run = false;
      this.estop = false;
      this.fault = null;
      this.mode = "AUTO";
      this.manualInputs.fill(false);
      this.manualMotors.fill(false);
      this.inputs.fill(false);
      this.outputs.fill(false);
      this.products = [];
      this.nextId = 1;
      this.scanCycles = 0;
      this.sensorEvents = 0;
      this.completed = 0;
      this.faultCount = 0;
      this.runtime = 0;
      this._previousInputs = [false, false, false];
      this.log("RESET completed. Line cleared; system remains STOPPED in AUTO.");
      this.refreshLogic();
    }

    toggleMode() {
      if (this.run || this.safetyLatched) {
        this.log("MODE change rejected: STOP the system and clear safety latch first.", "warn");
        return false;
      }
      this.mode = this.mode === "AUTO" ? "MANUAL" : "AUTO";
      this.manualInputs.fill(false);
      this.manualMotors.fill(false);
      this.log(`Operating mode changed to ${this.mode}.`);
      this.refreshLogic();
      return true;
    }

    toggleSensor(index) {
      if (!Number.isInteger(index) || index < 0 || index > 2) return;
      if (this.mode !== "MANUAL" || this.safetyLatched) {
        this.log("Sensor toggle rejected: MANUAL mode is required and safety must be clear.", "warn");
        return;
      }
      this.manualInputs[index] = !this.manualInputs[index];
      this.log(`I0.${index} / L${index + 1} = ${this.manualInputs[index] ? "ON" : "OFF"}.`);
      this.refreshLogic();
    }

    toggleMotor(index) {
      if (!Number.isInteger(index) || index < 0 || index > 3) return;
      if (this.mode !== "MANUAL" || !this.run || this.safetyLatched) {
        this.log("Motor jog rejected: use MANUAL mode, START, and clear safety latch.", "warn");
        return;
      }
      this.manualMotors[index] = !this.manualMotors[index];
      this.log(`${BELTS[index].name} jog request ${this.manualMotors[index] ? "ON" : "OFF"}.`);
      this.refreshLogic();
    }

    addProduct() {
      if (this.products.length >= CONFIG.maxProducts) {
        this.log(`Line capacity reached (${CONFIG.maxProducts}). Product rejected.`, "warn");
        return false;
      }
      const entryBlocked = this.products.some(product => product.belt === 0 && product.position < CONFIG.entryGap);
      if (entryBlocked) {
        this.log("BT1 entry occupied. Wait for the previous product to move forward.", "warn");
        return false;
      }
      if (this.safetyLatched) {
        this.log("Product loading rejected while safety latch is active.", "warn");
        return false;
      }
      const product = { id: this.nextId++, belt: 0, position: 0.02, waitTime: 0 };
      this.products.push(product);
      this.log(`Product #${product.id} loaded onto BT1.`);
      this.refreshLogic();
      return true;
    }

    tripFault(message) {
      if (this.safetyLatched) return;
      this.fault = message;
      this.run = false;
      this.manualMotors.fill(false);
      this.outputs.fill(false);
      this.faultCount += 1;
      this.log(`FAULT: ${message}. Outputs inhibited; RESET required.`, "fault");
    }

    receiverHasEntrySpace(beltIndex, product) {
      return !this.products.some(other =>
        other !== product && other.belt === beltIndex && other.position < CONFIG.entryGap
      );
    }

    advanceProducts(dt) {
      // Process leading products first, so a trailing product sees the updated
      // position/belt of the product ahead and cannot overlap it.
      const ordered = this.products.slice().sort((a, b) => a.belt - b.belt || b.position - a.position);

      for (const product of ordered) {
        if (!this.products.includes(product) || !this.outputs[product.belt]) continue;

        const beltIndex = product.belt;
        const oldPosition = product.position;
        const proposed = oldPosition + CONFIG.speed * this.speedMultiplier * dt;
        const leader = this.products
          .filter(other => other !== product && other.belt === beltIndex && other.position > oldPosition)
          .sort((a, b) => a.position - b.position)[0];
        const safeLimit = leader ? leader.position - CONFIG.minimumGap : 1;
        const candidate = Math.min(proposed, safeLimit);

        // A workpiece waiting behind another one is not a transfer jam.
        if (candidate <= oldPosition + 0.0001 && safeLimit < 1) {
          product.waitTime = 0;
          continue;
        }

        if (candidate >= 1) {
          if (beltIndex === 3) {
            this.products = this.products.filter(item => item !== product);
            this.completed += 1;
            this.log(`Product #${product.id} discharged from BT4.`);
            continue;
          }

          const nextBelt = beltIndex + 1;
          if (this.outputs[nextBelt] && this.receiverHasEntrySpace(nextBelt, product)) {
            product.belt = nextBelt;
            product.position = 0.02;
            product.waitTime = 0;
            this.log(`Product #${product.id} transferred BT${beltIndex + 1} → BT${nextBelt + 1}.`);
          } else {
            product.position = Math.max(oldPosition, CONFIG.transferPosition);
            product.waitTime += dt;
            if (product.waitTime >= CONFIG.jamSeconds) {
              this.tripFault(`Product #${product.id} blocked at BT${beltIndex + 1} transfer for ${CONFIG.jamSeconds}s`);
              break;
            }
          }
        } else {
          product.position = Math.max(oldPosition, candidate);
          product.waitTime = 0;
        }
      }
    }

    scan(dt = CONFIG.scanMs / 1000) {
      const safeDt = Math.max(0, Math.min(Number(dt) || 0, 0.5));
      this.scanCycles += 1;
      this.sampleInputs();
      const sampled = this.inputs.slice();
      sampled.forEach((value, index) => {
        if (value !== this._previousInputs?.[index]) {
          this.sensorEvents += 1;
          this.log(`L${index + 1} / I0.${index} ${value ? "ON" : "OFF"}.`);
        }
      });
      this._previousInputs = sampled;
      this.outputs = this.calculateOutputs();

      if (this.run && !this.safetyLatched) {
        this.runtime += safeDt;
        this.advanceProducts(safeDt);
      }

      if (this.safetyLatched) this.outputs.fill(false);
      this.lastRungs = this.buildRungs();
    }

    buildRungs() {
      const safe = !this.safetyLatched;
      const run = this.run && safe;
      const termsForMotor = index => {
        if (this.mode === "MANUAL") {
          return [
            ["M0.0", run],
            [`JOG Q0.${index}`, this.manualMotors[index]]
          ];
        }
        if (index === 0) return [["M0.0", run], ["AUTO FEED", true]];
        return [
          ["M0.0", run],
          { or: [
            [`L${index}`, this.inputs[index - 1]],
            [`BT${index + 1} OCCUPIED`, this.productOnBelt(index)]
          ] }
        ];
      };
      const rungs = [{
        number: "01",
        terms: [["E-STOP NC", !this.estop], ["FAULT NC", !this.fault], ["RUN MEMORY", this.run]],
        coil: "M0.0",
        on: run
      }];
      for (let index = 0; index < 4; index += 1) {
        rungs.push({ number: String(index + 2).padStart(2, "0"), terms: termsForMotor(index), coil: `Q0.${index} / K${index + 1}`, on: this.outputs[index] });
      }
      return rungs;
    }

    clearLogs() {
      this.logs = [];
      this.log("Event history cleared.");
    }

    snapshot() {
      return {
        mode: this.mode,
        run: this.run,
        estop: this.estop,
        fault: this.fault,
        safetyLatched: this.safetyLatched,
        inputs: this.inputs.slice(),
        outputs: this.outputs.slice(),
        products: this.products.map(product => ({ ...product })),
        scanCycles: this.scanCycles,
        sensorEvents: this.sensorEvents,
        completed: this.completed,
        faultCount: this.faultCount,
        runtime: this.runtime,
        speedMultiplier: this.speedMultiplier
      };
    }
  }

  root.ConveyorModel = ConveyorModel;
  root.ConveyorConfig = CONFIG;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ConveyorModel, CONFIG, BELTS };
  }
  if (typeof document === "undefined") return;

  const $ = id => document.getElementById(id);
  const model = new ConveyorModel();
  let lastScan = performance.now();
  let scanTimer = 0;

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function formatRuntime(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return [hours, minutes, secs].map(value => String(value).padStart(2, "0")).join(":");
  }

  function renderLogs() {
    $("eventLog").innerHTML = model.logs.map(entry =>
      `<div class="log-entry ${entry.type}"><time>${escapeHTML(entry.time)}</time><span>${escapeHTML(entry.message)}</span></div>`
    ).join("");
  }

  function renderLadder() {
    $("ladder").innerHTML = model.lastRungs.map(rung => {
      const terms = rung.terms.map(term => {
        if (Array.isArray(term)) {
          return `<span class="contact ${term[1] ? "true" : ""}">${escapeHTML(term[0])}</span><i class="wire ${term[1] ? "true" : ""}"></i>`;
        }
        const branches = term.or.map(branch =>
          `<span class="parallel-branch"><span class="contact ${branch[1] ? "true" : ""}">${escapeHTML(branch[0])}</span><i class="wire ${branch[1] ? "true" : ""}"></i></span>`
        ).join("");
        return `<span class="parallel-wrap"><i class="parallel-rail"></i><span class="parallel-branches">${branches}</span><i class="parallel-rail"></i></span><i class="wire ${term.or.some(branch => branch[1]) ? "true" : ""}"></i>`;
      }).join("");
      return `<div class="rung"><span class="rung-no">${rung.number}</span><div class="rung-body"><i class="rail"></i>${terms}<span class="coil ${rung.on ? "true" : ""}">(${escapeHTML(rung.coil)})</span><i class="rail"></i></div><span class="rung-result ${rung.on ? "true" : ""}">${rung.on ? "TRUE" : "FALSE"}</span></div>`;
    }).join("");
  }

  function renderProducts() {
    for (let index = 0; index < 4; index += 1) {
      const layer = $(`products${index + 1}`);
      layer.innerHTML = model.products.filter(product => product.belt === index).map(product =>
        `<span class="workpiece" style="left:calc(${(product.position * 100).toFixed(2)}% - 9px)" title="Product #${product.id}"><b>${product.id}</b></span>`
      ).join("");
      $(`belt${index + 1}`).classList.toggle("running", model.outputs[index]);
      $(`beltState${index + 1}`).textContent = model.outputs[index] ? "ON" : "OFF";
      $(`beltState${index + 1}`).classList.toggle("active", model.outputs[index]);
    }
    $("productHint").textContent = `Products in line: ${model.products.length} / ${CONFIG.maxProducts}`;
    $("lineCount").textContent = String(model.products.length);
  }

  function renderOutputs() {
    const active = model.outputs.filter(Boolean).length;
    $("outputs").innerHTML = model.outputs.map((value, index) =>
      `<div class="output-row ${value ? "on" : ""}"><span class="output-led"></span><b>Q0.${index} / K${index + 1}</b><span>${BELTS[index].name}</span><small>${value ? "ON" : "OFF"}</small></div>`
    ).join("");
    $("outputCount").textContent = `${active} / 4 ON`;
    $("motorCount").textContent = String(active);
  }

  function renderInputs() {
    $("sensorNote").textContent = model.mode === "AUTO"
      ? "AUTO: cảm biến tự kích hoạt khi sản phẩm tới vùng phát hiện."
      : "MANUAL: bật/tắt từng ngõ vào ảo I0.0–I0.2 để thử tín hiệu.";
    document.querySelectorAll("[data-sensor]").forEach(button => {
      const index = Number(button.dataset.sensor);
      button.classList.toggle("active", model.inputs[index]);
      button.setAttribute("aria-pressed", String(model.inputs[index]));
      button.disabled = model.mode !== "MANUAL" || model.safetyLatched;
      const state = button.querySelector(".sensor-state");
      if (state) state.textContent = model.inputs[index] ? "ON" : "OFF";
    });
    model.inputs.forEach((value, index) => {
      $(`pointL${index + 1}`).classList.toggle("active", value);
      $(`pointL${index + 1}State`).textContent = value ? "ON" : "OFF";
    });
  }

  function renderControls() {
    const locked = model.safetyLatched;
    const state = locked ? (model.estop ? "E-STOP LATCHED" : "FAULT LATCHED") : model.run ? "PLC RUNNING" : "PLC STOPPED";
    $("headerState").textContent = state;
    $("plcLed").classList.toggle("on", model.run && !locked);
    $("plcLed").classList.toggle("fault-led", locked);
    $("systemStatus").textContent = locked ? (model.estop ? "E-STOP" : "FAULT") : model.run ? "RUNNING" : "STOPPED";
    $("systemStatus").className = locked ? "fault" : model.run ? "running" : "";
    $("statusDetail").textContent = `${model.mode} · ${locked ? (model.fault || "Safety latch active") : model.run ? "Run memory M0.0 ON" : "Awaiting operator command"}`;
    $("processPill").textContent = locked ? "FAULT" : model.run ? "RUNNING" : "STOPPED";
    $("processPill").className = `pill ${locked ? "pill-amber" : model.run ? "pill-green" : "pill-gray"}`;
    $("modeBtn").textContent = `MODE: ${model.mode}`;
    $("modeBtn").disabled = model.run || locked;
    $("speedSelect").value = String(model.speedMultiplier);
    $("startBtn").disabled = model.run || locked;
    $("stopBtn").disabled = !model.run;
    $("estopBtn").disabled = locked;
    $("resetBtn").disabled = false;
    $("addProductBtn").disabled = model.safetyLatched || model.products.length >= CONFIG.maxProducts || model.products.some(product => product.belt === 0 && product.position < CONFIG.entryGap);
  }

  function renderManualMotors() {
    const container = $("manualMotors");
    const manual = model.mode === "MANUAL";
    container.classList.toggle("visible", manual);

    // Create the controls only when entering MANUAL. Update attributes/text in-place
    // on each scan so boolean-attribute serialization cannot cause a 10 Hz rebuild.
    if (!manual) {
      if (container.childElementCount) container.replaceChildren();
      return;
    }
    if (container.querySelectorAll("[data-motor]").length !== 4) {
      container.innerHTML = model.manualMotors.map((requested, index) =>
        `<button type="button" class="manual-motor" data-motor="${index}"></button>`
      ).join("");
    }
    container.querySelectorAll("[data-motor]").forEach(button => {
      const index = Number(button.dataset.motor);
      const requested = model.manualMotors[index];
      button.classList.toggle("selected", requested);
      button.disabled = !model.run || model.safetyLatched;
      button.setAttribute("aria-pressed", String(requested));
      button.textContent = `Q0.${index} · ${BELTS[index].short}: ${requested ? "JOG ON" : "JOG OFF"}`;
    });
  }

  function renderMetrics() {
    $("cycleCount").textContent = String(model.scanCycles).padStart(5, "0");
    $("sensorCount").textContent = String(model.sensorEvents);
    $("runtime").textContent = formatRuntime(model.runtime);
    $("productCount").textContent = String(model.completed);
    $("faultCount").textContent = String(model.faultCount);
    $("modeMetric").textContent = model.mode;
  }

  function render() {
    renderControls();
    renderInputs();
    renderProducts();
    renderOutputs();
    renderMetrics();
    renderManualMotors();
    renderLadder();
    renderLogs();
  }

  $("startBtn").addEventListener("click", () => { model.start(); render(); });
  $("stopBtn").addEventListener("click", () => { model.stop(); render(); });
  $("estopBtn").addEventListener("click", () => { model.emergencyStop(); render(); });
  $("resetBtn").addEventListener("click", () => { model.reset(); render(); });
  $("modeBtn").addEventListener("click", () => { model.toggleMode(); render(); });
  $("speedSelect").addEventListener("change", event => {
    model.setSpeedMultiplier(event.target.value);
    render();
  });
  $("addProductBtn").addEventListener("click", () => { model.addProduct(); render(); });
  $("clearLog").addEventListener("click", () => { model.clearLogs(); renderLogs(); });

  document.querySelectorAll("[data-sensor]").forEach(button => {
    button.addEventListener("click", () => { model.toggleSensor(Number(button.dataset.sensor)); render(); });
  });
  $("manualMotors").addEventListener("click", event => {
    const button = event.target.closest("[data-motor]");
    if (button) {
      model.toggleMotor(Number(button.dataset.motor));
      render();
    }
  });

  // Exposed read-only snapshot + commands are useful for classroom demonstrations and smoke tests.
  root.PLC_LAB = Object.freeze({
    snapshot: () => model.snapshot(),
    start: () => { const result = model.start(); render(); return result; },
    stop: () => { model.stop(); render(); },
    reset: () => { model.reset(); render(); },
    emergencyStop: () => { model.emergencyStop(); render(); },
    toggleMode: () => { const result = model.toggleMode(); render(); return result; },
    setSpeed: value => { const result = model.setSpeedMultiplier(value); render(); return result; },
    addProduct: () => { const result = model.addProduct(); render(); return result; },
    scan: dt => { model.scan(dt); render(); },
    clearLogs: () => { model.clearLogs(); renderLogs(); }
  });

  render();
  scanTimer = root.setInterval(() => {
    const now = performance.now();
    const dt = Math.min(Math.max((now - lastScan) / 1000, 0), 0.5);
    lastScan = now;
    model.scan(dt);
    render();
  }, CONFIG.scanMs);
  root.addEventListener("beforeunload", () => root.clearInterval(scanTimer), { once: true });
})(globalThis);
