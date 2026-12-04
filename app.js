var dbBindingReady = false;
let audioContext;
let masterGain;
let reverbNode;
let reverbWetGain;
let dryGain;
let delayNode;
let delayFeedbackGain;
let delayWetGain;
let delayDryGain;
// Living Environment Systems
let livingTexturesEnabled = true;
let currentResonanceSource = "synth";
let currentEngine = currentResonanceSource; // temporary compatibility bridge
// Prepared before keyboard initialization so the optional Binding hook is safe.
var dbHeldLayers = new Map();
// Dream Binder — FM Resonance State
let currentFmAmount = 0;
// Dream Binder — FM Ratio State
let currentFmRatio = 3.5;
// Dream Binder — FM Attack State
let currentFmAttack = 0.01;
// Dream Binder — FM Decay State
let currentFmDecay = 0.8;
// Dream Binder — FM Sustain State
let currentFmSustain = 0.0;
// Dream Binder — FM Release State
let currentFmRelease = 0.3;

// ========================================
// DREAM BINDER — FM AMOUNT LIVE CONTROL
// ========================================

document.getElementById("fmAmount")?.addEventListener("input", (event) => {

    currentFmAmount = Number(event.target.value);

    const fmAmountDisplay = document.getElementById("fmAmountValue");

    if (fmAmountDisplay) {
        fmAmountDisplay.textContent = `${currentFmAmount}%`;
    }

    updateActiveSynthFM("amount");
});

// ========================================
// DREAM BINDER — FM RATIO LIVE CONTROL
// ========================================

document.getElementById("fmRatio")?.addEventListener("input", (event) => {

    currentFmRatio = Number(event.target.value);

    const fmRatioDisplay = document.getElementById("fmRatioValue");

    if (fmRatioDisplay) {
        fmRatioDisplay.textContent = currentFmRatio.toFixed(1);
    }

    updateActiveSynthFM("ratio");
});

// ========================================
// DREAM BINDER — FM ATTACK LIVE CONTROL
// ========================================

document.getElementById("fmAttack")?.addEventListener("input", (event) => {

    currentFmAttack = Number(event.target.value);

    const fmAttackDisplay = document.getElementById("fmAttackValue");

    if (fmAttackDisplay) {
        fmAttackDisplay.textContent = `${currentFmAttack.toFixed(2)} s`;
    }

    updateActiveSynthFM("attack");
});

// ========================================
// DREAM BINDER — FM DECAY LIVE CONTROL
// ========================================

document.getElementById("fmDecay")?.addEventListener("input", (event) => {

    currentFmDecay = Number(event.target.value);

    const fmDecayDisplay = document.getElementById("fmDecayValue");

    if (fmDecayDisplay) {
        fmDecayDisplay.textContent = `${currentFmDecay.toFixed(2)} s`;
    }

    updateActiveSynthFM("decay");
});

// ========================================
// DREAM BINDER — FM SUSTAIN LIVE CONTROL
// ========================================

document.getElementById("fmSustain")?.addEventListener("input", (event) => {

    currentFmSustain = Number(event.target.value);

    const fmSustainDisplay = document.getElementById("fmSustainValue");

    if (fmSustainDisplay) {
        fmSustainDisplay.textContent = `${Math.round(currentFmSustain * 100)}%`;
    }

    updateActiveSynthFM("sustain");
});

// ========================================
// DREAM BINDER — FM RELEASE LIVE CONTROL
// ========================================

document.getElementById("fmRelease")?.addEventListener("input", (event) => {

    currentFmRelease = Number(event.target.value);

    const fmReleaseDisplay = document.getElementById("fmReleaseValue");

    if (fmReleaseDisplay) {
        fmReleaseDisplay.textContent = `${currentFmRelease.toFixed(2)} s`;
    }

    updateActiveSynthFM("release");
});

// ========================================
// DREAM BINDER — RESONANT FIELD (COHERENCE + DECOHERENCE)
// Independent live controls. 0 / 0 is a strict dry bypass.
// The current implementation affects Synth voices only; locked Piano and
// Choir voices and their own processing chains remain untouched.
// ========================================
let currentCoherence = 0;
let currentDecoherence = 0;
const coherenceSlider = document.getElementById("coherence");
const coherenceValue = document.getElementById("coherenceValue");
const decoherenceSlider = document.getElementById("decoherence");
const decoherenceValue = document.getElementById("decoherenceValue");

function clampResonantValue(value) {
    return Math.max(0, Math.min(100, Number(value) || 0));
}

function updateResonantFieldDisplay() {
    if (coherenceValue) coherenceValue.textContent = `${currentCoherence}%`;
    if (decoherenceValue) decoherenceValue.textContent = `${currentDecoherence}%`;
}

if (coherenceSlider) {
    currentCoherence = clampResonantValue(coherenceSlider.value);
    coherenceSlider.addEventListener("input", () => {
        currentCoherence = clampResonantValue(coherenceSlider.value);
        updateResonantFieldDisplay();
        updateActiveResonantFields();
    });
}

if (decoherenceSlider) {
    currentDecoherence = clampResonantValue(decoherenceSlider.value);
    decoherenceSlider.addEventListener("input", () => {
        currentDecoherence = clampResonantValue(decoherenceSlider.value);
        updateResonantFieldDisplay();
        updateActiveResonantFields();
    });
}
updateResonantFieldDisplay();

// ========================================
// DREAM BINDER — SHARED RESONANCE CLOCK
// One low-frequency reference oscillator is shared across all Synth notes.
// Harmonic, modulation and spatial systems use its same phase. No polling,
// requestAnimationFrame, JavaScript timers or separate coherence clocks.
// ========================================
const coherenceClock = {
    originSeconds: null,
    cyclesPerSecond: 0.42, // Audible shared movement, ~2.4-second cycle.
    oscillator: null,
    getSnapshot(ctx = audioContext) {
        if (!ctx || this.originSeconds === null) return null;
        const elapsedSeconds = Math.max(0, ctx.currentTime - this.originSeconds);
        const cycles = elapsedSeconds * this.cyclesPerSecond;
        return {
            elapsedSeconds,
            phase: (cycles % 1) * Math.PI * 2,
            cyclePosition: cycles % 1,
            coherence: currentCoherence / 100,
            decoherence: currentDecoherence / 100
        };
    }
};

function initializeCoherenceClock(ctx) {
    if (coherenceClock.oscillator) return;
    coherenceClock.originSeconds = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = coherenceClock.cyclesPerSecond;
    oscillator.start(coherenceClock.originSeconds);
    coherenceClock.oscillator = oscillator;
}

// ========================================
// DREAM BINDER — THREE-DIMENSION RESONANT FIELD
// Two gentle, pitch-tracked peaking bands act as Resonance Rings I and II.
// Their evolving gains make harmonic motion audible without replacing the
// existing timbre engine, waveform blend, FM or Presence processing.
// The same coherence source also coordinates motion and stereo movement.
// Decoherence adds its own per-voice, non-phase-locked movements; both
// sliders can be high simultaneously without cancelling each other.
// ========================================
// Release 05: dormant sources keep their live-control graph but do not render
// until needed. Once started they retain phase for the lifetime of the voice.
const dbStartedSynthSources = new WeakSet();
function dbStartSynthSource(source) {
    if (!source || dbStartedSynthSources.has(source)) return;
    source.start(); dbStartedSynthSources.add(source);
}
function dbStopSynthSource(source, when) {
    if (source && dbStartedSynthSources.has(source)) {
        try { source.stop(when); } catch (_) {}
    }
}
function createSynthResonantField(ctx, frequency, input, output, stereoPanner, filter) {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const ringOne = ctx.createBiquadFilter();
    const ringTwo = ctx.createBiquadFilter();
    const fieldMotion = ctx.createGain();

    ringOne.type = "peaking";
    ringTwo.type = "peaking";
    ringOne.frequency.value = Math.min(8000, frequency * 2.04);
    ringTwo.frequency.value = Math.min(10000, frequency * 4.08);
    ringOne.Q.value = 5.5;
    ringTwo.Q.value = 6.0;
    ringOne.gain.value = 0;
    ringTwo.gain.value = 0;
    fieldMotion.gain.value = 1;
    // Start both paths at the requested mix to avoid a note-on wet spike.
    const initialMix = 0.88 * Math.max(currentCoherence, currentDecoherence) / 100;
    dry.gain.value = 1 - initialMix;
    wet.gain.value = initialMix;

    // Dry output is byte-path equivalent to the prior unity-gain field.
    // At the neutral 0/0 defaults, the wet route is muted completely.
    input.connect(dry);
    dry.connect(output);
    input.connect(ringOne);
    ringOne.connect(ringTwo);
    ringTwo.connect(fieldMotion);
    fieldMotion.connect(wet);
    wet.connect(output);

    // Coherence: a single oscillator provides phase-locked movement to
    // harmonic bands, field motion and stereo pan across every Synth note.
    const sharedHarmonicOne = ctx.createGain();
    const sharedHarmonicTwo = ctx.createGain();
    const sharedMotion = ctx.createGain();
    const sharedPan = ctx.createGain();
    const sharedFilter = ctx.createGain();
    const clock = coherenceClock.oscillator;
    for (const modulatorGain of [
        sharedHarmonicOne, sharedHarmonicTwo, sharedMotion,
        sharedPan, sharedFilter
    ]) modulatorGain.gain.value = 0;
    clock.connect(sharedHarmonicOne);
    clock.connect(sharedHarmonicTwo);
    clock.connect(sharedMotion);
    clock.connect(sharedPan);
    clock.connect(sharedFilter);
    sharedHarmonicOne.connect(ringOne.gain);
    sharedHarmonicTwo.connect(ringTwo.gain);
    sharedMotion.connect(fieldMotion.gain);
    sharedPan.connect(stereoPanner.pan);
    sharedFilter.connect(filter.frequency);

    // Decoherence: two independent, low-frequency oscillators per voice.
    // Separate rate relationships create divergence, NOT white noise or
    // a mirror image of Coherence. Their outputs remain silent at 0%.
    const wanderOne = ctx.createOscillator();
    const wanderTwo = ctx.createOscillator();
    wanderOne.type = "sine";
    wanderTwo.type = "triangle";
    wanderOne.frequency.value = 0.55 + Math.random() * 0.35;
    wanderTwo.frequency.value = 0.85 + Math.random() * 0.55;
    const independentRingOne = ctx.createGain();
    const independentRingTwo = ctx.createGain();
    const independentMotion = ctx.createGain();
    const independentPan = ctx.createGain();
    const independentFilter = ctx.createGain();
    const independentRingFrequency = ctx.createGain();
    for (const modulatorGain of [
        independentRingOne, independentRingTwo, independentMotion,
        independentPan, independentFilter, independentRingFrequency
    ]) modulatorGain.gain.value = 0;
    wanderOne.connect(independentRingOne);
    wanderOne.connect(independentMotion);
    wanderOne.connect(independentFilter);
    wanderTwo.connect(independentRingTwo);
    wanderTwo.connect(independentPan);
    wanderTwo.connect(independentRingFrequency);
    independentRingOne.connect(ringOne.gain);
    independentRingTwo.connect(ringTwo.gain);
    independentMotion.connect(fieldMotion.gain);
    independentPan.connect(stereoPanner.pan);
    independentFilter.connect(filter.frequency);
    independentRingFrequency.connect(ringTwo.frequency);
    // Independent motion starts only when Decoherence becomes audible.

    const modulationGains = [
        sharedHarmonicOne, sharedHarmonicTwo, sharedMotion,
        sharedPan, sharedFilter, independentRingOne, independentRingTwo,
        independentMotion, independentPan, independentFilter,
        independentRingFrequency
    ];
    let stopped = false;
    const voice = {
        update() {
            if (stopped) return;
            const coherence = currentCoherence / 100;
            const decoherence = currentDecoherence / 100;
            if (decoherence > 0) { dbStartSynthSource(wanderOne); dbStartSynthSource(wanderTwo); }
            const now = ctx.currentTime;
            const stereoWidth = getValue(stereoWidthSlider, 0) / 100;
            // Equal-valued dry/wet crossfade maintains baseline level; the
            // two independent field amounts determine the wet participation.
            const mix = 0.88 * Math.max(coherence, decoherence);
            dry.gain.setTargetAtTime(1 - mix, now, 0.035);
            wet.gain.setTargetAtTime(mix, now, 0.035);
            // Coherence organizes; it does not adjust Presence or detune.
            ringOne.gain.setTargetAtTime(11.0 * coherence, now, 0.025);
            ringTwo.gain.setTargetAtTime(-8.0 * coherence, now, 0.025);
            sharedHarmonicOne.gain.setTargetAtTime(7.0 * coherence, now, 0.025);
            sharedHarmonicTwo.gain.setTargetAtTime(-6.0 * coherence, now, 0.025);
            sharedMotion.gain.setTargetAtTime(0.13 * coherence, now, 0.025);
            sharedPan.gain.setTargetAtTime(0.32 * coherence * (0.45 + 0.55 * stereoWidth), now, 0.025);
            sharedFilter.gain.setTargetAtTime(150 * coherence, now, 0.025);
            // Independent harmonic instability, movement and spatial drift.
            independentRingOne.gain.setTargetAtTime(15.0 * decoherence, now, 0.025);
            independentRingTwo.gain.setTargetAtTime(13.0 * decoherence, now, 0.025);
            independentMotion.gain.setTargetAtTime(0.19 * decoherence, now, 0.025);
            independentPan.gain.setTargetAtTime(0.38 * decoherence * (0.45 + 0.55 * stereoWidth), now, 0.025);
            independentFilter.gain.setTargetAtTime(240 * decoherence, now, 0.025);
            independentRingFrequency.gain.setTargetAtTime(Math.min(480, frequency * 0.9) * decoherence, now, 0.025);
        },
        shorten(delaySeconds) {
            if (!stopped) return;
            const when=ctx.currentTime+Math.max(0,delaySeconds);
            for (const osc of [wanderOne,wanderTwo]) dbStopSynthSource(osc,when);
        },
        dispose() {
            for(const node of modulationGains){try{node.disconnect();}catch(_){}try{clock.disconnect(node);}catch(_){}}
            for(const node of [wanderOne,wanderTwo,dry,wet,ringOne,ringTwo,fieldMotion])try{node.disconnect();}catch(_){}
        },
        stop(delaySeconds) {
            if (stopped) return;
            stopped = true;
            const releaseAt = ctx.currentTime + Math.max(0, delaySeconds);
            for (const oscillator of [wanderOne, wanderTwo]) {
                dbStopSynthSource(oscillator, releaseAt);
            }
            // Parent oscillator's audio-time onended callback disposes the graph.
            // Wall-clock timers could disconnect the field before an audio tail finishes.
        }
    };
    voice.update();
    return voice;
}

function updateActiveResonantFields() {
    if (!audioContext) return;
    activeNotes.forEach((note) => {
        if (note.resonantField) note.resonantField.update();
    });
}


// ================================================================
// DREAM BINDER — POLYNOMIAL RINGS + KRULL DIMENSION (SYNTH ONLY)
// ================================================================
// Mathematical model: A_d = R[x1, ..., xd] for d = 0..3, where
// R is the real coefficient field, hence Krull dimension(A_d) = d.
// Each indeterminate receives a real oscillator signal:
//   x1 = oscillator A; x2 = oscillator B; x3 = sub oscillator.
// Polynomial degree bounds the highest order audio product.
// This is an artistic evaluation of a genuine multivariate polynomial,
// not a real-time computation of prime ideals / Krull dimension.
//
// d=0 selects R (constant polynomials). That setting has no audio wet
// path and is an intentional neutral bypass.
// Existing presets lack these fields; they load with ringEnabled=false.
// The new DSP graph is allocated ONLY when enabled, nonzero & d > 0.
// Piano, Choir, existing oscillator dry paths and other DSP are unchanged.
// ================================================================
const polynomialRingUI = {
    enabled: document.getElementById("polynomialRingEnabled"),
    amount: document.getElementById("polynomialRingAmount"),
    amountValue: document.getElementById("polynomialRingAmountValue"),
    degree: document.getElementById("polynomialRingDegree"),
    degreeValue: document.getElementById("polynomialRingDegreeValue"),
    character: document.getElementById("polynomialRingCharacter"),
    dimension: document.getElementById("krullDimension"),
    dimensionValue: document.getElementById("krullDimensionValue"),
    status: document.getElementById("polynomialRingStatus")
};

const polynomialRingState = {
    enabled: false,
    amount: 35,
    degree: 3,
    character: "hybrid",
    dimension: 1
};

function boundPolynomialNumber(value, low, high, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;
}

function setPolynomialRingState(values = {}) {
    polynomialRingState.enabled = values.enabled === true;
    polynomialRingState.amount = boundPolynomialNumber(values.amount, 0, 100, 35);
    polynomialRingState.degree = Math.round(boundPolynomialNumber(values.degree, 2, 6, 3));
    polynomialRingState.dimension = Math.round(boundPolynomialNumber(values.dimension, 0, 3, 1));
    polynomialRingState.character = ["even", "odd", "hybrid"].includes(values.character)
        ? values.character : "hybrid";
    // There is no non-linear odd polynomial of degree <= 2.
    if (polynomialRingState.character === "odd" && polynomialRingState.degree < 3) {
        polynomialRingState.degree = 3;
    }
    syncPolynomialRingUI();
    updateActivePolynomialRings();
}

function polynomialRingIsActive() {
    return polynomialRingState.enabled &&
        polynomialRingState.amount > 0 &&
        polynomialRingState.dimension > 0;
}

function syncPolynomialRingUI() {
    const s = polynomialRingState;
    if (polynomialRingUI.enabled) polynomialRingUI.enabled.checked = s.enabled;
    if (polynomialRingUI.amount) polynomialRingUI.amount.value = s.amount;
    if (polynomialRingUI.amountValue) polynomialRingUI.amountValue.textContent = `${Math.round(s.amount)}%`;
    if (polynomialRingUI.degree) polynomialRingUI.degree.value = s.degree;
    if (polynomialRingUI.degreeValue) polynomialRingUI.degreeValue.textContent = `${s.degree}`;
    if (polynomialRingUI.character) polynomialRingUI.character.value = s.character;
    if (polynomialRingUI.dimension) polynomialRingUI.dimension.value = s.dimension;
    if (polynomialRingUI.dimensionValue) polynomialRingUI.dimensionValue.textContent = `dim ${s.dimension}`;
    if (polynomialRingUI.status) polynomialRingUI.status.textContent =
        s.enabled && s.dimension === 0 ? "Dimension 0 is the real coefficient field: no harmonic transformation." :
        !s.enabled ? "Bypassed — original Synth sound preserved." :
        s.amount === 0 ? "Amount is zero — original Synth sound preserved." :
        `Active · degree ${s.degree} · dimension ${s.dimension} · ${s.character} harmonics`;
}

// Chebyshev polynomials T_n are ordinary real-coefficient polynomials.
// A sine source makes T2, T3, ... produce strongly identifiable harmonics.
// The curve is bounded; 4x oversampling reduces (but cannot eliminate)
// non-linear aliasing for high-frequency and non-sine source waveforms.
function buildPolynomialChebyshevCurve(degree, character) {
    const curve = new Float32Array(2049);
    const coefficients = {2: 1.0, 3: 0.82, 4: 0.60, 5: 0.42, 6: 0.30};
    let weightSum = 0;
    for (let n = 2; n <= degree; n++) {
        if (character === "even" && n % 2 !== 0) continue;
        if (character === "odd" && n % 2 === 0) continue;
        weightSum += coefficients[n];
    }
    if (weightSum === 0) weightSum = 1;

    for (let i = 0; i < curve.length; i++) {
        const x = 2 * i / (curve.length - 1) - 1;
        let t0 = 1;  // T0(x)
        let t1 = x;  // T1(x)
        let total = 0;
        for (let n = 2; n <= degree; n++) {
            const tn = 2 * x * t1 - t0;
            if (character === "hybrid" ||
                (character === "even" && n % 2 === 0) ||
                (character === "odd" && n % 2 !== 0)) {
                total += coefficients[n] * tn;
            }
            t0 = t1;
            t1 = tn;
        }
        curve[i] = Math.max(-1, Math.min(1, total / weightSum));
    }
    return curve;
}

// A separate low-CPU audio graph adds polynomial terms to the pre-filter
// oscillator mix. It NEVER reroutes the established dry oscillator output.
function createPolynomialRingVoice(ctx, oscA, oscB, subOsc, destinationFilter) {
    const s = polynomialRingState;
    const shapers = [ctx.createWaveShaper(), ctx.createWaveShaper()];
    const shapeGains = [ctx.createGain(), ctx.createGain()];
    const unaryLevel = ctx.createGain();
    const productAB = ctx.createGain();           // x1*x2, total degree 2
    const productABLevel = ctx.createGain();
    const productASub = ctx.createGain();         // x1*x3, total degree 2
    const productASubLevel = ctx.createGain();
    const productABSub = ctx.createGain();        // x1*x2*x3, degree 3
    const productABSubLevel = ctx.createGain();
    const sum = ctx.createGain();
    const removeDC = ctx.createBiquadFilter();
    const tameHighs = ctx.createBiquadFilter();
    const wetLevel = ctx.createGain();

    const curve = buildPolynomialChebyshevCurve(s.degree, s.character);
    shapers.forEach((shaper) => {
        shaper.curve = curve.slice();
        shaper.oversample = "4x";
    });
    shapeGains[0].gain.value = 1;
    shapeGains[1].gain.value = 0;
    unaryLevel.gain.value = 0.80;
    productAB.gain.value = 0;
    productASub.gain.value = 0;
    productABSub.gain.value = 0;
    productABLevel.gain.value = 0;
    productASubLevel.gain.value = 0;
    productABSubLevel.gain.value = 0;
    wetLevel.gain.value = 0; // click-free note-on, strictly neutral when bypassed

    // Unary polynomial contribution of oscillator A.
    for (let i = 0; i < 2; i++) {
        oscA.connect(shapers[i]);
        shapers[i].connect(shapeGains[i]);
        shapeGains[i].connect(unaryLevel);
    }
    unaryLevel.connect(sum);

    // Audio-rate GainNode modulation implements multivariate monomials.
    // Oscillator B / sub are variables, NOT separate MIDI notes.
    oscA.connect(productAB);
    oscB.connect(productAB.gain);
    productAB.connect(productABLevel);
    productABLevel.connect(sum);

    oscA.connect(productASub);
    subOsc.connect(productASub.gain);
    productASub.connect(productASubLevel);
    productASubLevel.connect(sum);

    productAB.connect(productABSub);
    subOsc.connect(productABSub.gain);
    productABSub.connect(productABSubLevel);
    productABSubLevel.connect(sum);

    removeDC.type = "highpass";
    removeDC.frequency.value = 25;
    removeDC.Q.value = 0.707;
    tameHighs.type = "lowpass";
    tameHighs.frequency.value = Math.min(11000, 0.44 * ctx.sampleRate);
    tameHighs.Q.value = 0.707;
    sum.connect(removeDC);
    removeDC.connect(tameHighs);
    tameHighs.connect(wetLevel);
    wetLevel.connect(destinationFilter);

    const ownedNodes = [
        ...shapers, ...shapeGains, unaryLevel,
        productAB, productABLevel, productASub, productASubLevel,
        productABSub, productABSubLevel, sum, removeDC, tameHighs, wetLevel
    ];
    let activeShape = 0;
    let currentShapeKey = `${s.degree}:${s.character}`;
    let retirementTimer = null;
    let disposed = false;
    let stopping = false;

    function dispose() {
        if (disposed) return;
        disposed = true;
        if (retirementTimer) clearTimeout(retirementTimer);
        // Disconnect only these outgoing taps, keeping ordinary Synth audio.
        for (const [source, target] of [
            [oscA, shapers[0]], [oscA, shapers[1]],
            [oscA, productAB], [oscA, productASub],
            [oscB, productAB.gain],
            [subOsc, productASub.gain], [subOsc, productABSub.gain]
        ]) {
            try { source.disconnect(target); } catch (error) { /* already disconnected */ }
        }
        ownedNodes.forEach(node => {
            try { node.disconnect(); } catch (error) { /* safe cleanup */ }
        });
    }

    const voice = {
        get disposed() { return disposed; },
        update() {
            if (stopping || disposed) return;
            const now = ctx.currentTime;
            const active = polynomialRingIsActive();
            const d = polynomialRingState.dimension;
            const degree = polynomialRingState.degree;
            const shapeKey = `${degree}:${polynomialRingState.character}`;
            if (shapeKey !== currentShapeKey && active) {
                const nextShape = 1 - activeShape;
                shapers[nextShape].curve = buildPolynomialChebyshevCurve(
                    degree, polynomialRingState.character
                );
                shapeGains[nextShape].gain.cancelScheduledValues(now);
                shapeGains[activeShape].gain.cancelScheduledValues(now);
                shapeGains[nextShape].gain.setTargetAtTime(1, now, 0.014);
                shapeGains[activeShape].gain.setTargetAtTime(0, now, 0.014);
                activeShape = nextShape;
                currentShapeKey = shapeKey;
            }
            // Each higher dimension introduces at least one new variable.
            productABLevel.gain.setTargetAtTime(active && d >= 2 ? 0.58 : 0, now, 0.025);
            productASubLevel.gain.setTargetAtTime(active && d >= 3 ? 0.40 : 0, now, 0.025);
            productABSubLevel.gain.setTargetAtTime(active && d >= 3 && degree >= 3 ? 0.45 : 0, now, 0.025);
            const amount = active ? polynomialRingState.amount / 100 : 0;
            const level = amount * 0.38 / (1 + 0.14 * Math.max(0, d - 1));
            wetLevel.gain.setTargetAtTime(level, now, 0.025);

            if (active) {
                if (retirementTimer) clearTimeout(retirementTimer);
                retirementTimer = null;
            } else if (!retirementTimer) {
                // Free the oversampled shapers after a brief, smooth bypass.
                retirementTimer = setTimeout(() => {
                    retirementTimer = null;
                    if (!polynomialRingIsActive()) dispose();
                }, 280);
            }
        },
        stop(delaySeconds) {
            if (stopping || disposed) return;
            stopping = true;
            const delay = Math.max(0, Number(delaySeconds) || 0);
            // The parent note envelope handles the release; retire taps after it.
            if (retirementTimer) clearTimeout(retirementTimer);
            retirementTimer = setTimeout(dispose, Math.ceil((delay + 0.12) * 1000));
        },
        dispose
    };
    voice.update();
    return voice;
}

function updateActivePolynomialRings() {
    if (!audioContext) return;
    activeNotes.forEach(note => {
        // Strictly Synth-only: piano and choir never expose these oscillators.
        if (!note.oscillatorA || !note.oscillatorB || !note.subOscillator || !note.filter) return;
        if (polynomialRingIsActive() && (!note.polynomialRing || note.polynomialRing.disposed)) {
            note.polynomialRing = createPolynomialRingVoice(
                audioContext, note.oscillatorA, note.oscillatorB,
                note.subOscillator, note.filter
            );
        } else if (note.polynomialRing) {
            note.polynomialRing.update();
        }
    });
}

// Controls are live on held notes, just like FM Resonance.
polynomialRingUI.enabled?.addEventListener("change", () => setPolynomialRingState({
    ...polynomialRingState, enabled: polynomialRingUI.enabled.checked
}));
polynomialRingUI.amount?.addEventListener("input", () => setPolynomialRingState({
    ...polynomialRingState, amount: polynomialRingUI.amount.value
}));
polynomialRingUI.degree?.addEventListener("input", () => setPolynomialRingState({
    ...polynomialRingState, degree: polynomialRingUI.degree.value
}));
polynomialRingUI.character?.addEventListener("change", () => setPolynomialRingState({
    ...polynomialRingState, character: polynomialRingUI.character.value
}));
polynomialRingUI.dimension?.addEventListener("change", () => setPolynomialRingState({
    ...polynomialRingState, dimension: polynomialRingUI.dimension.value
}));
syncPolynomialRingUI();

// Music Box Toy Piano — Mechanical Key Action
let toyPianoKeyClickEnabled = false;
let toyPianoKeyDownGain = 0.35;
let toyPianoKeyDownFrequency = 950;

// Piano Engine state
let pianoSustainPedalActive = false;
let pianoAuditionMode = true;
let activePianoNodes = [];
const MAX_PIANO_VOICES = 18;
let pianoPresetSoundboardBloom = 1.0;

// Choir Engine state
let activeChoirNodes = [];
let choirAhC3Buffer = null;
let choirNoiseBuffer = null;
let choirGlottalWave = null;
const MAX_CHOIR_VOICES = 4;

const pianoVoicing = {
    hammerBrightness: 1.0,
    stringWarmth: 1.0,
    bodyDepth: 1.0,
    cabinetSize: 1.0,
    soundboardBloom: 1.0,
    sympatheticAmount: 1.0,
    duplexShimmer: 1.0,
    mechanicalAmount: 1.0,
    bridgeAmount: 1.0
};


const activeNotes = new Map();

// ========================================
// DREAM BINDER — LIVE FM RESONANCE FOR HELD / LATCHED NOTES
// Works with both performance Latch and the arpeggiator's active synth voices.
// ========================================
function updateActiveSynthFM(parameter) {
    if (!audioContext) return;

    const now = audioContext.currentTime;

    activeNotes.forEach((note) => {
        // Ignore Piano / Choir voices; only Synth FM voices have these nodes.
        if (!note.fmModulator || !note.fmEnvelope ||
            !note.fmDepth || !note.oscillatorA) return;

        if (currentFmAmount > 0) dbStartSynthSource(note.fmModulator);
        if (parameter === "amount" || parameter === "ratio") {
            // Smoothly retune the existing modulator; don't retrigger the note.
            if (parameter === "ratio") {
                note.fmModulator.frequency.cancelAndHoldAtTime(now);
                note.fmModulator.frequency.setTargetAtTime(
                    note.fmFrequency * currentFmRatio,
                    now,
                    0.025
                );
            }

            // Depth is separate from the ADSR shape, so Amount / Ratio
            // can move continuously without wiping out the envelope.
            const targetDepth =
                note.fmFrequency * currentFmRatio *
                (currentFmAmount / 100) * 3;

            note.fmDepth.gain.cancelAndHoldAtTime(now);
            note.fmDepth.gain.setTargetAtTime(targetDepth, now, 0.025);
        }

        if (parameter === "attack" || parameter === "decay") {
            // Attack / Decay are time-based stages. When adjusted during a
            // held note, smoothly retrigger only the FM envelope as a swell.
            // The main note and its amplitude envelope keep playing.
            const envelope = note.fmEnvelope.gain;
            const attackTime = Math.max(0.001, currentFmAttack);
            const decayTime = Math.max(0.001, currentFmDecay);

            envelope.cancelAndHoldAtTime(now);
            envelope.linearRampToValueAtTime(1, now + attackTime);
            envelope.linearRampToValueAtTime(
                currentFmSustain,
                now + attackTime + decayTime
            );
        }

        if (parameter === "sustain") {
            // Smoothly reshape the existing note's sustained FM character.
            const envelope = note.fmEnvelope.gain;
            envelope.cancelAndHoldAtTime(now);
            envelope.setTargetAtTime(currentFmSustain, now, 0.04);
        }

        if (parameter === "release") {
            // Release takes effect when the held / latched key is let go.
            note.fmRelease = currentFmRelease;
        }
    });
}

// Music Box Toy Piano — Physical Key Tracking
const physicallyPressedToyKeys = new Set();

const activeTouchKeys = new Map();
let lastPlayedFrequency = null;
let waveFusionModulationTimer = null;
let pianoWaveFusionModulationTimer = null;
let choirWaveFusionModulationTimer = null;
let lastTouchTime = 0;
let trapezoidWave = null;

const waveformSelect = document.getElementById("waveform");
const waveformBSelect = document.getElementById("waveformB");
const originSelect = document.getElementById("origin");
const subWaveformSelect = document.getElementById("subWaveform");
const oscBLevelSlider = document.getElementById("oscBLevel");
const oscBDetuneSlider = document.getElementById("oscBDetune");
// Oscillator B beat tracking: only B-to-A detuning is controlled.
const beatTrackingMode = document.getElementById("beatTrackingMode");
const beatRateSlider = document.getElementById("beatRate");
const beatTempoSlider = document.getElementById("beatTempo");
const beatDivisionSelect = document.getElementById("beatDivision");
function beatTargetHz() {
  if (beatTrackingMode?.value === "fixed") return Number(beatRateSlider.value);
  if (beatTrackingMode?.value === "tempo")
    return (Number(beatTempoSlider.value) / 60) / Number(beatDivisionSelect.value);
  return null;
}
function oscillatorBDetuneCents(noteFrequency, originalCents, state = null) {
  const target = state ? (state.beatTrackingMode === 'fixed' ? state.beatRate : state.beatTrackingMode === 'tempo' ? (state.beatTempo / 60) / state.beatDivision : null) : beatTargetHz();
  if (target === null || !Number.isFinite(noteFrequency) || noteFrequency <= 0) return originalCents;
  // Fixed absolute difference in Hz, unlike cents-based natural beating.
  // Preserve the user's detune direction; zero detune means no beating.
  const sign = Math.sign(originalCents);
  if (!sign) return 0;
  return 1200 * Math.log2(1 + sign * Math.min(target, noteFrequency * 0.8) / noteFrequency);
}
function refreshBeatTrackingUI() {
  const mode = beatTrackingMode?.value || "natural";
  document.getElementById("beatRateRow").hidden = mode !== "fixed";
  document.getElementById("beatTempoRow").hidden = mode !== "tempo";
  document.getElementById("beatDivisionRow").hidden = mode !== "tempo";
  document.getElementById("beatRateValue").textContent = `${Number(beatRateSlider.value).toFixed(2)} Hz`;
  document.getElementById("beatTempoValue").textContent = `${beatTempoSlider.value} BPM`;
}
function updateLiveBeatTracking() {
  refreshBeatTrackingUI();
  updateActiveSynthOscBDetune();
  updateActiveSynthVoiceSpread();
}
[beatTrackingMode, beatRateSlider, beatTempoSlider, beatDivisionSelect].forEach(control => {
  control?.addEventListener("input", updateLiveBeatTracking);
  control?.addEventListener("change", updateLiveBeatTracking);
});
refreshBeatTrackingUI();

const subLevelSlider = document.getElementById("subLevel");
const masterVolume = document.getElementById("masterVolume");
const presenceSlider = document.getElementById("presence");

const presenceValue = document.getElementById("presenceValue");

const glideEnabledCheckbox = document.getElementById("glideEnabled");

const glideTimeSlider = document.getElementById("glideTime");

const glideTimeValue = document.getElementById("glideTimeValue");

const waveFusionSlider = document.getElementById("waveFusion");
const waveFusionValue = document.getElementById("waveFusionValue");
const waveFusionCurveSelect = document.getElementById("waveFusionCurve");
const dreamMorphMotionCheckbox = document.getElementById("dreamMorphMotion");

const openPresetBrowserButton =
  document.getElementById("openPresetBrowser");

const closePresetBrowserButton =
  document.getElementById("closePresetBrowser");

const presetBrowserOverlay =
  document.getElementById("presetBrowserOverlay");

const presetBrowserTabs =
  document.querySelectorAll(".preset-browser-tab");

const presetBrowserList =
  document.getElementById("presetBrowserList");

function openPresetBrowser() {
  if (!presetBrowserOverlay) return;
  presetBrowserOverlay.classList.remove("hidden");
  selectPresetBank(activePresetBank);
}

function closePresetBrowser() {
  if (!presetBrowserOverlay) return;
  presetBrowserOverlay.classList.add("hidden");
}

// Dream Binder: factory banks + personal patches share the existing browser.
// Personal patches live in localStorage on this browser/device only.
let activePresetBank = "signature";
let selectedUserPresetName = null;

function selectPresetBank(bankName) {
  activePresetBank = bankName;
  presetBrowserTabs.forEach((tab) => {
    tab.classList.toggle("active-bank", tab.dataset.bank === bankName);
  });
  renderPresetBrowser(bankName);
  if (bankName !== 'atlas') {
    const journey = document.getElementById('dbAtlasJourney');
    if (journey) journey.hidden = true;
  }
}

function showPresetMessage(message) {
  if (presetMessage) presetMessage.textContent = message;
  const messageInBrowser = document.getElementById("presetManagerMessage");
  if (messageInBrowser) messageInBrowser.textContent = message;
}

// Two views of the same sounds: Instrument View (bank) and Dream Atlas (realm).
function updateDreamAtlasFilters() {
  const controls = document.getElementById("dreamAtlasFilters");
  if (controls) controls.hidden = activePresetBank !== "atlas";
  const genre = document.getElementById('dbGenreFilters');
  if (genre) genre.hidden = activePresetBank !== 'genres';
}

document.getElementById("dreamAtlasRealm")?.addEventListener("change", () => {
  if (activePresetBank === "atlas") renderPresetBrowser("atlas");
});
document.getElementById("dreamAtlasInstrument")?.addEventListener("change", () => {
  if (activePresetBank === "atlas") renderPresetBrowser("atlas");
});

function renderPresetBrowser(bankName) {
  if (!presetBrowserList) return;
  activePresetBank = bankName;
  presetBrowserList.replaceChildren();

  if (bankName === "evolution-showcase") { dbRenderFactoryEvolutionBrowser(); updateDreamAtlasFilters(); return; }
  const saved = bankName === "user" ? getSavedPresets() : null;
  const atlasRealm = document.getElementById("dreamAtlasRealm")?.value || "all";
  const atlasInstrument = document.getElementById("dreamAtlasInstrument")?.value || "all";
  const presets = bankName === "user"
    ? Object.entries(saved).map(([name, settings]) => ({
        name,
        collection: "My Presets — Saved on this device",
        settings,
        engine: settings.engine || "synth",
        isUserPreset: true
      }))
    : bankName === "genres" ? dbGenrePresets(document.getElementById('dbGenreSelect')?.value || 'all')
    : bankName === "atlas"
      ? dreamAtlasPatches.filter(patch =>
          (atlasRealm === "all" || patch.atlasRealm === atlasRealm) &&
          (atlasInstrument === "all" || patch.category === atlasInstrument)
        )
      : Object.values(presetBanks[bankName] || {});
  updateDreamAtlasFilters();
  const genreCount=document.getElementById('dbGenreCount');
  if(genreCount&&bankName==='genres') genreCount.textContent=`${presets.length} sounds`;
  const theme = document.getElementById("dreamAtlasRealmTheme");
  if (theme && bankName === "atlas") {
    theme.textContent = dreamAtlasRealms.find(r => r.id === atlasRealm)?.theme ||
      "Choose a dream environment or explore all thirteen realms.";
  }

  if (!presets.length) {
    const empty = document.createElement("p");
    empty.className = "preset-message";
    empty.textContent = bankName === "user"
      ? "No saved sounds yet. Enter a name above, then tap Save Current Sound."
      : "No presets in this bank yet.";
    presetBrowserList.appendChild(empty);
    return;
  }

  const grouped = {};
  for (const preset of presets) {
    const collection = preset.collection || "Other";
    (grouped[collection] ||= []).push(preset);
  }

  Object.entries(grouped).forEach(([collection, items]) => {
    const heading = document.createElement("h3");
    heading.className = "preset-collection-heading";
    heading.textContent = collection;
    presetBrowserList.appendChild(heading);

    for (const preset of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "preset-browser-preset";
      button.textContent = preset.name || "Unnamed Preset";
      if (preset.description) {
        button.title = `${preset.description} • ${preset.category === "arpeggiator" ? "Hold notes to play the arpeggio" : "Suggested shift: " + preset.recommendedOctave}`;
      }
      button.addEventListener("click", () => {
        applyPresetSettings({
          ...(preset.settings || {}),
          engine: preset.engine || preset.settings?.engine || "synth"
        });
        dbLoadedSound(preset.name, preset.isUserPreset ? 'My Presets' : (preset.dbFactoryBank ? preset.dbFactoryBank[0].toUpperCase()+preset.dbFactoryBank.slice(1)+' · '+preset.genre : (preset.collection || bankName)), preset.designRole || '',preset.isUserPreset?'user:'+preset.name:preset.dbFactoryId);
        selectedUserPresetName = preset.isUserPreset ? preset.name : null;
        if (presetNameInput) presetNameInput.value = preset.name || "";
        presetBrowserList.querySelectorAll(".preset-browser-preset").forEach((entry) => {
          entry.classList.remove("active-preset");
        });
        button.classList.add("active-preset");
        showPresetMessage(preset.atlasRealm
          ? `Dream Atlas · ${preset.collection} · ${preset.name} — ${preset.description} ${preset.category === "arpeggiator" ? "Arpeggiator ON: hold a key or several notes to start." : `Suggested octave shift: ${preset.recommendedOctave}.`}`
          : `Loaded "${preset.name}".`);
      });
      if ((preset.isUserPreset && preset.name === selectedUserPresetName) || (!preset.isUserPreset && !selectedUserPresetName && dbPresetReadout.id===preset.dbFactoryId)) {
        button.classList.add("active-preset");
      }
      presetBrowserList.appendChild(button);
    }
  });
}

if (openPresetBrowserButton) {
  openPresetBrowserButton.addEventListener("click", openPresetBrowser);
}

if (closePresetBrowserButton) {
  closePresetBrowserButton.addEventListener("click", closePresetBrowser);
}

presetBrowserTabs.forEach((tab) => {
  tab.addEventListener("click", () => selectPresetBank(tab.dataset.bank));
});

document.getElementById("quickSavePreset")?.addEventListener("click", () => {
  openPresetBrowser();
  selectPresetBank("user");
  presetNameInput?.focus();
});

if (presetBrowserOverlay) {
  presetBrowserOverlay.addEventListener("click", (event) => {
    if (event.target === presetBrowserOverlay) {
      closePresetBrowser();
    }
  });
}

const keys = document.querySelectorAll(".key");

const octaveDownButton = document.getElementById("octaveDown");
const octaveUpButton = document.getElementById("octaveUp");
const octaveDisplay = document.getElementById("octaveDisplay");
let octaveShift = 0;

const attackSlider = document.getElementById("attack");
const decaySlider = document.getElementById("decay");
const sustainSlider = document.getElementById("sustain");
const releaseSlider = document.getElementById("release");

const filterTypeSelect = document.getElementById("filterType");
const cutoffSlider = document.getElementById("cutoff");
const resonanceSlider = document.getElementById("resonance");

const lfoRateSlider = document.getElementById("lfoRate");
const lfoAmountSlider = document.getElementById("lfoAmount");
const lfoDestinationSelect = document.getElementById("lfoDestination");

const driftSlider = document.getElementById("drift");
const stereoWidthSlider =
  document.getElementById("stereoWidth");
const voiceSpreadSlider =
    document.getElementById("voiceSpread");
const genesisModeSelect = document.getElementById("genesisMode");
const genesisWidthSlider = document.getElementById("genesisWidth");
const noiseTypeSelect =
  document.getElementById("noiseType");
const noiseAmountSlider =
    document.getElementById("noiseAmount");
const deepDreamOrbitCheckbox =
  document.getElementById("deepDreamOrbit");
const driftValue = document.getElementById("driftValue");

const reverbMixSlider = document.getElementById("reverbMix");
const reverbDecaySlider = document.getElementById("reverbDecay");

const delayMixSlider = document.getElementById("delayMix");
const delayTimeSlider = document.getElementById("delayTime");
const delayFeedbackSlider = document.getElementById("delayFeedback");

const dreamArpEnabledCheckbox =
  document.getElementById("dreamArpEnabled");

const arpRateSlider =
  document.getElementById("arpRate");

const arpRateValue =
  document.getElementById("arpRateValue");

const arpGateSlider =
  document.getElementById("arpGate");

const arpGateValue =
  document.getElementById("arpGateValue");

const arpModeSelect =
  document.getElementById("arpMode");

const arpLatchCheckbox =
  document.getElementById("arpLatch");

let arpLatchEnabled = false;

let dreamArpEnabled = false;
let arpRate = 2;
let arpTempo = 100; // Quarter note tempo; preserves the original 100-BPM timing by default.
const arpTempoSlider = document.getElementById("arpTempo");
const arpTempoValue = document.getElementById("arpTempoValue");
let arpMode = "up";
let arpGate = 0.7;

const arpHeldNotes = new Set();
let arpTimer = null;
let arpStepIndex = 0;
let arpDirection = 1;
let arpPlayedOrder = [];
let arpActiveNote = null;
let arpGateTimer = null;

const arpRateLabels = {
  1: "1/4",
  2: "1/8",
  3: "1/16",
  4: "1/32"
};

const presetNameInput =
  document.getElementById("presetNameInput");

const saveNamedPresetButton =
  document.getElementById("saveNamedPreset");

const savedPresetSelect =
  document.getElementById("savedPresetSelect");

const prevPresetButton =
  document.getElementById("prevPreset");

const nextPresetButton =
  document.getElementById("nextPreset");

const loadNamedPresetButton =
  document.getElementById("loadNamedPreset");

const deleteNamedPresetButton =
  document.getElementById("deleteNamedPreset");
const presetMessage = document.getElementById("presetMessage");

const presetGrid = document.getElementById("presetGrid");
const bankButtons = document.querySelectorAll(".bank-btn");

const valueDisplays = {
  oscBLevel: document.getElementById("oscBLevelValue"),
  oscBDetune: document.getElementById("oscBDetuneValue"),
  attack: document.getElementById("attackValue"),
  decay: document.getElementById("decayValue"),
  sustain: document.getElementById("sustainValue"),
  release: document.getElementById("releaseValue"),
  cutoff: document.getElementById("cutoffValue"),
  resonance: document.getElementById("resonanceValue"),
  lfoRate: document.getElementById("lfoRateValue"),
  lfoAmount: document.getElementById("lfoAmountValue"),
  drift: document.getElementById("driftValue"),
  stereoWidth:
  document.getElementById("stereoWidthValue"),
  voiceSpread:
    document.getElementById("voiceSpreadValue"),
  noiseAmount:
    document.getElementById("noiseAmountValue"),
  subLevel:
document.getElementById("subLevelValue"),
  reverbMix: document.getElementById("reverbMixValue"),
  reverbDecay: document.getElementById("reverbDecayValue"),
  delayMix: document.getElementById("delayMixValue"),
  delayTime: document.getElementById("delayTimeValue"),
  delayFeedback: document.getElementById("delayFeedbackValue"),
 glideTime: document.getElementById("glideTimeValue"),
  waveFusion: document.getElementById("waveFusionValue"),  
  masterVolume: document.getElementById("masterVolumeValue"),
  presence: document.getElementById("presenceValue"),  
};

function getValue(element, fallback) {
  return element ? Number(element.value) : fallback;
}

function applyWaveform(oscillator, waveform, ctx) {
  
    if (waveform === "trapezoid") {
    if (!trapezoidWave) {
      const real = new Float32Array([
        0,
        1.0,
        0,
        0.35,
        0,
        0.18,
        0,
        0.08
      ]);

      const imag = new Float32Array(real.length);

      trapezoidWave =
        ctx.createPeriodicWave(real, imag);
    }

    oscillator.setPeriodicWave(trapezoidWave);
    return;
  }

  oscillator.type = waveform;
}

function updateActiveSynthWaveforms() {
    if (!audioContext) return;

    activeNotes.forEach((note) => {
        if (!note.oscillatorA || !note.oscillatorB) return;

        // Live Oscillator A Switching
        if(!note.agPulseA)applyWaveform(
            note.oscillatorA,
            waveformSelect.value,
            audioContext
        );

        // Live Oscillator B Switching
        applyWaveform(
            note.oscillatorB,
            waveformBSelect.value,
            audioContext
        );

        // Live Unison Waveform Switching
        if (note.unisonOscillators) {
            note.unisonOscillators.forEach(({ osc }, index) => {
                const waveform =
                    index < 2
                        ? waveformSelect.value
                        : waveformBSelect.value;

                applyWaveform(
                    osc,
                    waveform,
                    audioContext
                );
            });
        }
    });
}

// ========================================
// Live Synth Sub Waveform Switching
// ========================================

function updateActiveSynthSubWaveform() {
    if (!audioContext) return;

    activeNotes.forEach((note) => {
        if (!note.subOscillator) return;

        applyWaveform(
            note.subOscillator,
            subWaveformSelect.value,
            audioContext
        );
    });
}

// ========================================
// Live Synth Sub Level Control
// ========================================

function updateActiveSynthSubLevel() {
    if (!audioContext) return;

    const subLevel =
        getValue(subLevelSlider, 0) / 100 * 0.35;

    activeNotes.forEach((note) => {
        if (!note.subGain || !note.subOscillator) return;

        note.subGain.gain.setTargetAtTime(
            subLevel,
            audioContext.currentTime,
            0.05
        );
    });
}

// ========================================
// Live Synth OSC B Detune Control
// ========================================

function updateActiveSynthOscBDetune() {
    if (!audioContext) return;
    const state = genesisReadTuning();
    activeNotes.forEach(note => genesisApplyNoteTuning(note, state));
}

// ========================================
// Live Synth Voice Spread Control
// ========================================

// Genesis I: distribute existing unison voices before the shared stereo filter.
// Each oscillator family has a bounded sum of weights, independent of Wave Fusion.
function genesisUnisonWeights(spread) {
    const amount = Math.max(0, Math.min(1, spread / 100));
    const satellite = 0.65 * amount;
    const core = 1 / (1 + 2 * satellite);
    return {core, satellite: satellite * core};
}
function genesisWidth() { return Math.max(0, Math.min(1, getValue(genesisWidthSlider, 85) / 100)); }
const genesisTuningDefaults = Object.freeze({oscAOctave:0,oscASemitone:0,oscAFine:0,oscBOctave:0,oscBSemitone:0,oscBDetune:7});
const genesisTuningIds = Object.keys(genesisTuningDefaults);
function genesisReadTuning() {
    const result = {};
    for (const id of genesisTuningIds) result[id] = getValue(document.getElementById(id), genesisTuningDefaults[id]);
    return {...result,beatTrackingMode:beatTrackingMode?.value ?? 'natural',beatRate:getValue(beatRateSlider,.5),beatTempo:getValue(beatTempoSlider,120),beatDivision:getValue(beatDivisionSelect,1)};
}
function genesisPitchOffsets(frequency,state) {
    const a = 1200*state.oscAOctave + 100*state.oscASemitone + state.oscAFine;
    const bCoarse = 1200*state.oscBOctave + 100*state.oscBSemitone;
    return [a,bCoarse + oscillatorBDetuneCents(frequency * Math.pow(2,bCoarse/1200),state.oscBDetune,state)];
}
function genesisApplyNoteTuning(note,state,spread = note.genesisSpreadCents) {
    if (!audioContext || !note.oscillatorA || !note.oscillatorB) return;
    const [a,b] = genesisPitchOffsets(note.fmFrequency,state);
    const drift = note.genesisDriftCents ?? 0;
    const now = audioContext.currentTime;
    note.genesisTuning = {...state};
    note.genesisSpreadCents = spread ?? 0;
    note.oscillatorA.detune.setTargetAtTime(a+drift+(note.agOffsetA||0),now,.035);
    note.oscillatorB.detune.setTargetAtTime(b-drift+(note.agOffsetB||0),now,.035);
    const targets=[a+drift-note.genesisSpreadCents,a+drift+note.genesisSpreadCents,b-drift-note.genesisSpreadCents,b-drift+note.genesisSpreadCents];
    note.unisonOscillators?.forEach(({osc},i)=>osc.detune.setTargetAtTime(targets[i],now,.035));
}

const gLfoDefaults={gLfo1Wave:'sine',gLfo1Sync:'free',gLfo2Wave:'sine',gLfo2Sync:'free',gLfo2Rate:2,gLfo2Amount:0,gLfo2Dest:'filter'};
const gLfoIds=Object.keys(gLfoDefaults);
function gLfoVal(id){return document.getElementById(id)?.value??gLfoDefaults[id];}
function gLfoSettings(){return Object.fromEntries(gLfoIds.map(id=>[id,typeof gLfoDefaults[id]==='number'?Number(gLfoVal(id)):gLfoVal(id)]));}
function gLfoSet(s){for(const id of gLfoIds){const e=document.getElementById(id);if(e)e.value=s[id]??gLfoDefaults[id];}}
function gLfoRate(n){const sync=gLfoVal('gLfo'+n+'Sync');return sync==='free'?Number(n===1?lfoRateSlider.value:gLfoVal('gLfo2Rate')):Number(document.getElementById('arpTempo')?.value||100)/60*Number(sync)/4;}
function gLfoUpdate2(b,ctx){const d=gLfoVal('gLfo2Dest'),v=Number(gLfoVal('gLfo2Amount'));if(v>0)dbStartSynthSource(b.second);b.second.type=gLfoVal('gLfo2Wave');b.second.frequency.setTargetAtTime(gLfoRate(2),ctx.currentTime,.025);if(b.secondDest!==d){b.secondGain.disconnect();if(d==='filter')b.secondGain.connect(b.filter.frequency);if(d==='pitch'){b.secondGain.connect(b.oscillatorA.frequency);b.secondGain.connect(b.oscillatorB.frequency);}if(d==='volume')b.secondGain.connect(b.volumeLfo2.gain);b.secondDest=d;}b.secondGain.gain.setTargetAtTime(d==='volume'?dbVolumeLfoDepth(v):v,ctx.currentTime,.025);}
function gLfoLive(){if(!audioContext)return;for(const note of activeNotes.values()){const b=note.lfoNodes;if(!b)continue;b.lfo.type=gLfoVal('gLfo1Wave');b.lfo.frequency.setTargetAtTime(gLfoRate(1),audioContext.currentTime,.025);if(b.second)gLfoUpdate2(b,audioContext);}}

const genesisFilterDefaults = Object.freeze({filterEnvAmount:0,filterEnvAttack:.01,filterEnvDecay:.3,filterEnvSustain:.25,filterEnvRelease:.4,filterKeyTrack:0});
const genesisFilterIds=Object.keys(genesisFilterDefaults);
function genesisFilterSettings(){return Object.fromEntries(genesisFilterIds.map(id=>[id,getValue(document.getElementById(id),genesisFilterDefaults[id])]));}
function genesisFilterDisplay(){for(const id of genesisFilterIds){const el=document.getElementById(id+'Value');if(el)el.textContent=String(Number(document.getElementById(id).value))+(id==='filterKeyTrack'?'%':id==='filterEnvAmount'?' st':id==='filterEnvSustain'?'':' s');}}
function genesisFilterCreate(ctx,filter,frequency){const s=genesisFilterSettings();filter.detune.value=1200*Math.log2(frequency/261.6255653005986)*s.filterKeyTrack/100;const src=ctx.createConstantSource();src.offset.value=0;src.connect(filter.detune);if(s.filterEnvAmount!==0)dbStartSynthSource(src);const now=ctx.currentTime,peak=s.filterEnvAmount*100;src.offset.setValueAtTime(0,now);src.offset.linearRampToValueAtTime(peak,now+s.filterEnvAttack);src.offset.linearRampToValueAtTime(peak*s.filterEnvSustain,now+s.filterEnvAttack+s.filterEnvDecay);return {src,settings:s};}
function genesisFilterRelease(note,ctx,ampRelease){const e=note.genesisFilterEnv;if(!e)return;const t=ctx.currentTime,p=e.src.offset;if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);else{const v=p.value;p.cancelScheduledValues(t);p.setValueAtTime(v,t);}p.linearRampToValueAtTime(0,t+Math.min(e.settings.filterEnvRelease,ampRelease));dbStopSynthSource(e.src,t+ampRelease+.05);}
function genesisFilterLive(note,id,value,ctx){const e=note?.genesisFilterEnv;if(!e)return;e.settings[id]=value;if(id==='filterKeyTrack'){note.filter.detune.setTargetAtTime(1200*Math.log2(note.fmFrequency/261.6255653005986)*value/100,ctx.currentTime,.035);note.agSecond?.detune.setTargetAtTime(1200*Math.log2(note.fmFrequency/261.6255653005986)*value/100,ctx.currentTime,.035);return;}if(id==='filterEnvAmount'||id==='filterEnvSustain'){if(e.settings.filterEnvAmount!==0)dbStartSynthSource(e.src);const p=e.src.offset,t=ctx.currentTime;if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);else p.cancelScheduledValues(t);p.setTargetAtTime(e.settings.filterEnvAmount*100*e.settings.filterEnvSustain,t,.035);}}

function genesisSetControls(settings = {}) {
 gLfoSet(settings);
    for(const id of genesisFilterIds){const el=document.getElementById(id);if(el)el.value=settings[id]??genesisFilterDefaults[id];} genesisFilterDisplay();
    if (genesisModeSelect) genesisModeSelect.value = settings.genesisMode === 'stereo' ? 'stereo' : 'legacy';
    if (genesisWidthSlider) genesisWidthSlider.value = settings.genesisWidth ?? 85;
    for (const id of genesisTuningIds) {
        const el=document.getElementById(id);
        if (el) el.value=settings[id] ?? genesisTuningDefaults[id];
    }
    genesisRefreshDisplay();
}
function genesisRefreshDisplay() {
    setDisplay(document.getElementById('genesisWidthValue'), `${Math.round(genesisWidth()*100)}%`);
    for(const id of genesisTuningIds) {
        const v=getValue(document.getElementById(id),genesisTuningDefaults[id]);
        const unit=id.endsWith('Octave')?' oct':id.endsWith('Semitone')?' st':' cents';
        setDisplay(document.getElementById(id+'Value'),`${v>0?'+':''}${v}${unit}`);
    }
    document.querySelectorAll('[data-genesis-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.genesisMode===genesisModeSelect?.value)));
    document.dispatchEvent(new Event('dbGenesisDisplay'));
}
function updateActiveSynthVoiceSpread() {
    if (!audioContext) return;

    const presenceAmount =
        getValue(presenceSlider, 0) / 100;

    const voiceSpread =
        getValue(voiceSpreadSlider, 0) +
        presenceAmount * 70;

    const spreadCents = voiceSpread * 0.35;

    const unisonLevel =
        (voiceSpread / 100) * 0.08;

    activeNotes.forEach((note) => {
        if (!note.unisonOscillators ||
            note.unisonOscillators.length !== 4) return;

        genesisApplyNoteTuning(note, genesisReadTuning(), spreadCents);

        const weights = note.genesisCoreGains ? genesisUnisonWeights(voiceSpread) : null;
        if (weights) note.genesisCoreGains.forEach(node => node.gain.setTargetAtTime(weights.core, audioContext.currentTime, 0.035));
        note.unisonOscillators.forEach(({ osc, gain, pan }, index) => {
            if (pan) pan.pan.setTargetAtTime((index % 2 === 0 ? -1 : 1) * genesisWidth(), audioContext.currentTime, 0.035);
            if ((weights ? weights.satellite : unisonLevel) > 0) dbStartSynthSource(osc);
            gain.gain.setTargetAtTime(
                weights ? weights.satellite : unisonLevel,
                audioContext.currentTime,
                0.05
            );
        });
    });
}

// ========================================
// Live Synth LFO Rate Control
// ========================================

function updateActiveSynthLFORate() {
    if (!audioContext) return;

    const rate = gLfoRate(1);

    activeNotes.forEach((note) => {
        if (!note.lfoNodes?.lfo) return;

        note.lfoNodes.lfo.frequency.setTargetAtTime(
            rate,
            audioContext.currentTime,
            0.05
        );
    });
}

// ========================================
// Live Synth LFO Amount Control
// ========================================

function dbVolumeLfoDepth(amount) { return Math.min(.95, Math.max(0, Number(amount)||0)/2000); }

function updateActiveSynthLFOAmount() {
    if (!audioContext) return;

    const amount = getValue(lfoAmountSlider, 0);

    const destination =
        lfoDestinationSelect?.value;

    const modulationDepth =
        destination === "volume"
            ? dbVolumeLfoDepth(amount)
            : amount;

    activeNotes.forEach((note) => {
        if (!note.lfoNodes?.lfoGain) return;

        if (amount > 0) dbStartSynthSource(note.lfoNodes.lfo);
        note.lfoNodes.lfoGain.gain.setTargetAtTime(
            modulationDepth,
            audioContext.currentTime,
            0.05
        );
    });
}

// ========================================
// Live Synth LFO Destination Control
// ========================================

function updateActiveSynthLFODestination() {
    if (!audioContext || !lfoDestinationSelect) return;

    const destination = lfoDestinationSelect.value;
    const amount = getValue(lfoAmountSlider, 0);

    activeNotes.forEach((note) => {
        const nodes = note.lfoNodes;

        if (!nodes?.lfoGain) return;

        if (nodes.destination === destination) return;

        const {
            lfoGain,
            oscillatorA,
            oscillatorB,
            filter,
            noteGain, volumeLfo1
        } = nodes;

        // Silence modulation before rerouting
        lfoGain.gain.setValueAtTime(
            0,
            audioContext.currentTime
        );

        // Disconnect previous modulation destination
        lfoGain.disconnect();

        // Connect the newly selected destination
        if (destination === "filter") {
            lfoGain.connect(filter.frequency);
        }

        if (destination === "pitch") {
            lfoGain.connect(oscillatorA.frequency);
            lfoGain.connect(oscillatorB.frequency);
        }

        if (destination === "volume") {
            lfoGain.connect(volumeLfo1.gain);
        }

        if (amount > 0) dbStartSynthSource(nodes.lfo);
        // Restore modulation with correct scaling
        const modulationDepth =
            destination === "volume"
                ? dbVolumeLfoDepth(amount)
                : amount;

        lfoGain.gain.setTargetAtTime(
            modulationDepth,
            audioContext.currentTime,
            0.05
        );

        // Remember the new destination
        nodes.destination = destination;
    });
}

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

function seconds(value) {
  return `${Number(value).toFixed(2)} s`;
}

function hz(value) {
  return `${Math.round(value)} Hz`;
}

function qValue(value) {
  return `Q ${Number(value).toFixed(1)}`;
}

function cents(value) {
  const number = Number(value);
  return `${number >= 0 ? "+" : ""}${number} cents`;
}

function milliseconds(value) {
  return `${Math.round(value * 1000)} ms`;
}

// Release preparation: generate each texture once per AudioContext.
// Each playback uses its own source and randomized loop offset (no shared playhead).
const dbReleaseNoiseCache = new WeakMap();
function createNoiseBuffer(ctx, type = "white", smoothLoop = false) {
  let cache=dbReleaseNoiseCache.get(ctx);
  if(!cache){cache=new Map();dbReleaseNoiseCache.set(ctx,cache);}
  if(!["white","air","dark","dust","machine","cosmic"].includes(type))type="white";
  const cacheKey=smoothLoop?type+":smooth":type;
  if(cache.has(cacheKey))return cache.get(cacheKey);
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let last = 0;

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    let sample = white;

    switch (type) {
      case "air":
        sample = white * 0.3;
        break;

      case "dark":
        last = last * 0.96 + white * 0.04;
        sample = last * 0.75;
        break;

      case "dust": {
        const sparkleChance = 0.992;
        const softBed = white * 0.015;

        if (Math.random() > sparkleChance) {
          sample = white * (0.45 + Math.random() * 0.45);
        } else {
          sample = softBed;
        }

        break;
      }

      case "machine": {
        last = last * 0.985 + white * 0.015;

        const rumble =
          Math.sin(i * 0.00055) * 0.12 +
          Math.sin(i * 0.00110) * 0.05;

        const ticks =
          Math.random() > 0.9985
            ? (Math.random() * 2 - 1) * 0.18
            : 0;

        const mechanicalHum =
    Math.sin(2 * Math.PI * 110 * i / ctx.sampleRate) * 0.50;

sample = last * 0.45 + rumble + ticks + mechanicalHum;
        break;
      }

      case "cosmic": {
        last = last * 0.992 + white * 0.008;

        const deepDrift =
          Math.sin(i * 0.00018) * 0.12 +
          Math.sin(i * 0.00007) * 0.08;

        const distantSpark =
          Math.random() > 0.9975 ? white * 0.12 : 0;

        const cosmicResonance =
    Math.sin(2 * Math.PI * 165 * i / ctx.sampleRate) * 0.50;

sample = last * 0.55 + deepDrift + distantSpark + cosmicResonance;
        break;
      }

      case "white":
      default:
        sample = white;
        break;
    }

    data[i] =
    (type === "cosmic" || type === "machine")
        ? sample * 4.0
        : sample;
  }
  if(smoothLoop&&["dark","machine","cosmic"].includes(type)) {
    // Crossfade the last 12 ms toward the first sample to avoid a DC jump
    // at the buffer loop boundary. The remaining texture is unchanged.
    const edge=Math.min(Math.floor(ctx.sampleRate*.012),data.length-1);
    const first=data[0];
    for(let i=0;i<edge;i++){
      const x=(i+1)/edge,w=x*x*(3-2*x),j=data.length-edge+i;
      data[j]=data[j]*(1-w)+first*w;
    }
  }
  cache.set(cacheKey,buffer);
  return buffer;
}

function setDisplay(display, text) {
  if (display) display.textContent = text;
}

function updateValueDisplays() {
  genesisRefreshDisplay();
  setDisplay(valueDisplays.oscBLevel, percent(getValue(oscBLevelSlider, 0.35)));
  setDisplay(valueDisplays.oscBDetune, cents(getValue(oscBDetuneSlider, 7)));
  setDisplay(valueDisplays.attack, seconds(getValue(attackSlider, 0.05)));
  setDisplay(valueDisplays.decay, seconds(getValue(decaySlider, 0.2)));
  setDisplay(valueDisplays.sustain, percent(getValue(sustainSlider, 0.7)));
  setDisplay(valueDisplays.release, seconds(getValue(releaseSlider, 0.5)));
  setDisplay(valueDisplays.cutoff, hz(getValue(cutoffSlider, 4000)));
  setDisplay(valueDisplays.resonance, qValue(getValue(resonanceSlider, 1)));
  setDisplay(valueDisplays.lfoRate, `${getValue(lfoRateSlider, 2).toFixed(1)} Hz`);
  setDisplay(valueDisplays.lfoAmount, `${Math.round(getValue(lfoAmountSlider, 0))}`);
  setDisplay(valueDisplays.drift, `${getValue(driftSlider, 0).toFixed(1)}`);
  setDisplay(
  valueDisplays.stereoWidth,
  `${Math.round(getValue(stereoWidthSlider, 0))}%`
);
  setDisplay(
    valueDisplays.voiceSpread,
    `${Math.round(getValue(voiceSpreadSlider, 0))}%`
);
  setDisplay(
    valueDisplays.noiseAmount,
    `${Math.round(getValue(noiseAmountSlider, 0))}%`
);
  setDisplay(
  valueDisplays.subLevel,
  `${Math.round(getValue(subLevelSlider, 0))}%`
);
  setDisplay(valueDisplays.reverbMix, percent(getValue(reverbMixSlider, 0.25)));
  setDisplay(valueDisplays.reverbDecay, seconds(getValue(reverbDecaySlider, 3)));
  setDisplay(valueDisplays.delayMix, percent(getValue(delayMixSlider, 0.55)));
  setDisplay(valueDisplays.delayTime, milliseconds(getValue(delayTimeSlider, 0.55)));
  setDisplay(valueDisplays.delayFeedback, percent(getValue(delayFeedbackSlider, 0.55)));
 setDisplay(
    valueDisplays.glideTime,
    seconds(getValue(glideTimeSlider, 0.12))
);

setDisplay(
    valueDisplays.waveFusion,
    `${Math.round(getValue(waveFusionSlider, 50))}%`
);
    
setDisplay(
    valueDisplays.masterVolume,
    percent(getValue(masterVolume, 0.25))
);

setDisplay(
    valueDisplays.presence,
    `${Math.round(getValue(presenceSlider, 0))}%`
);
    
}

let g9ImpulseCache=null;
function createReverbImpulse(ctx,decayTime){const character=typeof g8State==='object'?g8State.space:'legacy';const key=String(decayTime)+':'+character;if(g9ImpulseCache?.ctx===ctx&&g9ImpulseCache.key===key)return g9ImpulseCache.buffer;const buffer=g9BuildReverbImpulse(ctx,decayTime);g9ImpulseCache={ctx,key,buffer};return buffer;}
function g9DryScale(){return document.getElementById('g9GainMode')?.value==='balanced'?.5:1;}
function g9RefreshDry(){if(!audioContext||!dryGain||!delayDryGain)return;const t=audioContext.currentTime,k=g9DryScale();dryGain.gain.setTargetAtTime((1-Number(reverbMixSlider.value))*k,t,.02);delayDryGain.gain.setTargetAtTime((1-Number(delayMixSlider.value))*k,t,.02);}
// ========================================
// DREAM BINDER — HIGH-QUALITY REVERB IMPULSE (release audio pass)
// True RT60 decay, frequency-dependent damping (tail darkens like a real
// room), 10 ms pre-delay, soft onset, decorrelated stereo, deterministic
// noise. Set DB_REVERB_HQ = false to restore the original impulse.
// ========================================
const DB_REVERB_HQ = true;
function dbMulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function g9BuildReverbImpulse(ctx, decayTime) {
  if (!DB_REVERB_HQ) return g9BuildReverbImpulseLegacy(ctx, decayTime);
  const sr = ctx.sampleRate;
  const rt60 = Math.max(0.3, Number(decayTime) || 3);
  const length = Math.max(2, Math.floor(sr * rt60));
  const impulse = ctx.createBuffer(2, length, sr);
  const space = typeof g8State === 'object' ? g8State.space : 'legacy';
  const [brightHz, darkHz] = space === 'warm' ? [5500, 1400]
    : space === 'bright' ? [14000, 4500] : [10000, 2800];
  const coef = hz => 1 - Math.exp(-2 * Math.PI * Math.min(hz, sr * 0.45) / sr);
  const aStart = coef(brightHz), aEnd = coef(darkHz);
  const preDelay = Math.floor(sr * 0.010);
  const onset = Math.max(1, Math.floor(sr * 0.025));
  const stepDecay = Math.pow(10, -3 / (rt60 * sr)); // -60 dB at RT60
  const tailFade = Math.max(1, Math.floor(length * 0.04));
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    const rand = dbMulberry32(ch === 0 ? 0x1F3D5B79 : 0x7A2C91E3);
    let env = 1, z = 0;
    for (let i = preDelay; i < length; i++) {
      const p = (i - preDelay) / (length - preDelay);
      z += (aStart + (aEnd - aStart) * p) * ((rand() * 2 - 1) - z);
      const o = i - preDelay;
      const s = o < onset ? o / onset : 1;
      const fade = i > length - tailFade ? (length - i) / tailFade : 1;
      d[i] = z * env * (s * s * (3 - 2 * s)) * fade;
      env *= stepDecay;
    }
  }
  return impulse;
}
function g9BuildReverbImpulseLegacy(ctx, decayTime) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * decayTime;
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const fade = Math.pow(1 - i / length, 2);
      data[i] = (Math.random() * 2 - 1) * fade;
    }
  }

  if (g8State.space !== 'legacy') {
    const damp = g8State.space === 'warm' ? .07 : .28;
    for (let c=0;c<2;c++) { const d=impulse.getChannelData(c); let z=0;
      for(let i=0;i<d.length;i++){z += damp*(d[i]-z); d[i]=z*(g8State.space==='warm'?2.8:1.6);}
    }
  }
  return impulse;
}

function setupReverb(ctx) {
  reverbNode = ctx.createConvolver();
  reverbWetGain = ctx.createGain();
  dryGain = ctx.createGain();

  const mix = getValue(reverbMixSlider, 0.25);
  const decay = getValue(reverbDecaySlider, 3);

  reverbNode.buffer = createReverbImpulse(ctx, decay);
  dryGain.gain.value = (1 - mix)*g9DryScale();
  reverbWetGain.gain.value = mix;

  reverbNode.connect(reverbWetGain);
  reverbWetGain.connect(masterGain);
  dryGain.connect(masterGain);
}

function setupDelay(ctx) {
  delayNode = ctx.createDelay(2.0);
  delayFeedbackGain = ctx.createGain();
  delayWetGain = ctx.createGain();
  delayDryGain = ctx.createGain();

  const mix = getValue(delayMixSlider, 0.55);

  delayNode.delayTime.value = getValue(delayTimeSlider, 0.55);
  delayFeedbackGain.gain.value = getValue(delayFeedbackSlider, 0.55);

  delayDryGain.gain.value = (1 - mix)*g9DryScale();
  delayWetGain.gain.value = mix;

  delayNode.connect(delayFeedbackGain);
  delayFeedbackGain.connect(delayNode);
  g8DelayConnect(ctx, delayNode, delayWetGain);
  delayWetGain.connect(masterGain);
  delayDryGain.connect(masterGain);
}

function dbSafetyCurve() {
  const n = 8193, curve = new Float32Array(n), knee = 0.85, room = 0.13;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, ax = Math.abs(x);
    const y = ax <= knee ? ax : knee + room * Math.tanh((ax - knee) / room);
    curve[i] = x < 0 ? -y : y;
  }
  return curve;
}

function getAudioContext() {
  if (!audioContext) {
    audioContext = new AudioContext({latencyHint: /Android/i.test(navigator.userAgent) ? "balanced" : "interactive"});

    initializeCoherenceClock(audioContext);

    masterGain = audioContext.createGain();
    masterGain.gain.value = getValue(masterVolume, 0.25);
    // DreamWell Audio Protection
const masterLimiter = audioContext.createDynamicsCompressor();

masterLimiter.threshold.value = -8;
masterLimiter.knee.value = 12;
masterLimiter.ratio.value = 8;
masterLimiter.attack.value = 0.003;
masterLimiter.release.value = 0.25;

const eqInput = g8Connect(audioContext, masterLimiter);
masterGain.connect(eqInput);
g7Connect(audioContext, masterGain, eqInput);
// Release audio pass: transparent soft ceiling after the limiter. Below ~0.85 FS
// the signal is untouched; peaks above are rounded instead of hard-clipping at the DAC.
const dbSafety = audioContext.createWaveShaper();
dbSafety.curve = dbSafetyCurve();
dbSafety.oversample = "2x";
masterLimiter.connect(dbSafety);
dbSafety.connect(audioContext.destination);

    setupReverb(audioContext);
    setupDelay(audioContext);  
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function createLFO(ctx, oscillatorA, oscillatorB, filter, noteGain, volumeLfo1, volumeLfo2) {
  const lfoAmount = getValue(lfoAmountSlider, 0);

  if (!lfoRateSlider || !lfoDestinationSelect) return null;

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();

  lfo.type=gLfoVal("gLfo1Wave");
  lfo.frequency.value = gLfoRate(1);

  if (lfoDestinationSelect.value === "filter") {
    lfoGain.gain.value = lfoAmount;
    lfoGain.connect(filter.frequency);
  }

  if (lfoDestinationSelect.value === "pitch") {
    lfoGain.gain.value = lfoAmount;
    lfoGain.connect(oscillatorA.frequency);
    lfoGain.connect(oscillatorB.frequency);
  }

  if (lfoDestinationSelect.value === "volume") {
    lfoGain.gain.value = dbVolumeLfoDepth(lfoAmount);
    lfoGain.connect(volumeLfo1.gain);
  }

  lfo.connect(lfoGain);
  if (lfoAmount > 0) dbStartSynthSource(lfo);
  const second=ctx.createOscillator(), secondGain=ctx.createGain(); secondGain.gain.value=0; second.connect(secondGain);
  const bundle={second,secondGain,oscillatorA,oscillatorB,filter,noteGain,volumeLfo1,volumeLfo2}; gLfoUpdate2(bundle,ctx);

  return {
    lfo,
    lfoGain, second, secondGain, volumeLfo1, volumeLfo2, secondDest:bundle.secondDest,
    oscillatorA,
    oscillatorB,
    filter,
    noteGain,
    destination: lfoDestinationSelect.value
};
}

function getOriginSettings(origin) {
  const settings = {
    driftBoost: 0,
    filterShift: 0,
    resonanceBoost: 0,
    oscBBoost: 0
  };

  if (origin === "vintage") {
    settings.driftBoost = 2;
    settings.filterShift = -300;
    settings.resonanceBoost = 0.5;
    settings.oscBBoost = 0.05;
  }

if (origin === "dream") {
  settings.driftBoost = 5;
  settings.filterShift = 250;
  settings.resonanceBoost = 0.2;
  settings.oscBBoost = 0.08;
}

if (origin === "glass") {
    settings.driftBoost = 0;
    settings.filterShift = 600;
    settings.resonanceBoost = 0.8;
    settings.oscBBoost = 0.12;
}

if (origin === "hollow") {
    settings.driftBoost = 2;
    settings.filterShift = -50;
    settings.resonanceBoost = 1.4;
    settings.oscBBoost = -0.05;
}

if (origin === "ancient") {
    settings.driftBoost = 3;
    settings.filterShift = -450;
    settings.resonanceBoost = 0.4;
    settings.oscBBoost = 0.10;
}

if (origin === "cosmic") {
    settings.driftBoost = 8;
    settings.filterShift = 500;
    settings.resonanceBoost = 0.15;
    settings.oscBBoost = 0.20;
}
  
  return settings;
}

function createLivingTextureMotion(ctx, textureType, noiseGain, filter, stereoPanner) {
  const motionNodes = [];

  function addLFO(rate, amount, destination, type = "sine") {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    lfo.type = type;
    lfo.frequency.value = rate;
    lfoGain.gain.value = amount;

    lfo.connect(lfoGain);
    lfoGain.connect(destination);
    lfo.start();

    motionNodes.push(lfo, lfoGain);
  }

function addOrbit(rate, amount, type = "sine") {
  if (!stereoPanner) return;

  const orbitLFO = ctx.createOscillator();
  const orbitGain = ctx.createGain();

  orbitLFO.type = type;
  orbitLFO.frequency.value = rate;
  orbitGain.gain.value = amount;

  orbitLFO.connect(orbitGain);
  orbitGain.connect(stereoPanner.pan);
  orbitLFO.start();

  motionNodes.push(orbitLFO, orbitGain);
}
  
  const baseNoiseGain = noiseGain.gain.value;

  if (baseNoiseGain <= 0) {
    return motionNodes;
  }

  if (textureType === "dust") {
    addLFO(0.18, baseNoiseGain * 0.35, noiseGain.gain);
    // Stardust orbit
 if (deepDreamOrbitCheckbox?.checked) {
  // Primary drift
addOrbit(0.035, 0.11);

// Secondary, slower drift
addOrbit(0.012, 0.05);
 }
    
}
  
  if (textureType === "cosmic") {
  // Slow breathing distance
  addLFO(0.05, baseNoiseGain * 0.45, noiseGain.gain);

  // Ultra-slow horizon drift
  addLFO(0.018, 180, filter.frequency);

  // Very subtle second movement so it feels less looped
  addLFO(0.011, baseNoiseGain * 0.18, noiseGain.gain);

    // Deep Dream Orbit
    if (deepDreamOrbitCheckbox?.checked) {
  // Cosmic Presence Drift
addOrbit(0.018, 0.11);
addOrbit(0.006, 0.055);
addOrbit(0.0025, 0.035);
    }
    
}
  
  if (textureType === "machine") {
  // Slow hidden mechanism pulse
  addLFO(0.09, baseNoiseGain * 0.38, noiseGain.gain, "triangle");

  // Resonant chamber movement
  addLFO(0.12, 140, filter.frequency, "triangle");

  // Second slower gear, slightly offset
  addLFO(0.037, baseNoiseGain * 0.25, noiseGain.gain, "sine");

  // Subtle ancient harmonic shift
  addLFO(0.021, 90, filter.frequency, "sine");

  // Deep Dream Orbit
  if (deepDreamOrbitCheckbox?.checked) {
  // Slow chamber rotation
addOrbit(0.012, 0.045);

// Deeper hidden mechanism drift
addOrbit(0.004, 0.02);
  }
    
}
  
  if (textureType === "air") {
  // Gentle breathing
  addLFO(0.11, baseNoiseGain * 0.25, noiseGain.gain);

  // Slow drifting current
  addLFO(0.065, 110, filter.frequency);

  // Secondary movement at a different speed
  addLFO(0.031, baseNoiseGain * 0.12, noiseGain.gain);

  // Almost imperceptible long swell
  addLFO(0.017, 45, filter.frequency);

    // Deep Dream Orbit
if (deepDreamOrbitCheckbox?.checked) {
  // Primary wind drift
addOrbit(0.028, 0.08);

// Secondary slow current
addOrbit(0.009, 0.035);
  
}
    
}
  
  if (textureType === "dark") {
    addLFO(0.045, baseNoiseGain * 0.3, noiseGain.gain);
    addLFO(0.035, 60, filter.frequency);
    // Deep Dream Orbit
if (deepDreamOrbitCheckbox?.checked) {
  // Subtle gravitational pull
addOrbit(0.009, 0.032);

// Almost imperceptible abyss drift
addOrbit(0.003, 0.014);
}
    
}
  return motionNodes;
}

function shapeWaveFusion(value, curve) {
    if (curve === "smooth") {
        return value * value * (3 - 2 * value);
    }

    if (curve === "deep") {
        return value * value;
    }

    if (curve === "bright") {
        return Math.sqrt(value);
    }

    return value;
}

function updateWaveFusionGains(
  ctx,
  oscAGain,
  oscBGain,
  presenceAmount = 0,
  initialize = false
) {
    const rawWaveFusion =
        getValue(waveFusionSlider, 50) / 100;

    const morphMotion =
        dreamMorphMotionCheckbox &&
        dreamMorphMotionCheckbox.checked;

    const morphDrift =
        morphMotion
            ? Math.sin(ctx.currentTime * 0.12) * 0.08
            : 0;

    const morphCurve =
        waveFusionCurveSelect
            ? waveFusionCurveSelect.value
            : "smooth";

    let waveFusion =
        Math.min(
            1,
            Math.max(
                0,
                rawWaveFusion + morphDrift
            )
        );
    
    waveFusion = shapeWaveFusion(waveFusion, morphCurve);

    const originSettings = getOriginSettings(
  originSelect ? originSelect.value : "pure"
);

const oscBLevel =
  getValue(oscBLevelSlider, 0.35) +
  presenceAmount * 0.35 +
  originSettings.oscBBoost;
  
    const fusionA =
        Math.cos(waveFusion * Math.PI * 0.5);

    const fusionB =
        Math.sin(waveFusion * Math.PI * 0.5);

    if (initialize) {
        oscAGain.gain.setValueAtTime(0.65 * fusionA, ctx.currentTime);
        oscBGain.gain.setValueAtTime(oscBLevel * fusionB, ctx.currentTime);
        oscAGain.dbFusionTarget=0.65*fusionA;oscBGain.dbFusionTarget=oscBLevel*fusionB;
        return;
    }
    const aTarget=0.65*fusionA,bTarget=oscBLevel*fusionB;
    if (oscAGain.dbFusionTarget===aTarget && oscBGain.dbFusionTarget===bTarget) return;
    oscAGain.dbFusionTarget=aTarget;oscBGain.dbFusionTarget=bTarget;
    oscAGain.gain.setTargetAtTime(
        aTarget,
        ctx.currentTime,
        0.05
    );

    oscBGain.gain.setTargetAtTime(
        bTarget,
        ctx.currentTime,
        0.05
    );
}

function startWaveFusionModulation() {
    if (waveFusionModulationTimer !== null) return;

    waveFusionModulationTimer = setInterval(() => {
        const ctx = getAudioContext();

        activeNotes.forEach((note) => {
            if (note.oscAGain && note.oscBGain) {
                updateWaveFusionGains(
                    ctx,
                    note.oscAGain,
                    note.oscBGain,
                    getValue(presenceSlider,0)/100
                );
            }
        });

        if (activeNotes.size === 0) {
            clearInterval(waveFusionModulationTimer);
            waveFusionModulationTimer = null;
        }
    }, 80);
}

function startPianoWaveFusionModulation() {
    if (pianoWaveFusionModulationTimer !== null) return;

    pianoWaveFusionModulationTimer = setInterval(() => {
        if (!audioContext) return;

        const ctx = audioContext;

        const rawWaveFusion =
            getValue(waveFusionSlider, 50) / 100;

        const morphMotion =
            dreamMorphMotionCheckbox?.checked;

        const morphDrift =
            morphMotion
                ? Math.sin(ctx.currentTime * 0.12) * 0.08
                : 0;

        const fusionCurve =
            waveFusionCurveSelect?.value || "smooth";

        const adjustedWaveFusion =
            Math.min(
                1,
                Math.max(
                    0,
                    rawWaveFusion + morphDrift
                )
            );

        const shapedWaveFusion =
            shapeWaveFusion(
                adjustedWaveFusion,
                fusionCurve
            );

        const presence =
            getValue(presenceSlider, 0) / 100;

        const boundPresenceBoost =
            1.0 + (presence * 0.75);

        const boundGainA =
            0.20 *
            boundPresenceBoost *
            Math.cos(
                shapedWaveFusion * Math.PI * 0.5
            );

        const boundGainB =
            0.20 *
            boundPresenceBoost *
            Math.sin(
                shapedWaveFusion * Math.PI * 0.5
            );

        activePianoNodes.forEach((voice) => {
            if (
    voice.boundResonanceMorphGainA &&
    voice.boundResonanceMorphGainB
) {
    voice.boundResonanceMorphGainA.gain.setTargetAtTime(
        Math.max(0.0001, boundGainA),
        ctx.currentTime,
        0.08
    );

    voice.boundResonanceMorphGainB.gain.setTargetAtTime(
        Math.max(0.0001, boundGainB),
        ctx.currentTime,
        0.08
    );
}
        });

        if (activePianoNodes.length === 0) {
            clearInterval(
                pianoWaveFusionModulationTimer
            );

            pianoWaveFusionModulationTimer = null;
        }
    }, 80);
}

function startChoirWaveFusionModulation() {
    if (choirWaveFusionModulationTimer !== null) {
        return;
    }

    choirWaveFusionModulationTimer = setInterval(
        () => {
            if (!audioContext) {
                return;
            }

            const ctx = audioContext;

            const rawWaveFusion =
    getValue(waveFusionSlider, 50) / 100;

const morphMotion =
    dreamMorphMotionCheckbox?.checked;
            
        const morphDrift =
    morphMotion
        ? Math.sin(ctx.currentTime * 0.60) * 0.30
        : 0;

const adjustedWaveFusion =
    Math.min(
        1,
        Math.max(
            0,
            rawWaveFusion + morphDrift
        )
    );

const fusionCurve =
    waveFusionCurveSelect?.value || "linear";

const shapedWaveFusion =
    shapeWaveFusion(
        adjustedWaveFusion,
        fusionCurve
    );
            const humanAhFusionLevel =
    1.60 - (shapedWaveFusion * 1.20);

const liveChoirPresenceAmount =
    getValue(presenceSlider, 0) / 100;

const liveChoirPresenceLevel =
    1.0 + (liveChoirPresenceAmount * 0.35);

const liveChoirPresenceHighShelf =
    liveChoirPresenceAmount * 3.0;

const liveChoirOrbitDepth =
    deepDreamOrbitCheckbox?.checked
        ? 0.40
        : 0;

// Live Choir Living Texture intensity

const liveChoirTextureAmount =
    getValue(noiseAmountSlider, 0) / 100;

const liveChoirTextureLevels = {
    white: 0.035,
    air: 0.10,
    dust: 0.14,
    cosmic: 0.12,
    machine: 0.12,
    dark: 0.16
};
            
            activeChoirNodes.forEach(
                (voice) => {
                    if (
                        voice.humanAhFusionGain &&
                        !voice.released
                    ) {
                        voice.humanAhFusionGain.gain.setTargetAtTime(
                            humanAhFusionLevel,
                            ctx.currentTime,
                            0.05
                        );
                    }

if (
    voice.presenceGain &&
    voice.presenceFilter &&
    !voice.released
) {
    voice.presenceGain.gain.setTargetAtTime(
        liveChoirPresenceLevel,
        ctx.currentTime,
        0.05
    );

    voice.presenceFilter.gain.setTargetAtTime(
        liveChoirPresenceHighShelf,
        ctx.currentTime,
        0.05
    );
}

if (
    voice.orbitGain &&
    !voice.released
) {
    voice.orbitGain.gain.setTargetAtTime(
        liveChoirOrbitDepth,
        ctx.currentTime,
        0.05
    );
}

// Live Choir Living Texture control

if (
    voice.textureGain &&
    !voice.released
) { 
// Detect a new Living Texture selection
const selectedTextureType =
    noiseTypeSelect?.value || "white";

const textureTypeChanged =
    selectedTextureType !== voice.textureType;
// Prepare a smooth transition when the texture changes
if (
    textureTypeChanged &&
    voice.textureSource &&
    voice.textureCrossfadeGain &&
    voice.textureFilter
) {
    const oldTextureSource = voice.textureSource;
    const oldCrossfadeGain = voice.textureCrossfadeGain;

    const newTextureSource = ctx.createBufferSource();
    const newCrossfadeGain = ctx.createGain();

    newTextureSource.buffer = createNoiseBuffer(
        ctx,
        selectedTextureType
    );

    newTextureSource.loop = true;

    newCrossfadeGain.gain.setValueAtTime(
        0,
        ctx.currentTime
    );

    newTextureSource.connect(newCrossfadeGain);
    newCrossfadeGain.connect(voice.textureFilter);

    newTextureSource.start(ctx.currentTime, Math.random()*newTextureSource.buffer.duration);

// Register replacement nodes for Choir cleanup
if (voice.textureSources && voice.textureProcessingNodes) {
    voice.textureSources.push(newTextureSource);
    voice.textureProcessingNodes.push(newCrossfadeGain);
}
    
    // Crossfade over 150 milliseconds
    oldCrossfadeGain.gain.cancelScheduledValues(
        ctx.currentTime
    );

    oldCrossfadeGain.gain.setTargetAtTime(
        0,
        ctx.currentTime,
        0.05
    );

    newCrossfadeGain.gain.setTargetAtTime(
        1,
        ctx.currentTime,
        0.05
    );

    // Update the active texture references
    voice.textureSource = newTextureSource;
    voice.textureCrossfadeGain = newCrossfadeGain;
    voice.textureType = selectedTextureType;

    // Retire the previous texture after the transition
    oldTextureSource.stop(ctx.currentTime + 0.25);

    oldTextureSource.onended = () => {
        oldTextureSource.disconnect();
        oldCrossfadeGain.disconnect();
    };
}
    
    const textureType =
        voice.textureType || "white";

    const textureLevel =
        liveChoirTextureLevels[textureType] ?? 0.035;

    voice.textureGain.gain.setTargetAtTime(
        liveChoirTextureAmount * textureLevel,
        ctx.currentTime,
        0.05
    );
}
                    
                }
            );

            if (activeChoirNodes.length === 0) {
                clearInterval(
                    choirWaveFusionModulationTimer
                );

                choirWaveFusionModulationTimer = null;
            }
        },
        80
    );
}

// DREAM BINDER — Industrial Electronic Stage 1: Synth-only pitch envelope.
// No new audio oscillators or recurring timers. Preset values default to bypass.
const dbPitchEnvIds = ["dbPitchEnvEnabled", "dbPitchEnvAmount", "dbPitchEnvAttack", "dbPitchEnvDecay", "dbPitchEnvCurve"];
function dbPitchEnvRead() {
  const el = id => document.getElementById(id);
  const num = (id, fallback) => { const n = Number(el(id)?.value); return Number.isFinite(n) ? n : fallback; };
  return { enabled: Boolean(el("dbPitchEnvEnabled")?.checked),
    amount: Math.max(-48, Math.min(48, num("dbPitchEnvAmount", -24))),
    attack: Math.max(0, Math.min(2, num("dbPitchEnvAttack", 0))),
    decay: Math.max(0.01, Math.min(5, num("dbPitchEnvDecay", 0.25))),
    curve: ["linear", "exponential", "smooth"].includes(el("dbPitchEnvCurve")?.value) ? el("dbPitchEnvCurve").value : "exponential" };
}
function dbPitchEnvRefresh() {
  const p = dbPitchEnvRead();
  const put = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  put("dbPitchEnvAmountValue", `${p.amount > 0 ? "+" : ""}${p.amount} st`);
  put("dbPitchEnvAttackValue", `${p.attack.toFixed(2)} s`);
  put("dbPitchEnvDecayValue", `${p.decay.toFixed(2)} s`);
}
for (const id of dbPitchEnvIds) document.getElementById(id)?.addEventListener("input", dbPitchEnvRefresh);
dbPitchEnvRefresh();
function dbPitchEnvApplyPreset(preset) {
  const set = (id, value, prop = "value") => { const el = document.getElementById(id); if (el) el[prop] = value; };
  set("dbPitchEnvEnabled", preset.dbPitchEnvEnabled === true, "checked");
  set("dbPitchEnvAmount", preset.dbPitchEnvAmount ?? -24);
  set("dbPitchEnvAttack", preset.dbPitchEnvAttack ?? 0);
  set("dbPitchEnvDecay", preset.dbPitchEnvDecay ?? 0.25);
  set("dbPitchEnvCurve", preset.dbPitchEnvCurve ?? "exponential");
  dbPitchEnvRefresh();
}
function dbPitchEnvSchedule(ctx, oscillators, frequency, startTime) {
  const p = dbPitchEnvRead();
  if (!p.enabled || p.amount === 0) return;
  const target = Math.max(1, Math.min(ctx.sampleRate * 0.45, frequency));
  const initial = Math.max(1, Math.min(ctx.sampleRate * 0.45, target * Math.pow(2, p.amount / 12)));
  const attackEnd = startTime + Math.max(0.001, p.attack);
  const end = attackEnd + p.decay;
  for (const [osc, ratio] of oscillators) {
    const param = osc.frequency;
    const begin = initial * ratio, finish = target * ratio;
    // Cancel the previous glide only when this feature is explicitly enabled.
    param.cancelScheduledValues(startTime);
    param.setValueAtTime(p.attack > 0 ? finish : begin, startTime);
    if (p.attack > 0) {
      if (p.curve === "linear") param.linearRampToValueAtTime(begin, attackEnd);
      else param.exponentialRampToValueAtTime(Math.max(0.01, begin), attackEnd);
    }
    if (p.curve === "linear") param.linearRampToValueAtTime(finish, end);
    else if (p.curve === "smooth") {
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const x = i / steps, eased = x * x * (3 - 2 * x);
        param.linearRampToValueAtTime(begin + (finish - begin) * eased, attackEnd + p.decay * x);
      }
    } else param.exponentialRampToValueAtTime(Math.max(0.01, finish), end);
  }
}


// DREAM BINDER — INDUSTRIAL ELECTRONIC STAGE 2: SYNTH RING MODULATION
// A single modulator per active Synth note, allocated only when enabled.
// No changes to Piano, Choir or existing neutral preset signal paths.
const dbRingIds = ["dbRingEnabled", "dbRingFrequency", "dbRingDepth", "dbRingMode"];
function dbRingRead() {
  const el = id => document.getElementById(id);
  const number = (id, fallback) => Number(el(id)?.value ?? fallback);
  return {
    enabled: el("dbRingEnabled")?.checked === true,
    frequency: Math.max(0.5, Math.min(5000, number("dbRingFrequency", 110))),
    depth: Math.max(0, Math.min(100, number("dbRingDepth", 0))),
    mode: el("dbRingMode")?.value === "track" ? "track" : "fixed"
  };
}
function dbRingRefresh() {
  const s = dbRingRead();
  const freq = document.getElementById("dbRingFrequencyValue");
  const depth = document.getElementById("dbRingDepthValue");
  if (freq) freq.textContent = `${s.frequency.toFixed(s.frequency < 10 ? 1 : 0)} Hz`;
  if (depth) depth.textContent = `${s.depth}%`;
  if (typeof activeNotes !== "undefined") activeNotes.forEach(note => note.dbRing?.update());
}
for (const id of dbRingIds) {
  document.getElementById(id)?.addEventListener("input", dbRingRefresh);
  document.getElementById(id)?.addEventListener("change", dbRingRefresh);
}
dbRingRefresh();
function dbRingApplyPreset(preset = {}) {
  const set = (id, value, key = "value") => { const e = document.getElementById(id); if (e) e[key] = value; };
  set("dbRingEnabled", preset.dbRingEnabled === true, "checked");
  set("dbRingFrequency", preset.dbRingFrequency ?? 110);
  set("dbRingDepth", preset.dbRingDepth ?? 0);
  set("dbRingMode", preset.dbRingMode ?? "fixed");
  dbRingRefresh();
}
function dbRingCreate(ctx, noteFrequency, input, output) {
  const state = dbRingRead();
  if (!state.enabled || state.depth <= 0) {
    input.connect(output);
    return null;
  }
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const amplitude = ctx.createGain();
  const carrier = ctx.createOscillator();
  const bipolar = ctx.createGain();
  carrier.type = "sine";
  carrier.connect(bipolar);
  bipolar.connect(amplitude.gain);
  input.connect(dry);
  input.connect(amplitude);
  amplitude.connect(wet);
  dry.connect(output);
  wet.connect(output);
  // Bipolar amplitude multiplication: a real ring modulator, not tremolo.
  amplitude.gain.value = 0;
  carrier.start();
  let stopped = false;
  const voice = {
    update(override) {
      if (stopped) return;
      const s = override ? Object.assign(state, override) : Object.assign(state, dbRingRead());
      const mix = s.enabled ? s.depth / 100 : 0;
      const now = ctx.currentTime;
      const hz = s.mode === "track" ? noteFrequency * s.frequency / 110 : s.frequency;
      carrier.frequency.setTargetAtTime(Math.max(0.5, Math.min(ctx.sampleRate * 0.45, hz)), now, 0.015);
      dry.gain.setTargetAtTime(1 - mix, now, 0.015);
      wet.gain.setTargetAtTime(mix, now, 0.015);
      bipolar.gain.setTargetAtTime(1, now, 0.015);
    },
    shorten(delay) { if(stopped) try { carrier.stop(ctx.currentTime+Math.max(0,delay)); } catch (_) {} },
    stop(delay = 0) {
      if (stopped) return;
      stopped = true;
      const when = ctx.currentTime + Math.max(0, delay);
      try { carrier.stop(when); } catch (_) {}
      carrier.onended = () => {
        for (const node of [carrier, bipolar, amplitude, dry, wet]) {
          try { node.disconnect(); } catch (_) {}
        }
      };
    }
  };
  voice.update();
  return voice;
}

// DREAM BINDER — INDUSTRIAL ELECTRONIC STAGE 3: SYNTH DRIVE
// Allocated per Synth voice only when enabled. No new oscillators or timers.
const dbDriveIds = ["dbDriveEnabled", "dbDriveAmount", "dbDriveMix", "dbDriveTone", "dbDriveCharacter"];
function dbDriveRead() {
  const el = id => document.getElementById(id);
  const num = (id, fallback) => Number(el(id)?.value ?? fallback);
  return {
    enabled: el("dbDriveEnabled")?.checked === true,
    amount: Math.max(0, Math.min(100, num("dbDriveAmount", 30))),
    mix: Math.max(0, Math.min(100, num("dbDriveMix", 40))),
    tone: Math.max(300, Math.min(12000, num("dbDriveTone", 6000))),
    character: ["soft", "hard", "fold", "valve"].includes(el("dbDriveCharacter")?.value) ? el("dbDriveCharacter").value : "soft"
  };
}
const dbDriveCurveCache = new Map();
function dbDriveCurve(amount, character) {
  const key = `${Math.round(amount)}:${character}`;
  if (dbDriveCurveCache.has(key)) return dbDriveCurveCache.get(key);
  const curve = new Float32Array(2049);
  const gain = 1 + amount * 0.23;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    let y;
    if (character === "hard") y = Math.max(-1, Math.min(1, x * gain));
    else if (character === "fold") {
      const z = x * gain;
      y = (2 / Math.PI) * Math.asin(Math.sin(z));
    } else if (character === "valve") {
      const g = 1 + amount * 0.075;
      const z = x + 0.18 * x * x * (1 - Math.abs(x));
      y = Math.tanh(g * z) / Math.tanh(g);
    } else y = Math.tanh(x * gain) / Math.tanh(gain);
    curve[i] = y;
  }
  // Bounded cache: repeated slider changes cannot grow memory indefinitely.
  if (dbDriveCurveCache.size >= 24) dbDriveCurveCache.clear();
  dbDriveCurveCache.set(key, curve);
  return curve;
}
function dbDriveRefresh(event) {
  if(event?.dbDreamMatrix && ["dbDriveMix","dbDriveTone"].includes(event.target?.id)){
    const id=event.target.id,value=Number(event.target.value),label=document.getElementById(id+"Value");
    if(label)label.textContent=id==="dbDriveMix"?`${value}%`:`${Math.round(value)} Hz`;
    if(typeof dbGetMode!=="function"||dbGetMode()==="off") activeNotes.forEach(note=>note.dbDrive?.matrixUpdate(id,value));
    return;
  }
  const s = dbDriveRead();
  const labels = {
    dbDriveAmountValue: `${s.amount}%`,
    dbDriveMixValue: `${s.mix}%`,
    dbDriveToneValue: `${Math.round(s.tone)} Hz`
  };
  for (const [id, value] of Object.entries(labels)) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  }
  if (typeof activeNotes !== "undefined") activeNotes.forEach(note => note.dbDrive?.update());
}
for (const id of dbDriveIds) {
  document.getElementById(id)?.addEventListener("input", dbDriveRefresh);
  document.getElementById(id)?.addEventListener("change", dbDriveRefresh);
}
dbDriveRefresh();
function dbDriveApplyPreset(preset = {}) {
  const set = (id, value, property = "value") => {
    const node = document.getElementById(id);
    if (node) node[property] = value;
  };
  set("dbDriveEnabled", preset.dbDriveEnabled === true, "checked");
  set("dbDriveAmount", preset.dbDriveAmount ?? 30);
  set("dbDriveMix", preset.dbDriveMix ?? 40);
  set("dbDriveTone", preset.dbDriveTone ?? 6000);
  set("dbDriveCharacter", preset.dbDriveCharacter ?? "soft");
  dbDriveRefresh();
}
function dbDriveCreate(ctx, input, output) {
  const initial = dbDriveRead();
  if (!initial.enabled || initial.amount <= 0 || initial.mix <= 0) {
    input.connect(output);
    return null;
  }
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  const lowpass = ctx.createBiquadFilter();
  const trim = ctx.createGain();
  lowpass.type = "lowpass";
  shaper.oversample = "2x"; // Release audio pass: reduces aliasing on distortion.
  input.connect(dry);
  dry.connect(output);
  input.connect(shaper);
  shaper.connect(lowpass);
  lowpass.connect(trim);
  trim.connect(wet);
  wet.connect(output);
  let stopped = false;
  const voice = {
    matrixUpdate(id,value){
      if(stopped)return;const now=ctx.currentTime;
      if(id==="dbDriveTone")lowpass.frequency.setTargetAtTime(value,now,.035);
      if(id==="dbDriveMix"){const m=Math.max(0,Math.min(1,value/100));dry.gain.setTargetAtTime(1-m,now,.035);wet.gain.setTargetAtTime(m,now,.035);}
    },
    update() {
      if (stopped) return;
      const state = dbDriveRead();
      const now = ctx.currentTime;
      const mix = state.enabled ? state.mix / 100 : 0;
      const quality = "2x";
      if (shaper.oversample !== quality) shaper.oversample = quality;
      shaper.curve = dbDriveCurve(state.amount, state.character);
      lowpass.frequency.setTargetAtTime(state.tone, now, 0.025);
      dry.gain.setTargetAtTime(1 - mix, now, 0.02);
      wet.gain.setTargetAtTime(mix, now, 0.02);
      // Approximate compensation; final loudness tuning remains for later.
      trim.gain.setTargetAtTime(1 / (1 + state.amount * 0.008), now, 0.025);
    },
    stop(delay = 0) {
      if (stopped) return;
      stopped = true;
      setTimeout(() => {
        for (const node of [dry, wet, shaper, lowpass, trim]) {
          try { node.disconnect(); } catch (_) {}
        }
      }, Math.ceil((Math.max(0, delay) + 0.15) * 1000));
    }
  };
  voice.update();
  return voice;
}

// DREAM BINDER — INDUSTRIAL ELECTRONIC STAGE 4: SAMPLE & HOLD
// A looped, stepped control buffer avoids per-note JavaScript timers.
// Synth only. Disabled by default; no audio nodes allocated in bypass.
const dbSHIds = ["dbSHEnabled", "dbSHRate", "dbSHDepth", "dbSHDestination"];
function dbSHRead() {
  const el = id => document.getElementById(id);
  const num = (id, fallback) => Number(el(id)?.value ?? fallback);
  return {
    enabled: el("dbSHEnabled")?.checked === true,
    rate: Math.max(0.5, Math.min(40, num("dbSHRate", 8))),
    depth: Math.max(0, Math.min(100, num("dbSHDepth", 0))),
    destination: el("dbSHDestination")?.value === "pitch" ? "pitch" : "filter"
  };
}
function dbSHRefresh() {
  const s = dbSHRead();
  const rate = document.getElementById("dbSHRateValue");
  const depth = document.getElementById("dbSHDepthValue");
  if (rate) rate.textContent = `${s.rate.toFixed(1)} Hz`;
  if (depth) depth.textContent = `${s.depth}%`;
  if (typeof activeNotes !== "undefined") activeNotes.forEach(note => note.dbSH?.update());
}
for (const id of dbSHIds) {
  document.getElementById(id)?.addEventListener("input", dbSHRefresh);
  document.getElementById(id)?.addEventListener("change", dbSHRefresh);
}
dbSHRefresh();
function dbSHApplyPreset(preset = {}) {
  const set = (id, value, prop = "value") => {
    const node = document.getElementById(id);
    if (node) node[prop] = value;
  };
  set("dbSHEnabled", preset.dbSHEnabled === true, "checked");
  set("dbSHRate", preset.dbSHRate ?? 8);
  set("dbSHDepth", preset.dbSHDepth ?? 0);
  set("dbSHDestination", preset.dbSHDestination ?? "filter");
  dbSHRefresh();
}
const dbSHBuffers = new WeakMap();
function dbSHGetBuffer(ctx) {
  if (dbSHBuffers.has(ctx)) return dbSHBuffers.get(ctx);
  // 64 random held values, each 256 samples; 64-step loop.
  const steps = 64, samplesPerStep = 256;
  const buffer = ctx.createBuffer(1, steps * samplesPerStep, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < steps; i++) {
    const value = Math.random() * 2 - 1;
    data.fill(value, i * samplesPerStep, (i + 1) * samplesPerStep);
  }
  dbSHBuffers.set(ctx, buffer);
  return buffer;
}
function dbSHCreate(ctx, oscillatorA, oscillatorB, subOscillator, filter) {
  const initial = dbSHRead();
  if (!initial.enabled || initial.depth <= 0) return null;
  const source = ctx.createBufferSource();
  source.buffer = dbSHGetBuffer(ctx);
  source.loop = true;
  const pitchGain = ctx.createGain();
  const filterGain = ctx.createGain();
  source.connect(pitchGain);
  source.connect(filterGain);
  pitchGain.connect(oscillatorA.detune);
  pitchGain.connect(oscillatorB.detune);
  pitchGain.connect(subOscillator.detune);
  filterGain.connect(filter.detune);
  let stopped = false;
  const voice = {
    update() {
      if (stopped) return;
      const s = dbSHRead();
      const now = ctx.currentTime;
      const active = s.enabled ? s.depth / 100 : 0;
      // Buffer's original step rate is sampleRate / 256.
      source.playbackRate.setTargetAtTime(s.rate * 256 / ctx.sampleRate, now, 0.03);
      pitchGain.gain.setTargetAtTime(s.destination === "pitch" ? 1200 * active : 0, now, 0.015);
      filterGain.gain.setTargetAtTime(s.destination === "filter" ? 2400 * active : 0, now, 0.015);
    },
    shorten(delay) { if(stopped) try { source.stop(ctx.currentTime+Math.max(0,delay)); } catch (_) {} },
    stop(delay = 0) {
      if (stopped) return;
      stopped = true;
      const seconds = Math.max(0, delay);
      try { source.stop(ctx.currentTime + seconds); } catch (_) {}
      setTimeout(() => {
        for (const node of [source, pitchGain, filterGain]) {
          try { node.disconnect(); } catch (_) {}
        }
      }, Math.ceil((seconds + 0.15) * 1000));
    }
  };
  voice.update();
  source.start();
  return voice;
}

// DREAM BINDER — INDUSTRIAL ELECTRONIC STAGE 5: RHYTHMIC GATE
// Synth-only tempo-synchronized amplitude chopping. No JavaScript clock or polling.
// A shared one-cycle buffer provides a click-smoothed gate envelope.
const dbGateIds = ["dbGateEnabled", "dbGateBpm", "dbGateDivision", "dbGateDepth", "dbGateDuty"];
function dbGateRead() {
  const get = id => document.getElementById(id);
  const number = (id, fallback) => Number(get(id)?.value ?? fallback);
  const division = get("dbGateDivision")?.value || "8";
  return {
    enabled: get("dbGateEnabled")?.checked === true,
    bpm: Math.max(40, Math.min(240, number("dbGateBpm", 120))),
    division: ["4", "8", "16", "8t", "16t"].includes(division) ? division : "8",
    depth: Math.max(0, Math.min(100, number("dbGateDepth", 0))),
    duty: Math.max(10, Math.min(90, number("dbGateDuty", 50)))
  };
}
function dbGateRefresh() {
  const s = dbGateRead();
  const labels = {
    dbGateBpmValue: `${s.bpm} BPM`,
    dbGateDepthValue: `${s.depth}%`,
    dbGateDutyValue: `${s.duty}%`
  };
  for (const [id, value] of Object.entries(labels)) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  }
  if (typeof activeNotes !== "undefined") activeNotes.forEach(note => note.dbGate?.update());
}
for (const id of dbGateIds) {
  document.getElementById(id)?.addEventListener("input", dbGateRefresh);
  document.getElementById(id)?.addEventListener("change", dbGateRefresh);
}
dbGateRefresh();
function dbGateApplyPreset(preset = {}) {
  const set = (id, value, property = "value") => {
    const node = document.getElementById(id);
    if (node) node[property] = value;
  };
  set("dbGateEnabled", preset.dbGateEnabled === true, "checked");
  set("dbGateBpm", preset.dbGateBpm ?? 120);
  set("dbGateDivision", preset.dbGateDivision ?? "8");
  set("dbGateDepth", preset.dbGateDepth ?? 0);
  set("dbGateDuty", preset.dbGateDuty ?? 50);
  dbGateRefresh();
}
const dbGateBuffers = new WeakMap();
function dbGateGetBuffer(ctx, duty) {
  let cache = dbGateBuffers.get(ctx);
  if (!cache) { cache = new Map(); dbGateBuffers.set(ctx, cache); }
  if (cache.has(duty)) return cache.get(duty);
  const size = 2048;
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const open = duty / 100;
  const edge = 0.012; // 1.2% of cycle: smooth edges to avoid clicks.
  const smooth = x => { const t = Math.max(0, Math.min(1, x)); return t*t*(3-2*t); };
  for (let i = 0; i < size; i++) {
    const phase = i / size;
    const attack = smooth(phase / edge);
    const release = 1 - smooth((phase - open + edge) / edge);
    data[i] = Math.max(0, Math.min(1, attack, release));
  }
  cache.set(duty, buffer);
  return buffer;
}
function dbGateCyclesPerSecond(s) {
  const quarter = s.bpm / 60;
  if (s.division === "4") return quarter;
  if (s.division === "8") return quarter * 2;
  if (s.division === "16") return quarter * 4;
  if (s.division === "8t") return quarter * 3;
  return quarter * 6;
}
function dbGateCreate(ctx, input, output) {
  const initial = dbGateRead();
  if (!initial.enabled || initial.depth <= 0) {
    input.connect(output);
    return null;
  }
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const modulated = ctx.createGain();
  const source = ctx.createBufferSource();
  source.loop = true;
  source.buffer = dbGateGetBuffer(ctx, initial.duty);
  input.connect(dry); dry.connect(output);
  input.connect(modulated); modulated.connect(wet); wet.connect(output);
  // Audio-rate envelope in [0,1] drives the wet path's gain.
  modulated.gain.value = 0;
  source.connect(modulated.gain);
  let stopped = false;
  const voice = {
    update() {
      if (stopped) return;
      const s = dbGateRead();
      const now = ctx.currentTime;
      const mix = s.enabled ? s.depth / 100 : 0;
      // Duty changes apply on the next note; an active AudioBufferSourceNode
      // cannot reliably swap its buffer after start across Android browsers.
      source.playbackRate.setTargetAtTime(dbGateCyclesPerSecond(s) * 2048 / ctx.sampleRate, now, 0.025);
      dry.gain.setTargetAtTime(1 - mix, now, 0.015);
      wet.gain.setTargetAtTime(mix, now, 0.015);
    },
    shorten(delay) { if(stopped) try { source.stop(ctx.currentTime+Math.max(0,delay)); } catch (_) {} },
    stop(delay = 0) {
      if (stopped) return;
      stopped = true;
      const seconds = Math.max(0, delay);
      try { source.stop(ctx.currentTime + seconds); } catch (_) {}
      setTimeout(() => {
        for (const node of [source, dry, wet, modulated]) {
          try { node.disconnect(); } catch (_) {}
        }
      }, Math.ceil((seconds + 0.15) * 1000));
    }
  };
  voice.update();
  source.start();
  return voice;
}

// Release 07 — Living Texture Fusion. Native Web Audio, bounded modulation.
// Existing noise source and crossfade are reused; the original Layer route stays intact.
const dbTextureDefaults = Object.freeze({dbTextureMode:'layer',dbTextureDepth:45,dbTextureSmooth:65});
const dbTextureIds=Object.keys(dbTextureDefaults);
let dbTextureVizKick=()=>{};
function dbTextureState(p={}) {
 const num=(v,d)=>Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):d;
 return {dbTextureMode:['layer','harmonic','filter','pitch','fusion'].includes(p.dbTextureMode)?p.dbTextureMode:'layer',
  dbTextureDepth:num(p.dbTextureDepth,45),dbTextureSmooth:num(p.dbTextureSmooth,65)};
}
function dbTextureRead(){return dbTextureState(Object.fromEntries(dbTextureIds.map(id=>[id,document.getElementById(id)?.value??dbTextureDefaults[id]])));}
function dbTextureDisplay(){
 const state=dbTextureRead();
 for(const id of ['dbTextureDepth','dbTextureSmooth']){const e=document.getElementById(id+'Value');if(e)e.textContent=Math.round(state[id])+'%';}
 const label=document.getElementById('dbTextureAmountLabel');if(label)label.textContent=state.dbTextureMode==='layer'?'Noise Layer':'Texture Amount';
 const detail=document.getElementById('dbTextureStatus');if(detail)detail.textContent=state.dbTextureMode==='layer'?'LAYER · 45% = original; above = direct boost':'SHAPING · No separate noise layer';
 const depthLabel=document.getElementById('dbTextureDepthLabel');if(depthLabel)depthLabel.textContent=state.dbTextureMode==='layer'?'Layer Strength':'Modulation Depth';
 dbTextureVizKick();
}
function dbTextureLoad(p){const state=dbTextureState(p);for(const id of dbTextureIds){const el=document.getElementById(id);if(el)el.value=state[id];}dbTextureDisplay();}
const dbTextureCurve=Float32Array.from({length:1025},(_,i)=>Math.tanh(2.3*(2*i/1024-1))/Math.tanh(2.3));
function dbTextureScale(type){return ({white:.65,air:2.1,dark:5,dust:3,machine:.34,cosmic:.34})[type]||.65;}
function dbCreateTextureShaper(ctx,note){
 const input=ctx.createGain(),bound=ctx.createWaveShaper(),smooth=ctx.createBiquadFilter();
 const harmonic=ctx.createGain(),tone=ctx.createGain(),pitch=ctx.createGain(),layerBoost=ctx.createGain();
 input.gain.value=dbTextureScale(note.textureType);bound.curve=dbTextureCurve;bound.oversample='none';
 smooth.type='lowpass';smooth.Q.value=.7071;smooth.frequency.value=100;
 for(const g of [harmonic,tone,pitch,layerBoost])g.gain.value=0;
 note.textureCrossfadeGain.connect(input);input.connect(bound);bound.connect(smooth);
 smooth.connect(harmonic);smooth.connect(tone);smooth.connect(pitch);
 // Optional bounded direct layer is after filter/drive but before rhythmic gate and ADSR.
 bound.connect(layerBoost);layerBoost.connect(note.dbTextureLayerTarget);
 // The ring/drive input has a unity base gain. Modulation is before the ADSR,
 // so neither texture modulation nor its shutdown can override a silent note.
 harmonic.connect(note.dbTextureAmpTarget.gain);tone.connect(note.filter.detune);
 for(const osc of [note.oscillatorA,note.oscillatorB,note.subOscillator,...note.unisonOscillators.map(x=>x.osc)])pitch.connect(osc.detune);
 return {input,bound,smooth,harmonic,tone,pitch,layerBoost,nodes:[input,bound,smooth,harmonic,tone,pitch,layerBoost]};
}
function dbTextureRetireMotion(note,ctx){
 const old=note.livingTextureNodes||[];note.livingTextureNodes=[];
 const now=ctx.currentTime;
 for(let i=0;i<old.length;i+=2){const osc=old[i],gain=old[i+1];
  try{gain.gain.setTargetAtTime(0,now,.018);osc.addEventListener('ended',()=>{osc.disconnect();gain.disconnect();},{once:true});osc.stop(now+.15);}catch(_){}
 }
}
function dbTextureApplyVoice(note,ctx,settings,amount,initial=false){
 if(!note?.dbTextureLayerGate)return;
 const oldMode=note.dbTextureSettings?.dbTextureMode;
 const state=dbTextureState(settings);note.dbTextureSettings=state;
 note.dbTextureAmount=Math.max(0,Math.min(100,Number(amount)||0));
 const mode=state.dbTextureMode,layer=mode==='layer',now=ctx.currentTime;
 const smoothSet=(param,value)=>{if(initial)param.value=value;else{param.cancelScheduledValues(now);param.setTargetAtTime(value,now,.035);}};
 // Depth 45 is the exact Release 07 Layer reference. Below it attenuates, above it adds a controlled direct layer.
 smoothSet(note.dbTextureLayerGate.gain,layer?Math.min(1,state.dbTextureDepth/45):0);
 if(!initial&&oldMode!==mode){
  if(!layer&&oldMode==='layer')dbTextureRetireMotion(note,ctx);
  if(layer&&oldMode!=='layer')note.livingTextureNodes=createLivingTextureMotion(ctx,note.textureType,note.noiseGain,note.filter,note.stereoPanner);
 }
 const depth=note.dbTextureAmount/100*state.dbTextureDepth/100;
 const boost=layer?note.dbTextureAmount/100*Math.max(0,(state.dbTextureDepth-45)/55):0;
 if(((!layer&&depth>0)||boost>0)&&!note.dbTextureShaper)note.dbTextureShaper=dbCreateTextureShaper(ctx,note);
 const sh=note.dbTextureShaper;if(!sh)return;
 // Independent gain calibration for the direct layer; Harmonic mode is unchanged.
 const layerScale=({white:.85,air:2.8,dark:6,dust:12,machine:.42,cosmic:.42})[note.textureType]||.85;
 smoothSet(sh.input.gain,layer?layerScale:dbTextureScale(note.textureType));
 const expressive=mode==='filter'||mode==='pitch';
 const high=expressive?3500:6000,low=expressive?70:25;
 smoothSet(sh.smooth.frequency,Math.min(ctx.sampleRate*.4,high*Math.pow(low/high,state.dbTextureSmooth/100)));
 smoothSet(sh.harmonic.gain,depth*(mode==='harmonic'?.72:mode==='fusion'?.42:0));
 smoothSet(sh.tone.gain,depth*(mode==='filter'?2400:mode==='fusion'?1200:0));
 smoothSet(sh.pitch.gain,depth*(mode==='pitch'?200:mode==='fusion'?85:0));
 smoothSet(sh.layerBoost.gain,.24*boost);
}
function dbTextureLive(){
 dbTextureDisplay();if(!audioContext||dbGetMode()!=='off')return;
 const state=dbTextureRead(),amount=getValue(noiseAmountSlider,0);
 for(const note of activeNotes.values())if(note.oscillatorA)dbTextureApplyVoice(note,audioContext,state,amount);
}


// Release 09.0 — Analog Genesis. Entirely optional, native Web Audio graph.
const agDefaults=Object.freeze({agEnabled:false,agDrift:20,agVariation:25,agPulseWidth:50,agPwmDepth:0,agPwmRate:.32,agFilter:'classic',agSaturation:15});
const agIds=Object.keys(agDefaults);
function agState(p={}){
 const n=(id,lo,hi)=>Number.isFinite(Number(p[id]))?Math.max(lo,Math.min(hi,Number(p[id]))):agDefaults[id];
 return {agEnabled:p.agEnabled===true,agDrift:n('agDrift',0,100),agVariation:n('agVariation',0,100),agPulseWidth:n('agPulseWidth',15,85),agPwmDepth:n('agPwmDepth',0,100),agPwmRate:n('agPwmRate',.05,5),agFilter:['classic','velvet','ladder'].includes(p.agFilter)?p.agFilter:'classic',agSaturation:n('agSaturation',0,100)};
}
function agRead(){return agState(Object.fromEntries(agIds.map(id=>{const e=document.getElementById(id);return [id,e?(e.type==='checkbox'?e.checked:e.value):agDefaults[id]];})));}
function agDisplay(){const s=agRead();for(const id of ['agDrift','agVariation','agPulseWidth','agPwmDepth','agPwmRate','agSaturation']){const e=document.getElementById(id+'Value');if(e)e.textContent=id==='agPwmRate'?s[id].toFixed(2)+' Hz':Math.round(s[id])+'%';}const e=document.getElementById('agStatus');if(e)e.textContent=s.agEnabled?'CIRCUIT ACTIVE · next note':'DIGITAL BYPASS';}
function agLoad(p){const s=agState(p);for(const id of agIds){const e=document.getElementById(id);if(e){if(e.type==='checkbox')e.checked=s[id];else e.value=s[id];}}agDisplay();}
const agBuffers=new WeakMap();
function agWanderBuffer(ctx){let b=agBuffers.get(ctx);if(b)return b;const duration=16,length=8000*duration;b=ctx.createBuffer(3,length,8000);for(let ch=0;ch<3;ch++){const a=b.getChannelData(ch);for(let i=0;i<length;i++){const t=2*Math.PI*i/length;a[i]=.55*Math.sin(t*(3+ch*2)+ch*.8)+.28*Math.sin(t*(7+ch*2)+ch*1.7)+.12*Math.sin(t*(17+ch*4)+ch*2.1)+.05*Math.sin(t*(37+ch*6)+ch*.9);}}agBuffers.set(ctx,b);return b;}
const agCurves=new Map();
function agCurve(amount){const k=Math.round(amount/5)*5;if(!agCurves.has(k)){const d=.7+k*.031;agCurves.set(k,Float32Array.from({length:1025},(_,i)=>Math.tanh(d*(i/512-1))/Math.tanh(d)));}return agCurves.get(k);}
// A single native saw and its delayed inverted copy form a variable-width pulse.
// Delay is calibrated to note-on pitch. A highpass removes its duty-dependent DC.
function agPulse(ctx,osc,destination,pitch,s,nodes,sources){
 const mix=ctx.createGain(),delay=ctx.createDelay(.12),invert=ctx.createGain(),dc=ctx.createBiquadFilter();
 const period=1/Math.max(10,pitch),width=s.agPulseWidth/100;
 const depth=Math.min(width-.08,.92-width)*s.agPwmDepth/100;
 mix.gain.value=.72;invert.gain.value=-1;delay.delayTime.value=period*width;dc.type='highpass';dc.frequency.value=8;dc.Q.value=.5;
 osc.connect(mix);osc.connect(delay);delay.connect(invert);invert.connect(mix);mix.connect(dc);dc.connect(destination);
 nodes.push(mix,delay,invert,dc);
 if(depth>0){const lfo=ctx.createOscillator(),g=ctx.createGain();lfo.frequency.value=s.agPwmRate;g.gain.value=depth*period;lfo.connect(g);g.connect(delay.delayTime);lfo.start();nodes.push(lfo,g);sources.push(lfo);}
}
function agBuild(ctx,s,oscA,oscB,filter,field,env,nodes,sources){
 let output=filter,second=null,amp=null;
 // The optional cascade uses a second low-pass pole pair, not a transistor circuit model.
 if(s.agFilter==='ladder'&&filter.type==='lowpass'){
  second=ctx.createBiquadFilter();second.type='lowpass';second.Q.value=.55;second.frequency.value=Math.max(20,filter.frequency.value*1.18);second.detune.value=filter.detune.value;env.src.connect(second.detune);output.connect(second);output=second;nodes.push(second);
 }
 const color=s.agFilter==='velvet'?Math.max(10,s.agSaturation):s.agSaturation;
 if(color>0){const sh=ctx.createWaveShaper();sh.curve=agCurve(color);sh.oversample='none';output.connect(sh);output=sh;nodes.push(sh);}
 if(s.agDrift>0){
  const src=ctx.createBufferSource(),split=ctx.createChannelSplitter(3),a=ctx.createGain(),b=ctx.createGain(),v=ctx.createGain();amp=ctx.createGain();amp.gain.value=1;
  src.buffer=agWanderBuffer(ctx);src.loop=true;a.gain.value=s.agDrift*.14;b.gain.value=s.agDrift*.19;v.gain.value=s.agDrift*.00028;
  src.connect(split);split.connect(a,0);split.connect(b,1);split.connect(v,2);a.connect(oscA.detune);b.connect(oscB.detune);v.connect(amp.gain);output.connect(amp);output=amp;
  src.start(ctx.currentTime,Math.random()*src.buffer.duration);nodes.push(src,split,a,b,v,amp);sources.push(src);
 }
 output.connect(field);return second;
}

function createNote(frequency, compactBinding=false) {
  const ctx = getAudioContext();

  const ag=agRead(),agNodes=[],agSources=[];
  const variation=ag.agEnabled?ag.agVariation/100:0;
  const agRandom=()=>variation?(Math.random()*2-1)*variation:0;
  const agOffsetA=agRandom()*7,agOffsetB=agRandom()*7;
  const attack = getValue(attackSlider, 0.05)*(1+agRandom()*.15);
  const decay = getValue(decaySlider, 0.2)*(1+agRandom()*.12);
  const sustain = getValue(sustainSlider, 0.7);

  const oscillatorA = ctx.createOscillator();
const oscillatorB = ctx.createOscillator();
  const subOscillator = ctx.createOscillator();

const subGain = ctx.createGain();  
const oscAGain = ctx.createGain();
const oscBGain = ctx.createGain();
  
const filter = ctx.createBiquadFilter();
const noteGain = ctx.createGain();
// A fully assembled voice is opened by its own ADSR, never by a modulator.
noteGain.gain.value = 0;
const volumeLfo1=ctx.createGain(), volumeLfo2=ctx.createGain();
volumeLfo1.gain.value=1; volumeLfo2.gain.value=1;
volumeLfo1.connect(volumeLfo2); volumeLfo2.connect(noteGain);
const stereoPanner = ctx.createStereoPanner();

// ========================================
// Synth Resonant Field
// Coherence / Decoherence Foundation
// ========================================

const resonantFieldInput = ctx.createGain();
const resonantFieldOutput = ctx.createGain();

resonantFieldInput.gain.value = 1.0;
resonantFieldOutput.gain.value = 1.0;
    
  const noiseSource = ctx.createBufferSource();
  const noiseGain = ctx.createGain();
  const textureCrossfadeGain = ctx.createGain();
    const genesisStereo = genesisModeSelect?.value === 'stereo';
    // Preserve Legacy random note positioning; Genesis centers the core image.
    stereoPanner.pan.value = genesisStereo ? 0 : (Math.random() * 2 - 1) * (getValue(stereoWidthSlider, 0) / 100);
  
const presenceAmount =
  getValue(presenceSlider, 0) / 100;

const originSettings = getOriginSettings(
  originSelect ? originSelect.value : "pure"
);

const driftAmount = getValue(driftSlider, 0) + originSettings.driftBoost;
const driftCents = (Math.random() * 2 - 1) * driftAmount * 0.6;
  
const voiceSpread =
  getValue(voiceSpreadSlider, 0) + presenceAmount * 70;

const spreadCents = voiceSpread * 0.35;
const unisonOscillators = [];
const genesisCoreGains = genesisStereo ? [ctx.createGain(), ctx.createGain()] : null;
const genesisWeights = genesisStereo ? genesisUnisonWeights(voiceSpread) : null;
if (genesisCoreGains) genesisCoreGains.forEach(node => node.gain.value = genesisWeights.core);
  
  const waveformA =
  waveformSelect ? waveformSelect.value : "sine";

const waveformB =
  waveformBSelect ? waveformBSelect.value : "sawtooth";

const agPulseA=ag.agEnabled && waveformA==='square';
applyWaveform(oscillatorA, agPulseA?'sawtooth':waveformA, ctx);
applyWaveform(oscillatorB, waveformB, ctx);

const glideEnabled =
  glideEnabledCheckbox && glideEnabledCheckbox.checked;

const glideTime =
  getValue(glideTimeSlider, 0.12);

const startFrequency =
  glideEnabled && lastPlayedFrequency
    ? lastPlayedFrequency
    : frequency;

oscillatorA.frequency.setValueAtTime(startFrequency, ctx.currentTime);
oscillatorA.frequency.exponentialRampToValueAtTime(
  frequency,
  ctx.currentTime + glideTime
);

oscillatorB.frequency.setValueAtTime(startFrequency, ctx.currentTime);
oscillatorB.frequency.exponentialRampToValueAtTime(
  frequency,
  ctx.currentTime + glideTime
);



// ========================================
// DREAM BINDER — FM RESONANCE
// Independent Frequency Modulation + Live Latch Controls
// ========================================

const fmAmount = currentFmAmount;
const fmRatio = currentFmRatio;
const fmAttack = currentFmAttack;
const fmDecay = currentFmDecay;
const fmSustain = currentFmSustain;
const fmRelease = currentFmRelease;

// Keep a silent FM path even at Amount = 0. A latched note can then
// be brought into FM Resonance without restarting its oscillator.
const fmModulator = ctx.createOscillator();
const fmEnvelope = ctx.createGain();
const fmDepth = ctx.createGain();

fmModulator.type = "sine";
fmModulator.frequency.setValueAtTime(
    startFrequency * fmRatio,
    ctx.currentTime
);
fmModulator.frequency.exponentialRampToValueAtTime(
    frequency * fmRatio,
    ctx.currentTime + glideTime
);

// The normalized FM envelope multiplied by the modulation depth
// matches the original FM amplitude and preserves preset voicing.
const fmPeakDepth = frequency * fmRatio * (fmAmount / 100) * 3;
const fmNow = ctx.currentTime;

fmDepth.gain.setValueAtTime(fmPeakDepth, fmNow);
fmEnvelope.gain.setValueAtTime(0, fmNow);
fmEnvelope.gain.linearRampToValueAtTime(
    1,
    fmNow + Math.max(0.001, fmAttack)
);
fmEnvelope.gain.linearRampToValueAtTime(
    fmSustain,
    fmNow + Math.max(0.001, fmAttack) + Math.max(0.001, fmDecay)
);

// Pure sine FM -> independent envelope -> depth -> Oscillator A pitch.
fmModulator.connect(fmEnvelope);
fmEnvelope.connect(fmDepth);
fmDepth.connect(oscillatorA.frequency);
if (fmAmount > 0) dbStartSynthSource(fmModulator);
    
const genesisTuning = genesisReadTuning();
const [genesisAOffset, genesisBOffset] = genesisPitchOffsets(frequency,genesisTuning);
oscillatorA.detune.value = genesisAOffset + driftCents+agOffsetA;
oscillatorB.detune.value = genesisBOffset - driftCents+agOffsetB;

oscillatorB.userDriftOffset = driftCents;
    
subOscillator.type =
    subWaveformSelect
        ? subWaveformSelect.value
        : "sine";

subOscillator.frequency.setValueAtTime(
    startFrequency / 2,
    ctx.currentTime
);

subOscillator.frequency.exponentialRampToValueAtTime(
    frequency / 2,
    ctx.currentTime + glideTime
);
  
  updateWaveFusionGains(ctx, oscAGain, oscBGain, presenceAmount, true);
    
subGain.gain.value =
  getValue(subLevelSlider, 0) / 100 * 0.35;
  
  filter.type = filterTypeSelect ? filterTypeSelect.value : "lowpass";
  const baseCutoff =
  getValue(cutoffSlider, 4000) +
  originSettings.filterShift;

filter.frequency.value =
  Math.max(0, baseCutoff) +
  (presenceAmount * 400);
  const genesisFilterEnv=genesisFilterCreate(ctx,filter,frequency);
  filter.Q.value =
  getValue(resonanceSlider, 1) +
  originSettings.resonanceBoost;

  if(variation){filter.frequency.value=Math.max(20,filter.frequency.value*(1+agRandom()*.12));filter.Q.value=Math.max(0,filter.Q.value+agRandom()*.35);}
  const noiseAmount =
    getValue(noiseAmountSlider, 0) +
    presenceAmount * 0.05;

noiseSource.buffer = createNoiseBuffer(ctx, noiseTypeSelect ? noiseTypeSelect.value : "white", true);
noiseSource.loop = true;

noiseGain.gain.value =
  (noiseAmount / 100) * 0.08;
  
  const unisonLevel = (voiceSpread / 100) * 0.08;

  function addUnisonOscillator(type, detune) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    applyWaveform(osc, type, ctx);
    osc.frequency.value = frequency;
    osc.detune.value = detune;
    gain.gain.value = genesisStereo ? genesisWeights.satellite : unisonLevel;

    osc.connect(gain);
    let pan = null;
    if (genesisStereo) {
      const index = unisonOscillators.length;
      pan = ctx.createStereoPanner();
      pan.pan.value = (index % 2 === 0 ? -1 : 1) * genesisWidth();
      gain.connect(pan);
      // Unison follows its own oscillator's Wave Fusion and level controls.
      pan.connect(index < 2 ? oscAGain : oscBGain);
    } else gain.connect(filter);
    if (gain.gain.value > 0) dbStartSynthSource(osc);

    unisonOscillators.push({ osc, gain, pan });
  }

  addUnisonOscillator(waveformA, genesisAOffset + driftCents - spreadCents);
addUnisonOscillator(waveformA, genesisAOffset + driftCents + spreadCents);

addUnisonOscillator(
  waveformB,
  genesisBOffset - driftCents - spreadCents
);

addUnisonOscillator(
  waveformB,
  genesisBOffset - driftCents + spreadCents
);
  
  // Schedule after Sub glide and all satellite oscillators have been initialized.
  dbPitchEnvSchedule(ctx, [[oscillatorA,1],[oscillatorB,1],[subOscillator,0.5],...unisonOscillators.map(({osc})=>[osc,1])], frequency, ctx.currentTime);

  // Use one clock anchor for the complete ADSR so note-off can compute the
  // intrinsic gain exactly, independently of browser cancel-and-hold behavior.
  const dbAmpEnvelope = {start:0, onset:0, attack:Math.max(.0001,attack),
    decay:Math.max(.0001,decay), initial:.001, peak:.8, sustain:Math.max(0,sustain*.8)};
  const lfoNodes = createLFO(ctx, oscillatorA, oscillatorB, filter, noteGain,volumeLfo1,volumeLfo2);

  if (genesisCoreGains) {
    if(agPulseA)agPulse(ctx,oscillatorA,genesisCoreGains[0],frequency*Math.pow(2,(genesisAOffset+driftCents+agOffsetA)/1200),ag,agNodes,agSources);
    else oscillatorA.connect(genesisCoreGains[0]);
    oscillatorB.connect(genesisCoreGains[1]);
    genesisCoreGains[0].connect(oscAGain);
    genesisCoreGains[1].connect(oscBGain);
  } else {
    if(agPulseA)agPulse(ctx,oscillatorA,oscAGain,frequency*Math.pow(2,(genesisAOffset+driftCents+agOffsetA)/1200),ag,agNodes,agSources);
    else oscillatorA.connect(oscAGain);
    oscillatorB.connect(oscBGain);
  }
  subOscillator.connect(subGain);
  
  oscAGain.connect(filter);
  oscBGain.connect(filter);
  subGain.connect(filter);
  
  noiseSource.connect(textureCrossfadeGain);
textureCrossfadeGain.connect(noiseGain);
const dbTextureLayerGate=ctx.createGain();
const dbTextureInitial=dbTextureRead();
dbTextureLayerGate.gain.value=dbTextureInitial.dbTextureMode==='layer'?1:0;
noiseGain.connect(dbTextureLayerGate);dbTextureLayerGate.connect(filter);

// Living Texture Engine - Stardust Motion
const textureType =
  noiseTypeSelect ? noiseTypeSelect.value : "white";

const livingTextureNodes = dbTextureInitial.dbTextureMode==='layer'?
  createLivingTextureMotion(
    ctx,
    textureType,
    noiseGain,
    filter,
    stereoPanner
  ):[];
  
// ========================================
// Synth Resonant Field — Harmonic / Modulation / Spatial Rings
// ========================================

const agSecond=ag.agEnabled?agBuild(ctx,ag,oscillatorA,oscillatorB,filter,resonantFieldInput,genesisFilterEnv,agNodes,agSources):null;
if(!ag.agEnabled)filter.connect(resonantFieldInput);

// Binding structural edits revoice held keys. The neutral field therefore
// needs no dormant filter/oscillator graph on mobile Binding voices.
const neutralBindingField=compactBinding && currentCoherence===0 && currentDecoherence===0;
if(neutralBindingField)resonantFieldInput.connect(resonantFieldOutput);
const resonantField = neutralBindingField ? null : createSynthResonantField(
    ctx, frequency, resonantFieldInput, resonantFieldOutput,
    stereoPanner, filter
);

// Stage 2 ring modulator inserted before the existing amplitude envelope.
const dbIndustrialDriveInput = ctx.createGain();
const dbRing = dbRingCreate(ctx, frequency, resonantFieldOutput, dbIndustrialDriveInput);
const dbGateInput = ctx.createGain();
const dbDrive = dbDriveCreate(ctx, dbIndustrialDriveInput, dbGateInput);
const dbGate = dbGateCreate(ctx, dbGateInput, volumeLfo1);
const dbSH = dbSHCreate(ctx, oscillatorA, oscillatorB, subOscillator, filter);

noteGain.connect(stereoPanner);

stereoPanner.connect(dryGain);
stereoPanner.connect(reverbNode);
stereoPanner.connect(delayDryGain);
stereoPanner.connect(delayNode);

  // Optional Synth-only polynomial stage, evaluated in parallel with the
  // original dry oscillators. Nothing is allocated for neutral presets.
  const polynomialRing = polynomialRingIsActive()
      ? createPolynomialRingVoice(ctx, oscillatorA, oscillatorB, subOscillator, filter)
      : null;

  const spectralVoice = dbSpectral.create(ctx, frequency, filter);
  // Spectral layer adds energy to the original voice. Compensate only voices
  // that actually allocated a field; the bypass and budget fallback stay identical.
  let spectralHeadroomGain=null;
  if(spectralVoice){
    spectralHeadroomGain=ctx.createGain();
    const headroom=level=>1/(1+1.15*Math.max(0,Math.min(1,Number(level)/100)));
    spectralHeadroomGain.gain.value=headroom(spectralVoice.state.spectralLevel);
    noteGain.disconnect(stereoPanner);
    noteGain.connect(spectralHeadroomGain);spectralHeadroomGain.connect(stereoPanner);
    const update=spectralVoice.update.bind(spectralVoice);
    spectralVoice.update=(id,value)=>{update(id,value);if(id==='spectralLevel'&&!spectralVoice.releasing)spectralHeadroomGain.gain.setTargetAtTime(headroom(value),ctx.currentTime,.045);};
  }
  const voice = {
  dbTextureLayerGate,dbTextureAmpTarget:dbIndustrialDriveInput,dbTextureLayerTarget:dbGateInput,
  spectralVoice,spectralHeadroomGain,dbAmpEnvelope,volumeLfo1,volumeLfo2,
  ag,agPulseA,agSecond,agOffsetA,agOffsetB,agSources,
  dbInternalNodes:[resonantFieldInput,resonantFieldOutput,dbIndustrialDriveInput,dbGateInput,...agNodes],
  oscillatorA,
  oscillatorB,
  oscAGain,
  oscBGain,
  filter,
  stereoPanner,
  noteGain,
  polynomialRing,
  dbRing,
  dbDrive,
  dbSH,
  dbGate,
  resonantField,
  lfoNodes,
  noiseSource,
  noiseGain,
  textureCrossfadeGain,
  textureType,
  subOscillator,
  subGain,
    livingTextureNodes,
  unisonOscillators,
  genesisCoreGains,
  genesisStereo,
  genesisFilterEnv,
  genesisTuning,
  genesisDriftCents: driftCents,
  genesisSpreadCents: spreadCents,

  // FM Resonance — live controls for held / latched synth notes
  fmModulator,
  fmEnvelope,
  fmDepth,
  fmFrequency: frequency,
  fmRelease
};
  dbTextureApplyVoice(voice,ctx,dbTextureInitial,getValue(noiseAmountSlider,0),true);
  oscillatorA.start();
  oscillatorB.start();
  subOscillator.start();
  noiseSource.start(ctx.currentTime, Math.random()*noiseSource.buffer.duration);
  // Give graph setup a short scheduling margin. Start at true zero, with
  // a 3 ms floor ramp before the original exponential attack.
  dbAmpEnvelope.onset=ctx.currentTime+.008;
  dbAmpEnvelope.start=dbAmpEnvelope.onset+.003;
  noteGain.gain.setValueAtTime(0,dbAmpEnvelope.onset);
  noteGain.gain.linearRampToValueAtTime(dbAmpEnvelope.initial,dbAmpEnvelope.start);
  noteGain.gain.exponentialRampToValueAtTime(dbAmpEnvelope.peak,dbAmpEnvelope.start+dbAmpEnvelope.attack);
  noteGain.gain.linearRampToValueAtTime(dbAmpEnvelope.sustain,dbAmpEnvelope.start+dbAmpEnvelope.attack+dbAmpEnvelope.decay);
  queueMicrotask(()=>dbTextureVizKick());
  return voice;
}


function stopActivePianoNodes() {
    const voices = [...activePianoNodes];

    voices.forEach((voice) => {
        try {
            if (voice.steal) {
                voice.steal();
            } else if (voice.cleanup) {
                voice.cleanup();
            }
        } catch (error) {
            // Voice was already stopped.
        }
    });
}

function stopActiveChoirNodes() {
    const voices = [...activeChoirNodes];

    voices.forEach((voice) => {
        try {
            if (voice.steal) {
                voice.steal();
            } else if (voice.cleanup) {
                voice.cleanup();
            }
        } catch (error) {
            // Voice was already stopped.
        }
    });
}

// ========================================
// Music Box Toy Piano — Key-Down Click
// ========================================

function playToyPianoKeyDownClick() {
    const ctx = getAudioContext();

    const duration = 0.035;
    const length = Math.ceil(ctx.sampleRate * duration);

    const buffer = ctx.createBuffer(
        1,
        length,
        ctx.sampleRate
    );

    const data = buffer.getChannelData(0);

    let softenedNoise = 0;

    for (let i = 0; i < length; i++) {
        const time = i / ctx.sampleRate;

        const noise = Math.random() * 2 - 1;

        softenedNoise =
            softenedNoise * 0.72 +
            noise * 0.28;

        const envelope =
    toyPianoKeyDownFrequency === 650
        ? Math.exp(-time * 85)
        : Math.exp(-time * 170);

        data[i] = softenedNoise * envelope;
    }

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const clickGain = ctx.createGain();

    source.buffer = buffer;

    filter.type = "bandpass";
    filter.frequency.value = toyPianoKeyDownFrequency;
    filter.Q.value = 0.8;

    clickGain.gain.value = toyPianoKeyDownGain;

    source.connect(filter);
    filter.connect(clickGain);

    // Dry mechanical action, independent of reverb.
    // Dry mechanical action, independent of reverb.
clickGain.connect(masterGain);

// ========================================
// Antique Wooden Toy Piano
// Hollow Wooden Mechanical Resonance
// ========================================

if (toyPianoKeyDownFrequency === 650) {

    const woodOsc = ctx.createOscillator();
    const woodGain = ctx.createGain();

    woodOsc.type = "sine";
    woodOsc.frequency.value = 380;

    const now = ctx.currentTime;

    woodGain.gain.setValueAtTime(0.0001, now);

    woodGain.gain.exponentialRampToValueAtTime(
    0.60,
    now + 0.004
);

    woodGain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + 0.075
    );

    woodOsc.connect(woodGain);
    woodGain.connect(masterGain);

    woodOsc.start(now);
    woodOsc.stop(now + 0.08);

    woodOsc.onended = () => {
        woodOsc.disconnect();
        woodGain.disconnect();
    };
}

source.start();

    source.onended = () => {
        source.disconnect();
        filter.disconnect();
        clickGain.disconnect();
    };
}

// ========================================
// Music Box Toy Piano — Key-Release Click
// ========================================

function playToyPianoKeyReleaseClick() {
    const ctx = getAudioContext();

    const duration = 0.028;
    const length = Math.ceil(ctx.sampleRate * duration);

    const buffer = ctx.createBuffer(
        1,
        length,
        ctx.sampleRate
    );

    const data = buffer.getChannelData(0);

    let softenedNoise = 0;

    for (let i = 0; i < length; i++) {
        const time = i / ctx.sampleRate;
        const noise = Math.random() * 2 - 1;

        softenedNoise =
            softenedNoise * 0.78 +
            noise * 0.22;

        const envelope = Math.exp(-time * 190);

        data[i] = softenedNoise * envelope;
    }

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const clickGain = ctx.createGain();

    source.buffer = buffer;

    filter.type = "bandpass";
    filter.frequency.value = 720;
    filter.Q.value = 0.8;

    clickGain.gain.value = 0.22;
    
    source.connect(filter);
    filter.connect(clickGain);

    // Keep the mechanical return dry.
    clickGain.connect(masterGain);

    source.start();

    source.onended = () => {
        source.disconnect();
        filter.disconnect();
        clickGain.disconnect();
    };
}

function playNote(frequency) {
    
  if (currentResonanceSource === "piano") {
    createPianoNote(frequency);
    return;
  }

  if (currentResonanceSource === "choir") {
     
      if (!choirAhC3Buffer) {
    loadChoirAhC3Sample().then((buffer) => {
        if (buffer) {
            playNote(frequency);
        }
    });

    return;
}
      
    const noteId = String(frequency);

    const existingVoice =
        activeNotes.get(noteId);

    // A repeated press should quickly retire the
    // previous choir voice instead of allowing its
    // full release tail to overlap the new voice.
    if (existingVoice?.steal) {
        existingVoice.steal();
        activeNotes.delete(noteId);
    } else if (existingVoice?.release) {
        existingVoice.release();
        activeNotes.delete(noteId);
    }

    const choirVoice =
        createChoirNote(frequency);

    activeNotes.set(
        noteId,
        choirVoice
    );

    return;
}

  const noteId = String(frequency);

  if (activeNotes.has(noteId)) {
    stopNote(frequency);
  }

  // Release audio pass: was a hard 3-voice cap, which cut chords short.
  // Matches the project's existing mobile budget (Android 5 / desktop 8) and
  // steals the oldest voice with a fast 40 ms fade instead of its full release.
  const DB_SYNTH_VOICE_CAP = /Android/i.test(navigator.userAgent) ? 5 : 8;
  for (let guard = 0; guard < 16 && activeNotes.size >= DB_SYNTH_VOICE_CAP; guard++) {
    const oldestNoteId = activeNotes.keys().next().value;
    const oldest = activeNotes.get(oldestNoteId);
    if (oldest && !oldest.release) oldest.dbBindingReleaseSeconds = 0.04;
    try { stopNote(Number(oldestNoteId)); } catch (error) { /* voice already gone */ }
    activeNotes.delete(oldestNoteId);
  }

    const note = createNote(frequency);

  if (toyPianoKeyClickEnabled) {
      playToyPianoKeyDownClick();
  }

  activeNotes.set(noteId, note);
  lastPlayedFrequency = frequency;
  startWaveFusionModulation();  
}

// The gain envelope is independent of any audio-rate LFO connected to gain.
// Never start a release ramp from a stale attack/decay event in the past.
function dbSynthEnvelopeAt(e, t) {
  if(e.onset!==undefined && t<e.start)return e.initial*Math.max(0,Math.min(1,(t-e.onset)/(e.start-e.onset)));
  const elapsed=Math.max(0,t-e.start);
  if(elapsed<e.attack)return e.initial*Math.pow(e.peak/e.initial,elapsed/e.attack);
  if(elapsed<e.attack+e.decay)return e.peak+(e.sustain-e.peak)*(elapsed-e.attack)/e.decay;
  return e.sustain;
}
function dbScheduleSynthRelease(note, now, seconds) {
  const gain=note.noteGain.gain;
  const held=Math.max(0,note.dbAmpEnvelope?dbSynthEnvelopeAt(note.dbAmpEnvelope,now):gain.value);
  const end=now+seconds;
  note.dbReleaseEnvelope={start:now,end,held};
  // Explicitly cancel and anchor the instantaneous envelope value. Chromium
  // can otherwise backdate a new exponential ramp to the last ADSR event.
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(held,now);
  if(held>.001) {
    gain.exponentialRampToValueAtTime(.001,end);
    // Use the existing 50 ms source-stop margin to reach actual silence.
    gain.linearRampToValueAtTime(0,end+.04);
  } else {
    gain.linearRampToValueAtTime(0,end);
  }
}
// Held-note limits alone do not bound overlapping long releases. Retire only
// the oldest released voice when the tail budget is exceeded; never cut held notes.
const dbSynthReleaseTails=new Set();
const DB_SYNTH_TAIL_CAP=/Android/i.test(navigator.userAgent)?5:8;
function dbSynthReleaseValue(e,t) {
  if(t<=e.start)return e.held;
  if(t<e.end){const x=(t-e.start)/(e.end-e.start);return e.held>.001?e.held*Math.pow(.001/e.held,x):e.held*(1-x);}
  return e.held>.001?.001*Math.max(0,1-(t-e.end)/.04):0;
}
function dbRetireSynthTail(note,ctx) {
  if(!note.dbReleaseEnvelope)return;
  const now=ctx.currentTime,stop=now+.06;
  // Keep an already nearly completed tail on its original schedule.
  if(note.dbReleaseEnvelope.end+.05<=stop)return;
  const gain=note.noteGain.gain,held=dbSynthReleaseValue(note.dbReleaseEnvelope,now);
  gain.cancelScheduledValues(now);gain.setValueAtTime(held,now);
  gain.linearRampToValueAtTime(0,now+.04);
  // Only shorten source lifetimes; the audio-time onended handler disconnects
  // this voice after the fade, including its modulation and routing nodes.
  const sources=[note.oscillatorA,note.oscillatorB,note.subOscillator,note.fmModulator,
    note.noiseSource,note.noiseSource?.textureLFO,note.lfoNodes?.lfo,note.lfoNodes?.second,
    note.genesisFilterEnv?.src,...(note.agSources||[]),...(note.livingTextureNodes||[]),...(note.unisonOscillators||[]).map(x=>x.osc)];
  for(const source of sources)try{source?.stop?.(stop);}catch(_){}
  for(const effect of [note.resonantField,note.dbRing,note.dbSH,note.dbGate])effect?.shorten?.(.06);
  // V5 spectral voice has public parts and a release flag; stop its oscillators
  // at the same audio-clock deadline. Their original onended handlers free budget.
  if(note.spectralVoice?.releasing)for(const part of note.spectralVoice.parts||[])try{part.osc.stop(stop);}catch(_){}
}
function dbTrackSynthTail(note,ctx){
  dbSynthReleaseTails.add(note);
  while(dbSynthReleaseTails.size>DB_SYNTH_TAIL_CAP){
    const oldest=dbSynthReleaseTails.values().next().value;
    dbSynthReleaseTails.delete(oldest);dbRetireSynthTail(oldest,ctx);
  }
}
function stopNote(frequency) {
  const noteId = String(frequency);
  const note = activeNotes.get(noteId);

  if (!note) return;

if (note.release) {
    note.release();
    activeNotes.delete(noteId);
    return;
}
    
  const ctx = getAudioContext();
  const release = note.dbBindingReleaseSeconds ?? getValue(releaseSlider, 0.5);
  genesisFilterRelease(note,ctx,release);

  dbScheduleSynthRelease(note,ctx.currentTime,Math.max(.001,release));

  for(const src of note.agSources||[])try{src.stop(ctx.currentTime+release+.05);}catch(_){}
  note.oscillatorA.stop(ctx.currentTime + release + 0.05);
  note.oscillatorB.stop(ctx.currentTime + release + 0.05);

  // Keep the polynomial harmonics inside the standard note release tail.
  if (note.polynomialRing) note.polynomialRing.stop(release + 0.05);
  if (note.dbRing) note.dbRing.stop(release + 0.05);
  if (note.dbDrive) note.dbDrive.stop(release + 0.05);
  if (note.dbSH) note.dbSH.stop(release + 0.05);
  if (note.dbGate) note.dbGate.stop(release + 0.05);
  note.spectralVoice?.stop(release + 0.05);

  if (note.resonantField) {
    note.resonantField.stop(release + 0.05);
  }

// ========================================
// FM Resonance — Note Release
// ========================================

if (note.fmModulator) {

// FM Resonance — Independent Release
const fmReleaseNow = ctx.currentTime;

note.fmEnvelope.gain.cancelAndHoldAtTime(fmReleaseNow);
note.fmEnvelope.gain.setTargetAtTime(
    0,
    fmReleaseNow,
    Math.max(0.001, note.fmRelease) / 5
);
    
    const fmStopTime =
        ctx.currentTime + release + 0.05;

    dbStopSynthSource(note.fmModulator, fmStopTime);

    note.fmModulator.onended = () => {
        note.fmModulator.disconnect();
        note.fmEnvelope?.disconnect();
        note.fmDepth?.disconnect();
    };
}
    
if (note.subOscillator) {
  note.subOscillator.stop(ctx.currentTime + release + 0.05);


}
  
if (note.noiseSource) {
  if (note.noiseSource.textureLFO) {
    note.noiseSource.textureLFO.stop(ctx.currentTime + release + 0.05);


  }

  note.noiseSource.stop(ctx.currentTime + release + 0.05);


}
  
  if (note.lfoNodes) {
    dbStopSynthSource(note.lfoNodes.second, ctx.currentTime + release + 0.05);
    dbStopSynthSource(note.lfoNodes.lfo, ctx.currentTime + release + 0.05);


  }

if (note.livingTextureNodes) {
  note.livingTextureNodes.forEach((node) => {
    try {
      if (node.stop) {
        node.stop(ctx.currentTime + release + 0.05);
      }

    } catch (error) {
      // Safe cleanup
    }
  });
}

if (note.unisonOscillators) {
  note.unisonOscillators.forEach(({ osc, gain, pan }) => {
    try {
      dbStopSynthSource(osc, ctx.currentTime + release + 0.05);
    } catch (error) {
      // Safe cleanup
    }
  });
}
  
  // Disconnect the entire voice only after its scheduled envelope tail.
  note.oscillatorA.onended = () => {
    dbSynthReleaseTails.delete(note);
    note.resonantField?.dispose?.();
    note.polynomialRing?.dispose?.();
    const nodes=[note.oscillatorA,note.oscillatorB,note.oscAGain,note.oscBGain,note.filter,note.noteGain,note.stereoPanner,note.spectralHeadroomGain,note.volumeLfo1,note.volumeLfo2,note.fmModulator,note.fmEnvelope,note.fmDepth,
      ...(note.dbInternalNodes||[]),
      note.subOscillator,note.subGain,note.noiseSource,note.noiseGain,note.textureCrossfadeGain,note.dbTextureLayerGate,...(note.dbTextureShaper?.nodes||[]),
      note.noiseSource?.textureLFO,note.noiseSource?.textureLFOGain,note.lfoNodes?.lfo,note.lfoNodes?.lfoGain,
      note.lfoNodes?.second,note.lfoNodes?.secondGain,note.genesisFilterEnv?.src,
      ...(note.genesisCoreGains||[]),...(note.livingTextureNodes||[]),...(note.dbReleaseCleanup||[]),
      ...(note.unisonOscillators||[]).flatMap(x=>[x.osc,x.gain,x.pan])];
    for(const node of nodes)try{node?.disconnect();}catch(_){}
    note.oscillatorA.onended=null;
  };
  dbTrackSynthTail(note,ctx);
  activeNotes.delete(noteId);
  queueMicrotask(()=>dbTextureVizKick());
}

function stopAllNotes() {
  activeNotes.forEach((note, noteId) => {
    stopNote(Number(noteId));
  });
}

function getArpIntervalMs() {
  // 1/4, 1/8, 1/16, 1/32 at the selected BPM.
  return (60000 / arpTempo) / Math.pow(2, arpRate - 1);
}

function getArpNotes() {
  const notes = Array.from(arpHeldNotes).map(Number);

  if (arpMode === "asPlayed") {
    return arpPlayedOrder.filter((note) =>
      arpHeldNotes.has(String(note))
    );
  }

  return notes.sort((a, b) => a - b);
}

function playArpStep() {
  const notes = getArpNotes();

  if (!dreamArpEnabled || notes.length === 0) {
    stopDreamArp();
    return;
  }

  if (arpGateTimer) {
    clearTimeout(arpGateTimer);
    arpGateTimer = null;
  }

  if (arpActiveNote !== null) {
    stopNote(arpActiveNote);
    arpActiveNote = null;
  }

  let note;

if (arpMode === "down") {
  note = notes[(notes.length - 1) - (arpStepIndex % notes.length)];
  arpStepIndex++;
} else if (arpMode === "updown") {
  if (notes.length === 1) {
    note = notes[0];
    arpStepIndex = 0;
    arpDirection = 1;
  } else {
    arpStepIndex = Math.max(0, Math.min(notes.length - 1, arpStepIndex));
    note = notes[arpStepIndex];
    if (arpStepIndex === notes.length - 1) arpDirection = -1;
    else if (arpStepIndex === 0) arpDirection = 1;
    arpStepIndex += arpDirection;
  }
} else if (arpMode === "random") {
  note = notes[Math.floor(Math.random() * notes.length)];
} else {
  note = notes[arpStepIndex % notes.length];
  arpStepIndex++;
}
  playNote(note);

  arpActiveNote = note;

  const gateDuration =
    getArpIntervalMs() * arpGate;

  arpGateTimer = setTimeout(() => {
    if (arpActiveNote !== null) {
      stopNote(arpActiveNote);
      arpActiveNote = null;
    }
  }, gateDuration);
}

  
function startDreamArp() {
  if (arpTimer) return;

  arpStepIndex = 0;
  playArpStep();

  arpTimer = setInterval(playArpStep, getArpIntervalMs());
}

function stopDreamArp() {
  if (arpTimer) {
    clearInterval(arpTimer);
    arpTimer = null;
  }

if (arpGateTimer) {
    clearTimeout(arpGateTimer);
    arpGateTimer = null;
}
  
  if (arpActiveNote !== null) {
    stopNote(arpActiveNote);
    arpActiveNote = null;
  }

  arpStepIndex = 0;
}

function setKeyActive(frequency, active) {
  keys.forEach((key) => {
    if (Number(key.dataset.currentNote) === Number(frequency)) {
      key.classList.toggle("key-active", active);
    }
  });
}

function setKeyLatched(frequency, latched) {
  keys.forEach((key) => {
    if (Number(key.dataset.currentNote) === Number(frequency)) {
      key.classList.toggle("key-latched", latched);
    }
  });
}

function refreshLatchedKeyHighlights() {
  keys.forEach((key) => {
    const frequency = getKeyFrequency(key);
    const noteId = String(frequency);

    key.classList.toggle(
      "key-latched",
      arpHeldNotes.has(noteId)
    );
  });
}

function clearKeyHighlights() {
  keys.forEach((key) => {
    key.classList.remove("key-active");
    key.classList.remove("key-latched");
  });
}

function beginInputNote(frequency) {
    if (dbBindingPress(frequency)) return;
    const noteId = String(frequency);

        // Track physical key movement independently
    // from musical note sustain and Key Latch.
    if (
        toyPianoKeyClickEnabled &&
        currentResonanceSource === "synth" &&
        !dreamArpEnabled
    ) {
        physicallyPressedToyKeys.add(noteId);
    }

    // ========================================
    // Arpeggiator mode
    // ========================================

    if (dreamArpEnabled) {
        if (
            arpLatchEnabled &&
            arpHeldNotes.has(noteId)
        ) {
            arpHeldNotes.delete(noteId);

            arpPlayedOrder =
                arpPlayedOrder.filter(
                    (note) =>
                        note !== Number(frequency)
                );

            refreshLatchedKeyHighlights();

            if (arpHeldNotes.size === 0) {
                stopDreamArp();
            }

            return;
        }

        arpHeldNotes.add(noteId);

        if (
            !arpPlayedOrder.includes(
                Number(frequency)
            )
        ) {
            arpPlayedOrder.push(
                Number(frequency)
            );
        }

        setKeyLatched(frequency, true);
        startDreamArp();
        return;
    }

    // ========================================
    // Independent performance latch
    // ========================================

    if (arpLatchEnabled) {
        if (arpHeldNotes.has(noteId)) {
            arpHeldNotes.delete(noteId);

            stopNote(frequency);

            setKeyLatched(
                frequency,
                false
            );

            return;
        }

        arpHeldNotes.add(noteId);

        setKeyActive(frequency, true);
        setKeyLatched(frequency, true);

        playNote(frequency);

        return;
    }

    // ========================================
    // Normal keyboard behavior
    // ========================================

    setKeyActive(frequency, true);
    playNote(frequency);
    refreshLatchedKeyHighlights();
}


function endInputNote(frequency) {
    if (dbBindingRelease(frequency)) return;

    const noteId = String(frequency);

    // ========================================
    // Music Box Toy Piano — Physical Key Return
    // ========================================

    if (physicallyPressedToyKeys.has(noteId)) {

        physicallyPressedToyKeys.delete(noteId);

        if (
            toyPianoKeyClickEnabled &&
            currentResonanceSource === "synth" &&
            !dreamArpEnabled
        ) {
            playToyPianoKeyReleaseClick();
        }
    }

    setKeyActive(frequency, false);
    // Arpeggiator latch keeps its notes.
    if (dreamArpEnabled) {
        if (arpLatchEnabled) {
            return;
        }

        arpHeldNotes.delete(
            String(frequency)
        );

        setKeyLatched(
            frequency,
            false
        );

        if (arpHeldNotes.size === 0) {
            stopDreamArp();
        }

        return;
    }

    // Independent latch keeps the actual
    // sustained note/chord alive.
    if (arpLatchEnabled) {
        return;
    }

    if (
        currentResonanceSource !== "piano"
    ) {
        stopNote(frequency);
    }

    setKeyActive(frequency, false);
}

function updateKeyboardOctave() {
  dbReleaseAllBindings();
  keys.forEach((key) => {
    const baseFrequency = Number(key.dataset.note);
    const shiftedFrequency =
      baseFrequency * Math.pow(2, octaveShift);

    key.dataset.currentNote =
      shiftedFrequency.toFixed(2);
  });

  if (octaveDisplay) {
  octaveDisplay.textContent =
    `Shift: ${octaveShift > 0 ? "+" : ""}${octaveShift}`;
}

if (!arpLatchEnabled) {
  stopAllNotes();
}

refreshLatchedKeyHighlights();
}

function getKeyFrequency(key) {
  return Number(key.dataset.currentNote || key.dataset.note);
}

function getKeyFromPoint(x, y) {
  const element = document.elementFromPoint(x, y);
  return element && element.classList.contains("key") ? element : null;
}

function startTouchNote(touch) {
  const key = getKeyFromPoint(touch.clientX, touch.clientY);
  if (!key) return;

  activeTouchKeys.set(touch.identifier, key);
  beginInputNote(getKeyFrequency(key));
}

function moveTouchNote(touch) {
  const oldKey = activeTouchKeys.get(touch.identifier);
  const newKey = getKeyFromPoint(touch.clientX, touch.clientY);

  if (!newKey || newKey === oldKey) return;

  if (oldKey) endInputNote(getKeyFrequency(oldKey));

  activeTouchKeys.set(touch.identifier, newKey);
  beginInputNote(getKeyFrequency(newKey));
}

function stopTouchNote(touch) {
  const key = activeTouchKeys.get(touch.identifier);
  if (!key) return;

  endInputNote(getKeyFrequency(key));
  activeTouchKeys.delete(touch.identifier);
}

function bindSlider(slider, callback) {
  if (!slider) return;

  slider.addEventListener("input", () => {
    updateValueDisplays();
    if (callback) callback();
  });
}

// ========================================
// Synth Live Filter Modulation
// ========================================

function updateActiveSynthFilters() {
    if (!audioContext) return;

    const ctx = audioContext;

    const presenceAmount =
        getValue(presenceSlider, 0) / 100;

    const originSettings = getOriginSettings(
        originSelect ? originSelect.value : "pure"
    );

    const baseCutoff =
        getValue(cutoffSlider, 4000) +
        originSettings.filterShift;

    const cutoff =
        Math.max(0, baseCutoff) +
        (presenceAmount * 400);

    const resonance =
        getValue(resonanceSlider, 1) +
        originSettings.resonanceBoost;

    activeNotes.forEach((note) => {
        if (!note.filter) return;

// Live Synth Filter Type
if (filterTypeSelect) {
    note.filter.type = filterTypeSelect.value;
}
        
        note.filter.frequency.setTargetAtTime(
            cutoff,
            ctx.currentTime,
            0.05
        );

        if(note.agSecond){note.agSecond.type=filterTypeSelect?.value==='lowpass'?'lowpass':'allpass';note.agSecond.frequency.setTargetAtTime(Math.max(20,cutoff*1.18),ctx.currentTime,.05);}
        note.filter.Q.setTargetAtTime(
            resonance,
            ctx.currentTime,
            0.05
        );
    });
}

// Live filter slider controls
if (cutoffSlider) {
    cutoffSlider.addEventListener(
        "input",
        updateActiveSynthFilters
    );
}

if (resonanceSlider) {
    resonanceSlider.addEventListener(
        "input",
        updateActiveSynthFilters
    );
}

// Live Filter Type Selection
if (filterTypeSelect) {
    filterTypeSelect.addEventListener(
        "change",
        updateActiveSynthFilters
    );
}

// ========================================
// Synth Live Noise Amount Modulation
// ========================================

function updateActiveSynthNoise() {
    if (!audioContext) return;

    const ctx = audioContext;

    const presenceAmount =
        getValue(presenceSlider, 0) / 100;

    const noiseAmount =
        getValue(noiseAmountSlider, 0) +
        presenceAmount * 0.05;

    const targetNoiseGain =
        (noiseAmount / 100) * 0.08;

    activeNotes.forEach((note) => {
        if (!note.noiseGain || !note.oscillatorA) return;

        note.noiseGain.gain.setTargetAtTime(
            targetNoiseGain,
            ctx.currentTime,
            0.05
        );
        dbTextureApplyVoice(note,ctx,dbTextureRead(),getValue(noiseAmountSlider,0));
    });
    dbTextureDisplay();
}

// Live Noise Amount slider control
if (noiseAmountSlider) {
    noiseAmountSlider.addEventListener(
        "input",
        updateActiveSynthNoise
    );
}

// ========================================
// Synth Live Living Texture Switching
// ========================================

function updateActiveSynthTexture() {
    if (!audioContext || !noiseTypeSelect) return;

    const ctx = audioContext;
    const now = ctx.currentTime;
    const selectedTextureType = noiseTypeSelect.value;

    activeNotes.forEach((note) => {

        // Synth voices only
        if (
            !note.oscillatorA ||
            !note.noiseSource ||
            !note.textureCrossfadeGain ||
            !note.noiseGain
        ) return;

        // Do nothing if texture hasn't changed
        if (note.textureType === selectedTextureType) return;

        const oldSource = note.noiseSource;
        const oldCrossfadeGain = note.textureCrossfadeGain;

        // Create replacement texture
        const newSource = ctx.createBufferSource();
        const newCrossfadeGain = ctx.createGain();

        newSource.buffer = createNoiseBuffer(
            ctx,
            selectedTextureType, true
        );

        newSource.loop = true;

        newCrossfadeGain.gain.setValueAtTime(
            0,
            now
        );

        newSource.connect(newCrossfadeGain);
        newCrossfadeGain.connect(note.noiseGain);
        if(note.dbTextureShaper)newCrossfadeGain.connect(note.dbTextureShaper.input);

        newSource.start(now, Math.random()*newSource.buffer.duration);

        // Smooth crossfade
        oldCrossfadeGain.gain.cancelScheduledValues(now);

        oldCrossfadeGain.gain.setTargetAtTime(
            0,
            now,
            0.05
        );

        newCrossfadeGain.gain.setTargetAtTime(
            1,
            now,
            0.05
        );

        // Fade legacy motion before retiring it. Shaping modes need no extra LFOs.
        dbTextureRetireMotion(note,ctx);
        if(note.dbTextureSettings?.dbTextureMode==='layer')note.livingTextureNodes=createLivingTextureMotion(ctx,selectedTextureType,note.noiseGain,note.filter,note.stereoPanner);

        // Update the active Synth voice
        note.noiseSource = newSource;
        note.textureCrossfadeGain = newCrossfadeGain;
        note.textureType = selectedTextureType;
        dbTextureApplyVoice(note,ctx,note.dbTextureSettings,getValue(noiseAmountSlider,0));
        dbTextureVizKick();

        // Stop and disconnect the previous texture
        oldSource.stop(now + 0.25);

        oldSource.addEventListener("ended", () => {
            oldSource.disconnect();
            oldCrossfadeGain.disconnect();
        }, { once: true });

    });
}

// Live Texture Type dropdown
if (noiseTypeSelect) {
    noiseTypeSelect.addEventListener(
        "change",
        updateActiveSynthTexture
    );
}

bindSlider(masterVolume, () => {
  const ctx = getAudioContext();
  masterGain.gain.setTargetAtTime(Number(masterVolume.value), ctx.currentTime, 0.01);
});

bindSlider(reverbMixSlider, () => {
  const ctx = getAudioContext();
  const mix = Number(reverbMixSlider.value);
  dryGain.gain.setTargetAtTime((1 - mix)*g9DryScale(), ctx.currentTime, 0.01);
  reverbWetGain.gain.setTargetAtTime(mix, ctx.currentTime, 0.01);
});

let dbReverbSwapTimer = null, dbReverbCommitTimer = null;
function dbRequestReverbSwap(debounce=0) {
  if (!audioContext || !reverbNode) return;
  clearTimeout(dbReverbSwapTimer); clearTimeout(dbReverbCommitTimer);
  dbReverbSwapTimer=setTimeout(()=>{
    const ctx=audioContext;
    const desiredKey=String(Number(reverbDecaySlider.value))+':'+g8State.space;
    if(g9ImpulseCache?.ctx===ctx && g9ImpulseCache.key===desiredKey && reverbNode.buffer===g9ImpulseCache.buffer){
      reverbWetGain.gain.setTargetAtTime(Number(reverbMixSlider.value),ctx.currentTime,.025);return;
    }
    reverbWetGain.gain.setTargetAtTime(0,ctx.currentTime,.008);
    dbReverbCommitTimer=setTimeout(()=>{
      if(ctx!==audioContext)return;
      reverbNode.buffer=createReverbImpulse(ctx,Number(reverbDecaySlider.value));
      reverbWetGain.gain.setTargetAtTime(Number(reverbMixSlider.value),ctx.currentTime,.04);
    },70);
  },debounce);
}
bindSlider(reverbDecaySlider, () => {
  getAudioContext(); dbRequestReverbSwap(120);
});

bindSlider(delayMixSlider, () => {
  const ctx = getAudioContext();
  const mix = Number(delayMixSlider.value);
  delayDryGain.gain.setTargetAtTime((1 - mix)*g9DryScale(), ctx.currentTime, 0.01);
  delayWetGain.gain.setTargetAtTime(mix, ctx.currentTime, 0.01);
});

bindSlider(delayTimeSlider, () => {
  const ctx = getAudioContext();
  delayNode.delayTime.setTargetAtTime(Number(delayTimeSlider.value), ctx.currentTime, 0.01);
});

bindSlider(delayFeedbackSlider, () => {
  const ctx = getAudioContext();
  delayFeedbackGain.gain.setTargetAtTime(
    Number(delayFeedbackSlider.value),
    ctx.currentTime,
    0.01
  );
});

[
  oscBLevelSlider,
  oscBDetuneSlider,
  attackSlider,
  decaySlider,
  sustainSlider,
  releaseSlider,
  cutoffSlider,
  resonanceSlider,
  lfoRateSlider,
  lfoAmountSlider,
  driftSlider,
  stereoWidthSlider,
  voiceSpreadSlider,
  noiseAmountSlider,
  glideTimeSlider,
  waveFusionSlider,
  presenceSlider,
  subLevelSlider,
].forEach((slider) => bindSlider(slider));

if (voiceSpreadSlider) {
  voiceSpreadSlider.addEventListener("input", updateValueDisplays);
}

if (stereoWidthSlider) {
  stereoWidthSlider.addEventListener("input", updateActiveResonantFields);
}

if (waveFusionCurveSelect) {
    waveFusionCurveSelect.addEventListener(
        "change",
        updateValueDisplays
    );
}

if (originSelect) {
    originSelect.addEventListener(
        "change",
        () => {
            // Placeholder for future Origin engine
        }
    );
}

// ========================================
// SHADOW REALMS — Factory Synth Patch Library
// 32 instrument patches; NO synthesis-engine/audio-routing changes.
// Each patch resets EVERY relevant Synth control to avoid settings leaking
// from a previously loaded sound. The browser categorizes by presetBanks.
// ========================================
const shadowRealmDefaults = {
  "waveform": "triangle",
  "waveformB": "sine",
  "origin": "pure",
  "waveFusion": 35,
  "waveFusionCurve": "smooth",
  "dreamMorphMotion": false,
  "subWaveform": "sine",
  "subLevel": 0,
  "oscBLevel": 0.3,
  "oscBDetune": 5,
  "voiceSpread": 20,
  "beatTrackingMode": "natural",
  "beatRate": 0.5,
  "beatTempo": 120,
  "beatDivision": 1,
  "noiseType": "dark",
  "noiseAmount": 0,
  "drift": 8,
  "stereoWidth": 30,
  "deepDreamOrbit": false,
  "coherence": 0,
  "decoherence": 0,
  "fmAmount": 0,
  "fmRatio": 3.5,
  "fmAttack": 0.01,
  "fmDecay": 0.8,
  "fmSustain": 0,
  "fmRelease": 0.3,
  "attack": 0.06,
  "decay": 0.65,
  "sustain": 0.65,
  "release": 1.6,
  "filterType": "lowpass",
  "cutoff": 2500,
  "resonance": 2.0,
  "lfoRate": 0.4,
  "lfoAmount": 0,
  "lfoDestination": "filter",
  "reverbMix": 0.25,
  "reverbDecay": 3,
  "delayMix": 0.12,
  "delayTime": 0.4,
  "delayFeedback": 0.22,
  "masterVolume": 0.2,
  "presence": 25,
  "glideEnabled": false,
  "glideTime": 0.12
};
const shadowRealmCategoryDefaults = {
  "leads": {
    "waveform": "trapezoid",
    "waveformB": "sawtooth",
    "oscBLevel": 0.32,
    "subLevel": 15,
    "voiceSpread": 26,
    "attack": 0.08,
    "decay": 0.7,
    "sustain": 0.74,
    "release": 1.6,
    "cutoff": 2100,
    "resonance": 3,
    "lfoRate": 0.4,
    "lfoAmount": 90,
    "reverbMix": 0.38,
    "reverbDecay": 4,
    "delayMix": 0.24,
    "delayTime": 0.37,
    "delayFeedback": 0.3,
    "masterVolume": 0.19,
    "presence": 40
  },
  "bass": {
    "waveform": "sawtooth",
    "waveformB": "triangle",
    "oscBLevel": 0.25,
    "subLevel": 52,
    "voiceSpread": 8,
    "attack": 0.02,
    "decay": 0.32,
    "sustain": 0.65,
    "release": 0.48,
    "cutoff": 1000,
    "resonance": 2.4,
    "lfoRate": 1.5,
    "lfoAmount": 0,
    "reverbMix": 0.12,
    "reverbDecay": 2,
    "delayMix": 0.03,
    "delayTime": 0.22,
    "delayFeedback": 0.16,
    "masterVolume": 0.18,
    "presence": 28
  },
  "pads": {
    "waveform": "triangle",
    "waveformB": "sawtooth",
    "oscBLevel": 0.42,
    "subLevel": 18,
    "oscBDetune": 8,
    "voiceSpread": 58,
    "attack": 1.25,
    "decay": 1.5,
    "sustain": 0.83,
    "release": 4.3,
    "cutoff": 1900,
    "resonance": 2.7,
    "lfoRate": 0.2,
    "lfoAmount": 175,
    "noiseType": "air",
    "noiseAmount": 12,
    "drift": 21,
    "stereoWidth": 67,
    "deepDreamOrbit": true,
    "reverbMix": 0.66,
    "reverbDecay": 6,
    "delayMix": 0.28,
    "delayTime": 0.62,
    "delayFeedback": 0.31,
    "masterVolume": 0.15,
    "presence": 42
  },
  "textures": {
    "waveform": "triangle",
    "waveformB": "square",
    "oscBLevel": 0.16,
    "subLevel": 0,
    "oscBDetune": 11,
    "voiceSpread": 12,
    "attack": 0.03,
    "decay": 0.6,
    "sustain": 0.25,
    "release": 1.3,
    "cutoff": 3000,
    "resonance": 4,
    "lfoRate": 2,
    "lfoAmount": 180,
    "noiseType": "machine",
    "noiseAmount": 65,
    "drift": 18,
    "stereoWidth": 55,
    "deepDreamOrbit": true,
    "reverbMix": 0.56,
    "reverbDecay": 5,
    "delayMix": 0.25,
    "delayTime": 0.36,
    "delayFeedback": 0.32,
    "masterVolume": 0.16,
    "presence": 30
  }
};
function shadowRealmSettings(category, changes) {
  return {
    ...shadowRealmDefaults,
    ...shadowRealmCategoryDefaults[category],
    ...changes
  };
}

const presetBanks = {
  signature: {
      
    dreamPad: {
      name: "Dream Pad",
      settings: {
        waveform: "sine",
        waveformB: "triangle",
        oscBLevel: 0.3,
        oscBDetune: 5,
        voiceSpread: 40,
        attack: 1.8,
        decay: 1.2,
        sustain: 0.8,
        release: 3.5,
        filterType: "lowpass",
        cutoff: 1800,
        resonance: 2,
        lfoRate: 0.4,
        lfoAmount: 150,
        lfoDestination: "filter",
        reverbMix: 0.65,
        reverbDecay: 5,
        delayMix: 0.25,
        delayTime: 0.45,
        delayFeedback: 0.35,
        masterVolume: 0.2,
      },
    },
   
    theWell: {
      name: "The Well",
      settings: {
        waveform: "triangle",
        waveformB: "sine",
        oscBLevel: 0.4,
        oscBDetune: -7,
        voiceSpread: 40,
        attack: 0.8,
        decay: 1,
        sustain: 0.7,
        release: 4,
        filterType: "lowpass",
        cutoff: 1200,
        resonance: 4,
        lfoRate: 0.3,
        lfoAmount: 250,
        lfoDestination: "filter",
        reverbMix: 0.8,
        reverbDecay: 6,
        delayMix: 0.4,
        delayTime: 0.55,
        delayFeedback: 0.4,
        masterVolume: 0.18,
      },
    },
   
    abyss: {
      name: "Abyss",
      settings: {
        waveform: "sawtooth",
        waveformB: "sawtooth",
        oscBLevel: 0.25,
        oscBDetune: 12,
        voiceSpread: 40,
        attack: 0.05,
        decay: 0.5,
        sustain: 0.6,
        release: 2.5,
        filterType: "lowpass",
        cutoff: 700,
        resonance: 7,
        lfoRate: 0.2,
        lfoAmount: 400,
        lfoDestination: "filter",
        reverbMix: 0.7,
        reverbDecay: 5.5,
        delayMix: 0.5,
        delayTime: 0.65,
        delayFeedback: 0.5,
        masterVolume: 0.16,
      },
    },
   
    resonantDoorway: {
      name: "Resonant Doorway",
      settings: {
        waveform: "triangle",
        waveformB: "sawtooth",
        oscBLevel: 0.35,
        oscBDetune: 7,
        voiceSpread: 40,
        attack: 0.2,
        decay: 0.8,
       sustain: 0.8,
        release: 2,
        filterType: "lowpass",
        cutoff: 2500,
        resonance: 5,
        lfoRate: 2,
        lfoAmount: 200,
        lfoDestination: "filter",
        reverbMix: 0.55,
        reverbDecay: 4,
        delayMix: 0.3,
        delayTime: 0.38,
        delayFeedback: 0.35,
        masterVolume: 0.2,
      },
    },
  
    falling: {
      name: "Falling",
      settings: {
        waveform: "sine",
        waveformB: "triangle",
        oscBLevel: 0.45,
        oscBDetune: -12,
        voiceSpread: 40,
        attack: 3,
        decay: 2,
        sustain: 0.5,
        release: 5,
        filterType: "lowpass",
        cutoff: 900,
        resonance: 3,
        lfoRate: 0.1,
        lfoAmount: 500,
        lfoDestination: "filter",
        reverbMix: 0.9,
        reverbDecay: 7,
        delayMix: 0.45,
        delayTime: 0.75,
        delayFeedback: 0.45,
        masterVolume: 0.15,
      },
    },

    voidGate: {
      name: "Void Gate",
      settings: {
        waveform: "sawtooth",
        waveformB: "triangle",
        oscBLevel: 0.28,
        oscBDetune: -9,
        voiceSpread: 40,
        attack: 2.5,
        decay: 1.8,
        sustain: 0.75,
        release: 5.5,
        filterType: "lowpass",
        cutoff: 650,
        resonance: 6,
        lfoRate: 0.15,
        lfoAmount: 450,
        lfoDestination: "filter",
        reverbMix: 0.88,
        reverbDecay: 7,
        delayMix: 0.42,
        delayTime: 0.68,
        delayFeedback: 0.48,
        masterVolume: 0.16,
      },
    },

    astralPiano: {
      name: "Astral Piano",
      settings: {
        waveform: "triangle",
        waveformB: "sine",
        oscBLevel: 0.22,
        oscBDetune: 4,
        voiceSpread: 40,
        attack: 0.03,
        decay: 1.4,
        sustain: 0.35,
        release: 2.8,
        filterType: "lowpass",
        cutoff: 3200,
        resonance: 2,
        lfoRate: 0.25,
        lfoAmount: 80,
        lfoDestination: "filter",
        reverbMix: 0.7,
        reverbDecay: 5,
        delayMix: 0.32,
        delayTime: 0.42,
        delayFeedback: 0.28,
        masterVolume: 0.2,
      },
    },

    portalKey: {
      name: "Portal Key",
      settings: {
        waveform: "square",
        waveformB: "triangle",
        oscBLevel: 0.3,
        oscBDetune: 7,
        voiceSpread: 40,
        attack: 0.08,
        decay: 0.9,
        sustain: 0.55,
        release: 2.2,
        filterType: "lowpass",
        cutoff: 2100,
        resonance: 5,
        lfoRate: 1.2,
        lfoAmount: 180,
        lfoDestination: "filter",
        reverbMix: 0.62,
        reverbDecay: 4.5,
        delayMix: 0.45,
        delayTime: 0.5,
        delayFeedback: 0.4,
        masterVolume: 0.18,
      },
    },

    cathedral: {
      name: "Cathedral",
      settings: {
        waveform: "sine",
        waveformB: "triangle",
        oscBLevel: 0.35,
        oscBDetune: -5,
        voiceSpread: 40,
        attack: 2.2,
        decay: 2,
        sustain: 0.85,
        release: 6,
        filterType: "lowpass",
        cutoff: 1400,
        resonance: 3,
        lfoRate: 0.18,
        lfoAmount: 220,
        lfoDestination: "filter",
        reverbMix: 0.95,
        reverbDecay: 8,
        delayMix: 0.28,
        delayTime: 0.6,
        delayFeedback: 0.32,
        masterVolume: 0.17,
      },
    },

    ancientMachine: {
      name: "Ancient Machine",
      settings: {
        waveform: "sawtooth",
        waveformB: "square",
        oscBLevel: 0.32,
        oscBDetune: 11,
        voiceSpread: 40,
        attack: 0.12,
        decay: 0.7,
        sustain: 0.65,
        release: 1.8,
        filterType: "lowpass",
        cutoff: 1800,
        resonance: 8,
        lfoRate: 3.5,
        lfoAmount: 260,
        lfoDestination: "filter",
        reverbMix: 0.55,
        reverbDecay: 4,
        delayMix: 0.5,
        delayTime: 0.33,
        delayFeedback: 0.55,
        masterVolume: 0.18,
      },
    },
  },

  keys: {
     
  crystalMemory: {
    name: "Crystal Memory",
    collection: "Dream Memories",
    engine: "synth",

    settings: {
      waveform: "sine",
      waveformB: "trapezoid",

      oscBLevel: 0.38,
      oscBDetune: 0,

      subWaveform: "sine",
      subLevel: 0,

      waveFusion: 72,
      waveFusionCurve: "bright",
      dreamMorphMotion: false,

      origin: "glass",
      presence: 5,
      voiceSpread: 8,

      attack: 0.008,
      decay: 0.85,
      sustain: 0.12,
      release: 1.8,

      filterType: "lowpass",
      cutoff: 6500,
      resonance: 1.2,

      lfoRate: 0.35,
      lfoAmount: 18,
      lfoDestination: "filter",

      noiseType: "air",
      noiseAmount: 0,

      drift: 0,
      stereoWidth: 20,
      deepDreamOrbit: false,

      glideEnabled: false,
      glideTime: 0.12,

      reverbMix: 0.34,
      reverbDecay: 3.7,

      delayMix: 0.12,
      delayTime: 0.32,
      delayFeedback: 0.16,

      masterVolume: 0.17,
    },
  },

astralKeys: {
    name: "Astral Keys",
    collection: "Celestial Dreams",
    engine: "synth",

    settings: {
        waveform: "sine",
        waveformB: "triangle",

        oscBLevel: 0.42,
        oscBDetune: 9,

        subWaveform: "sine",
        subLevel: 0,

        waveFusion: 58,
        waveFusionCurve: "bright",
        dreamMorphMotion: true,

        origin: "glass",
        presence: 12,
        voiceSpread: 24,

        attack: 0.045,
        decay: 1.4,
        sustain: 0.28,
        release: 3.6,

        filterType: "lowpass",
        cutoff: 9200,
        resonance: 1.4,

        lfoRate: 0.18,
        lfoAmount: 65,
        lfoDestination: "filter",

        noiseType: "air",
        noiseAmount: 1,

        drift: 1.5,
        stereoWidth: 48,
        deepDreamOrbit: true,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.48,
        reverbDecay: 5.2,

        delayMix: 0.14,
        delayTime: 0.42,
        delayFeedback: 0.20,

        masterVolume: 0.18,
    },
},

 midnightKeys: {
    name: "Midnight Keys",
    collection: "Dream Memories",
    engine: "synth",

    settings: {
        waveform: "triangle",
        waveformB: "sine",

        oscBLevel: 0.46,
        oscBDetune: 3,

        subWaveform: "sine",
        subLevel: 8,

        waveFusion: 38,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        origin: "hollow",
        presence: 18,
        voiceSpread: 12,

        attack: 0.035,
        decay: 0.48,
        sustain: 0.62,
        release: 0.85,

        filterType: "lowpass",
        cutoff: 3100,
        resonance: 0.8,

        lfoRate: 0.24,
        lfoAmount: 8,
        lfoDestination: "filter",

        noiseType: "dark",
        noiseAmount: 1,

        drift: 1.2,
        stereoWidth: 22,
        deepDreamOrbit: false,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.22,
        reverbDecay: 2.8,

        delayMix: 0.06,
        delayTime: 0.28,
        delayFeedback: 0.12,

        masterVolume: 0.19,
    },
},     

// ========================================
// After Hours
// Neon Realms — Warm Electric Piano
// ========================================

afterHours: {
    name: "After Hours",
    collection: "Neon Realms",
    engine: "synth",

    settings: {

        // ========================================
        // Mechanical Action
        // ========================================

        mechanicalKeyClick: false,

        // ========================================
        // Primary Oscillators
        // ========================================

        waveform: "sine",
        waveformB: "triangle",

        oscBLevel: 0.46,
        oscBDetune: 4,

        // ========================================
        // Sub Oscillator
        // ========================================

        subWaveform: "sine",
        subLevel: 3,

        // ========================================
        // Wave Fusion
        // ========================================

        waveFusion: 38,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        // ========================================
        // Origin / Presence / Voice Spread
        // ========================================

        origin: "vintage",
        presence: 12,
        voiceSpread: 8,

        // ========================================
        // Amplitude Envelope
        // ========================================

        attack: 0.012,
        decay: 1.25,
        sustain: 0.22,
        release: 1.45,

        // ========================================
        // Filter
        // ========================================

        filterType: "lowpass",
        cutoff: 3900,
        resonance: 0.8,

        // ========================================
        // LFO
        // ========================================

        lfoRate: 0.28,
        lfoAmount: 0,
        lfoDestination: "filter",

        // ========================================
        // Noise / Drift
        // ========================================

        noiseType: "air",
        noiseAmount: 0,

        drift: 0.6,

        // ========================================
        // Stereo / Motion
        // ========================================

        stereoWidth: 24,
        deepDreamOrbit: false,

        // ========================================
        // Glide
        // ========================================

        glideEnabled: false,
        glideTime: 0.12,

        // ========================================
        // Reverb
        // ========================================

        reverbMix: 0.23,
        reverbDecay: 2.9,

        // ========================================
        // Delay
        // ========================================

        delayMix: 0,
        delayTime: 0.32,
        delayFeedback: 0,

        // ========================================
        // Master Output
        // ========================================

        masterVolume: 0.19,

    },
},

// ========================================
// Late Night Cabaret
// Neon Realms — Theatrical Electric Piano
// ========================================

lateNightCabaret: {
    name: "Late Night Cabaret",
    collection: "Neon Realms",
    engine: "synth",

    settings: {
 // FM Resonance — Crystalline Electric Piano
    fmAmount: 30,
       
        // ========================================
        // Mechanical Action
        // ========================================

        mechanicalKeyClick: false,

        // ========================================
        // Oscillator Character
        // ========================================

        waveform: "triangle",
        waveformB: "sine",

        oscBLevel: 0.52,
        oscBDetune: 7,

        // ========================================
        // Sub Oscillator
        // ========================================

        subWaveform: "sine",
        subLevel: 5,

        // ========================================
        // Wave Fusion
        // ========================================

        waveFusion: 42,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        // ========================================
        // Origin / Presence
        // ========================================

        origin: "vintage",
        presence: 19,
        voiceSpread: 14,

        // ========================================
        // Amplitude Envelope
        // ========================================

        attack: 0.008,
        decay: 1.65,
        sustain: 0.26,
        release: 1.85,

        // ========================================
        // Filter
        // ========================================

        filterType: "lowpass",
        cutoff: 4500,
        resonance: 1.15,

        // ========================================
        // LFO
        // ========================================

        lfoRate: 0.38,
        lfoAmount: 4,
        lfoDestination: "filter",

        // ========================================
        // Noise / Drift
        // ========================================

        noiseType: "air",
        noiseAmount: 0,

        drift: 1.1,

        // ========================================
        // Stereo / Motion
        // ========================================

        stereoWidth: 36,
        deepDreamOrbit: false,

        // ========================================
        // Glide
        // ========================================

        glideEnabled: false,
        glideTime: 0.12,

        // ========================================
        // Reverb
        // ========================================

        reverbMix: 0.29,
        reverbDecay: 3.5,

        // ========================================
        // Delay
        // ========================================

        delayMix: 0,
        delayTime: 0.34,
        delayFeedback: 0,

        // ========================================
        // Master Output
        // ========================================

        masterVolume: 0.18,

    },
},
      
neonPulse: {
    name: "Neon Pulse",
    collection: "Neon Realms",
    engine: "synth",

    settings: {
        waveform: "sawtooth",
        waveformB: "square",

        oscBLevel: 0.34,
        oscBDetune: 5,

        subWaveform: "sine",
        subLevel: 12,

        waveFusion: 46,
        waveFusionCurve: "bright",
        dreamMorphMotion: false,

        origin: "metal",
        presence: 24,
        voiceSpread: 10,

        attack: 0.006,
        decay: 0.24,
        sustain: 0.48,
        release: 0.32,

        filterType: "lowpass",
        cutoff: 4800,
        resonance: 2.2,

        lfoRate: 4.2,
        lfoAmount: 28,
        lfoDestination: "filter",

        noiseType: "machine",
        noiseAmount: 1,

        drift: 0,
        stereoWidth: 28,
        deepDreamOrbit: false,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.16,
        reverbDecay: 2.2,

        delayMix: 0.18,
        delayTime: 0.25,
        delayFeedback: 0.24,

        masterVolume: 0.15,
    },
},

forgottenIvory: {
    name: "Forgotten Ivory",
    collection: "Forgotten Realms",
    engine: "synth",

    settings: {
        waveform: "triangle",
        waveformB: "sine",

        oscBLevel: 0.16,
        oscBDetune: 2,

        subWaveform: "sine",
        subLevel: 0,

        waveFusion: 24,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        origin: "wood",
        presence: 14,
        voiceSpread: 4,

        attack: 0.005,
        decay: 0.72,
        sustain: 0.08,
        release: 0.38,

        filterType: "lowpass",
        cutoff: 3900,
        resonance: 1.1,

        lfoRate: 0.2,
        lfoAmount: 0,
        lfoDestination: "filter",

        noiseType: "dust",
        noiseAmount: 0,

        drift: 0,
        stereoWidth: 14,
        deepDreamOrbit: false,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.24,
        reverbDecay: 3.2,

        delayMix: 0,
        delayTime: 0.3,
        delayFeedback: 0,

        masterVolume: 0.18,
    },
},

etherealGlass: {
    name: "Ethereal Glass",
    collection: "Celestial Dreams",
    engine: "synth",

    settings: {
        waveform: "sine",
        waveformB: "triangle",

        oscBLevel: 0.52,
        oscBDetune: 7,

        subWaveform: "sine",
        subLevel: 0,

        waveFusion: 64,
        waveFusionCurve: "bright",
        dreamMorphMotion: true,

        origin: "glass",
        presence: 20,
        voiceSpread: 18,

        attack: 0.018,
        decay: 1.1,
        sustain: 0.52,
        release: 2.6,

        filterType: "lowpass",
        cutoff: 7800,
        resonance: 1.8,

        lfoRate: 0.28,
        lfoAmount: 22,
        lfoDestination: "filter",

        noiseType: "air",
        noiseAmount: 0,

        drift: 0.8,
        stereoWidth: 36,
        deepDreamOrbit: false,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.32,
        reverbDecay: 3.8,

        delayMix: 0.08,
        delayTime: 0.36,
        delayFeedback: 0.12,

        masterVolume: 0.17,
    },
},

liquidMemory: {
    name: "Liquid Memory",
    collection: "Dream Memories",
    engine: "synth",

    settings: {
        waveform: "sine",
        waveformB: "triangle",

        oscBLevel: 0.32,
        oscBDetune: -5,

        subWaveform: "sine",
        subLevel: 0,

        waveFusion: 42,
        waveFusionCurve: "smooth",
        dreamMorphMotion: true,

        origin: "hollow",
        presence: 12,
        voiceSpread: 8,

        attack: 0.012,
        decay: 0.95,
        sustain: 0.16,
        release: 1.6,

        filterType: "lowpass",
        cutoff: 4200,
        resonance: 1.6,

        lfoRate: 0.45,
        lfoAmount: 24,
        lfoDestination: "filter",

        noiseType: "air",
        noiseAmount: 0,

        drift: 0.6,
        stereoWidth: 42,
        deepDreamOrbit: true,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.38,
        reverbDecay: 4.8,

        delayMix: 0.26,
        delayTime: 0.38,
        delayFeedback: 0.34,

        masterVolume: 0.16,
    },
},

musicBoxToyPiano: {
    name: "Music Box Toy Piano",
    collection: "Forgotten Realms",
    engine: "synth",

    settings: {
    mechanicalKeyClick: true,

    waveform: "triangle",
    waveformB: "square",
        
        oscBLevel: 0.12,
        oscBDetune: 4,

        subWaveform: "sine",
        subLevel: 0,

        waveFusion: 18,
        waveFusionCurve: "bright",
        dreamMorphMotion: false,

        origin: "metal",
        presence: 50,
        voiceSpread: 3,

        attack: 0.005,
        decay: 1.00,
        sustain: 0.10,
        release: 2.00,
        
        filterType: "highpass",
        cutoff: 1400,
        resonance: 7.0,

        lfoRate: 0.2,
        lfoAmount: 0,
        lfoDestination: "filter",

        noiseType: "dust",
        noiseAmount: 0,

        drift: 0,
        stereoWidth: 12,
        deepDreamOrbit: false,

        glideEnabled: false,
        glideTime: 0.12,

        reverbMix: 0.30,
        reverbDecay: 3.0,

        delayMix: 0,
        delayTime: 0.3,
        delayFeedback: 0,

        masterVolume: 0.16,
    },
},

// ========================================
// Antique Wooden Toy Piano
// Forgotten Realms — Experimental
// ========================================

antiqueWoodenToyPiano: {
    name: "Antique Wooden Toy Piano",
    collection: "Forgotten Realms",
    engine: "synth",

            settings: {

           mechanicalKeyClick: true,
           mechanicalKeyDownGain: 1.00,
           mechanicalKeyDownFrequency: 650,
           mechanicalKeyReleaseGain: 0.35,
                
        // ========================================
        // Primary Oscillators
        // ========================================

        waveform: "triangle",
        waveformB: "square",

        oscBLevel: 0.10,
        oscBDetune: 2,

        // ========================================
        // Sub Oscillator
        // ========================================

        subWaveform: "sine",
        subLevel: 0,

        // ========================================
        // Wave Fusion
        // ========================================

        waveFusion: 14,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        // ========================================
        // Origin / Presence / Voice Spread
        // ========================================

        origin: "vintage",
        presence: 18,
        voiceSpread: 2,

        // ========================================
        // Amplitude Envelope
        // ========================================

        attack: 0.005,
        decay: 1.15,
        sustain: 0.08,
        release: 1.65,

        // ========================================
        // Filter
        // ========================================

        filterType: "lowpass",
        cutoff: 3300,
        resonance: 0.8,

        // ========================================
        // LFO
        // ========================================

        lfoRate: 0.2,
        lfoAmount: 0,
        lfoDestination: "filter",

        // ========================================
        // Noise / Drift
        // ========================================

        noiseType: "dust",
        noiseAmount: 0,

        drift: 0,

        // ========================================
        // Stereo / Motion
        // ========================================

        stereoWidth: 10,
        deepDreamOrbit: false,

        // ========================================
        // Glide
        // ========================================

        glideEnabled: false,
        glideTime: 0.12,

        // ========================================
        // Reverb
        // ========================================

        reverbMix: 0.14,
        reverbDecay: 1.9,

        // ========================================
        // Delay
        // ========================================

        delayMix: 0,
        delayTime: 0.3,
        delayFeedback: 0,

        // ========================================
        // Master Output
        // ========================================

        masterVolume: 0.16,

    },
},

// ========================================
// Weeping Lullaby
// Forgotten Realms — Ghostly Toy Piano
// ========================================

weepingLullaby: {
    name: "Weeping Lullaby",
    collection: "Forgotten Realms",
    engine: "synth",

    settings: {

        // ========================================
        // Mechanical Toy Piano Character
        // ========================================

        mechanicalKeyClick: true,
        mechanicalKeyDownGain: 0.22,
        mechanicalKeyDownFrequency: 950,

        // ========================================
        // Primary Oscillators
        // ========================================

        waveform: "triangle",
        waveformB: "square",

        oscBLevel: 0.10,
        oscBDetune: 5,

        // ========================================
        // Sub Oscillator
        // ========================================

        subWaveform: "sine",
        subLevel: 0,

        // ========================================
        // Wave Fusion
        // ========================================

        waveFusion: 18,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        // ========================================
        // Origin / Presence / Voice Spread
        // ========================================

        origin: "vintage",
        presence: 12,
        voiceSpread: 65,

        // ========================================
        // Amplitude Envelope
        // ========================================

        attack: 0.005,
        decay: 1.35,
        sustain: 0.08,
        release: 2.40,

        // ========================================
        // Filter
        // ========================================

        filterType: "lowpass",
        cutoff: 3300,
        resonance: 0.8,

        // ========================================
        // LFO
        // ========================================

        lfoRate: 0.2,
        lfoAmount: 0,
        lfoDestination: "filter",

        // ========================================
        // Noise / Drift
        // ========================================

        noiseType: "air",
        noiseAmount: 0,

        drift: 7,

        // ========================================
        // Stereo / Motion
        // ========================================

        stereoWidth: 75,
        deepDreamOrbit: true,

        // ========================================
        // Glide
        // ========================================

        glideEnabled: false,
        glideTime: 0.12,

        // ========================================
        // Reverb
        // ========================================

        reverbMix: 0.35,
        reverbDecay: 4.5,

        // ========================================
        // Delay
        // ========================================

        delayMix: 0,
        delayTime: 0.3,
        delayFeedback: 0,

        // ========================================
        // Master Output
        // ========================================

        masterVolume: 0.16,

    },
},
      
grandPiano: {
    name: "Grand Piano",
    engine: "piano",

    settings: {
        attack: 0.02,
        decay: 1.8,
        sustain: 0.25,
        release: 2.8,

        origin: "pure",
        presence: 10,

        waveFusion: 0,
        waveFusionCurve: "smooth",
        dreamMorphMotion: false,

        noiseType: "air",
        noiseAmount: 0,
        drift: 0,
        stereoWidth: 30,
        deepDreamOrbit: false,

        reverbMix: 0.08,
        reverbDecay: 2.4,

        delayMix: 0,
        delayTime: 0.2,
        delayFeedback: 0,

        masterVolume: 0.8,
        soundboardBloom: 1.0,
    },
},

dreamGrand: {
    name: "Dream Grand",
    engine: "piano",

    settings: {
        attack: 0.035,
        decay: 2.6,
        sustain: 0.32,
        release: 4.2,

        origin: "dream",
        presence: 24,

        waveFusion: 22,
        waveFusionCurve: "smooth",
        dreamMorphMotion: true,

        noiseType: "air",
        noiseAmount: 4,
        drift: 5,
        stereoWidth: 58,
        deepDreamOrbit: true,

        reverbMix: 0.58,
        reverbDecay: 6.2,

        delayMix: 0.1,
        delayTime: 0.48,
        delayFeedback: 0.16,

        masterVolume: 0.8,
        soundboardBloom: 2.5,
    },
},
      
  reunited: {
  name: "Reunited",
  collection: "Dream Memories",
  settings: {
      waveform: "triangle",
      waveformB: "sine",
      oscBLevel: 0.18,
      oscBDetune: 2,
      voiceSpread: 22,

      attack: 0.008,
      decay: 1.9,
      sustain: 0.30,
      release: 2.8,

      filterType: "lowpass",
      cutoff: 5600,
      resonance: 0.7,

      lfoRate: 0.02,
      lfoAmount: 4,
      lfoDestination: "filter",

      noiseType: "air",
      noiseAmount: 2,
      drift: 3,
      stereoWidth: 30,

      reverbMix: 0.18,
      reverbDecay: 3.2,

      delayMix: 0.00,
      delayTime: 0.20,
      delayFeedback: 0.00,

      masterVolume: 0.20,
    },
  },
},
 
  
  pads: {
    voidSanctuary: {
      name: "Void Sanctuary",
      collection: "Shadow Realms",
      engine: "synth",
      // Tranquil shadow pad: one low note opens a deep, calm space.
      settings: shadowRealmSettings("pads", {
          "origin": "hollow",
          "waveform": "sine",
          "waveformB": "triangle",
          "waveFusion": 20,
          "oscBLevel": 0.39,
          "oscBDetune": 6,
          "subLevel": 22,
          "voiceSpread": 52,
          "attack": 1.8,
          "decay": 1.8,
          "sustain": 0.91,
          "release": 5,
          "cutoff": 1320,
          "resonance": 1.7,
          "lfoRate": 0.1,
          "lfoAmount": 85,
          "noiseType": "dark",
          "noiseAmount": 21,
          "drift": 12,
          "stereoWidth": 72,
          "deepDreamOrbit": true,
          "coherence": 24,
          "fmAmount": 2,
          "fmRatio": 1.5,
          "fmAttack": 1.5,
          "fmDecay": 2.3,
          "fmSustain": 0.24,
          "fmRelease": 4.1,
          "reverbMix": 0.77,
          "reverbDecay": 7.8,
          "delayMix": 0.17,
          "delayTime": 0.8,
          "masterVolume": 0.14,
          "presence": 30
        })
    },
    unstableHorizon: {
      name: "Unstable Horizon",
      collection: "Shadow Realms",
      engine: "synth",
      // A disorienting slowly wandering pad; decoherence and detuning are the focus.
      settings: shadowRealmSettings("pads", {
          "origin": "cosmic",
          "waveform": "sawtooth",
          "waveformB": "trapezoid",
          "waveFusion": 55,
          "dreamMorphMotion": true,
          "oscBLevel": 0.44,
          "oscBDetune": -19,
          "subLevel": 17,
          "voiceSpread": 78,
          "attack": 1.15,
          "decay": 1.4,
          "sustain": 0.83,
          "release": 4.8,
          "cutoff": 2050,
          "resonance": 3.5,
          "lfoRate": 0.2,
          "lfoAmount": 340,
          "noiseType": "cosmic",
          "noiseAmount": 25,
          "drift": 68,
          "stereoWidth": 91,
          "deepDreamOrbit": true,
          "coherence": 5,
          "decoherence": 59,
          "fmAmount": 6,
          "fmRatio": 2.7,
          "fmAttack": 1.3,
          "fmDecay": 2.0,
          "fmSustain": 0.3,
          "fmRelease": 3.2,
          "reverbMix": 0.63,
          "reverbDecay": 6.6,
          "delayMix": 0.32,
          "delayTime": 0.77,
          "masterVolume": 0.12,
          "presence": 47
        })
    },
    blackCathedral: {
      name: "Black Cathedral",
      collection: "Shadow Realms",
      engine: "synth",
      // A weighty resonant cathedral interior; sustained one-note exploration.
      settings: shadowRealmSettings("pads", {
          "origin": "ancient",
          "waveform": "trapezoid",
          "waveformB": "sawtooth",
          "waveFusion": 43,
          "oscBLevel": 0.48,
          "oscBDetune": 8,
          "subLevel": 36,
          "voiceSpread": 65,
          "attack": 1.75,
          "decay": 1.8,
          "sustain": 0.88,
          "release": 5,
          "cutoff": 920,
          "resonance": 4.9,
          "lfoRate": 0.1,
          "lfoAmount": 120,
          "noiseType": "machine",
          "noiseAmount": 14,
          "drift": 24,
          "stereoWidth": 79,
          "coherence": 38,
          "fmAmount": 5,
          "fmRatio": 1.8,
          "fmAttack": 1.1,
          "fmDecay": 2.8,
          "fmSustain": 0.4,
          "fmRelease": 3.5,
          "reverbMix": 0.79,
          "reverbDecay": 8,
          "delayMix": 0.25,
          "delayTime": 0.95,
          "masterVolume": 0.12,
          "presence": 37
        })
    },
    distantLantern: {
      name: "Distant Lantern",
      collection: "Shadow Realms",
      engine: "synth",
      // Airy tranquil distant pad with a small glimmer of FM harmonics.
      settings: shadowRealmSettings("pads", {
          "origin": "dream",
          "waveform": "sine",
          "waveformB": "triangle",
          "waveFusion": 64,
          "dreamMorphMotion": true,
          "oscBLevel": 0.33,
          "oscBDetune": 4,
          "subLevel": 8,
          "voiceSpread": 52,
          "attack": 1.5,
          "decay": 1.8,
          "sustain": 0.8,
          "release": 4.6,
          "cutoff": 4200,
          "resonance": 1.8,
          "lfoRate": 0.2,
          "lfoAmount": 110,
          "noiseType": "air",
          "noiseAmount": 28,
          "drift": 9,
          "stereoWidth": 89,
          "coherence": 28,
          "fmAmount": 4,
          "fmRatio": 3.0,
          "fmAttack": 1.4,
          "fmDecay": 2.5,
          "fmSustain": 0.21,
          "fmRelease": 2.4,
          "reverbMix": 0.82,
          "reverbDecay": 7.2,
          "delayMix": 0.18,
          "delayTime": 0.7,
          "masterVolume": 0.15,
          "presence": 33
        })
    },
    eclipseBloom: {
      name: "Eclipse Bloom",
      collection: "Shadow Realms",
      engine: "synth",
      // An enveloping bass-rich pad whose color emerges over the held note.
      settings: shadowRealmSettings("pads", {
          "origin": "hollow",
          "waveform": "triangle",
          "waveformB": "square",
          "waveFusion": 37,
          "dreamMorphMotion": true,
          "oscBLevel": 0.41,
          "oscBDetune": -11,
          "subLevel": 42,
          "voiceSpread": 43,
          "beatTrackingMode": "fixed",
          "beatRate": 0.25,
          "attack": 1.3,
          "decay": 1.9,
          "sustain": 0.89,
          "release": 4.7,
          "cutoff": 1450,
          "resonance": 4.1,
          "lfoRate": 0.1,
          "lfoAmount": 260,
          "noiseType": "dark",
          "noiseAmount": 21,
          "drift": 28,
          "stereoWidth": 76,
          "deepDreamOrbit": true,
          "coherence": 16,
          "fmAmount": 9,
          "fmRatio": 2.2,
          "fmAttack": 1.7,
          "fmDecay": 2.6,
          "fmSustain": 0.44,
          "fmRelease": 3.4,
          "reverbMix": 0.7,
          "reverbDecay": 6.7,
          "delayMix": 0.28,
          "delayTime": 0.65,
          "masterVolume": 0.14,
          "presence": 45
        })
    },
    fracturedSleep: {
      name: "Fractured Sleep",
      collection: "Shadow Realms",
      engine: "synth",
      // Intentionally unstable tonal pad, slowly dissolving into dissonance.
      settings: shadowRealmSettings("pads", {
          "origin": "glass",
          "waveform": "sawtooth",
          "waveformB": "square",
          "waveFusion": 61,
          "dreamMorphMotion": true,
          "oscBLevel": 0.52,
          "oscBDetune": 23,
          "subLevel": 9,
          "voiceSpread": 84,
          "beatTrackingMode": "fixed",
          "beatRate": 0.8,
          "attack": 0.95,
          "decay": 1.45,
          "sustain": 0.72,
          "release": 4.1,
          "cutoff": 2640,
          "resonance": 5.3,
          "lfoRate": 0.4,
          "lfoAmount": 380,
          "noiseType": "dust",
          "noiseAmount": 33,
          "drift": 75,
          "stereoWidth": 90,
          "coherence": 12,
          "decoherence": 66,
          "fmAmount": 15,
          "fmRatio": 4.8,
          "fmAttack": 0.75,
          "fmDecay": 2.4,
          "fmSustain": 0.36,
          "fmRelease": 2.8,
          "reverbMix": 0.57,
          "reverbDecay": 6.1,
          "delayMix": 0.35,
          "delayTime": 0.67,
          "masterVolume": 0.1,
          "presence": 52
        })
    },
    starlessSea: {
      name: "Starless Sea",
      collection: "Shadow Realms",
      engine: "synth",
      // A vast slowly moving low-harmonic pad with dim celestial noise.
      settings: shadowRealmSettings("pads", {
          "origin": "cosmic",
          "waveform": "triangle",
          "waveformB": "sine",
          "waveFusion": 46,
          "oscBLevel": 0.25,
          "oscBDetune": -6,
          "subLevel": 33,
          "voiceSpread": 49,
          "attack": 2,
          "decay": 2,
          "sustain": 0.92,
          "release": 5,
          "cutoff": 1150,
          "resonance": 2.0,
          "lfoRate": 0.1,
          "lfoAmount": 125,
          "noiseType": "cosmic",
          "noiseAmount": 35,
          "drift": 22,
          "stereoWidth": 93,
          "deepDreamOrbit": true,
          "coherence": 36,
          "fmAmount": 2,
          "fmRatio": 0.8,
          "fmAttack": 2.2,
          "fmDecay": 2.7,
          "fmSustain": 0.2,
          "fmRelease": 4.5,
          "reverbMix": 0.82,
          "reverbDecay": 8,
          "delayMix": 0.28,
          "delayTime": 1.15,
          "masterVolume": 0.12,
          "presence": 35
        })
    },
    glassRemnants: {
      name: "Glass Remnants",
      collection: "Shadow Realms",
      engine: "synth",
      // Haunting shimmering pad, metallic but delicate, not a real choir sample.
      settings: shadowRealmSettings("pads", {
          "origin": "glass",
          "waveform": "sine",
          "waveformB": "trapezoid",
          "waveFusion": 63,
          "dreamMorphMotion": true,
          "oscBLevel": 0.47,
          "oscBDetune": 12,
          "subLevel": 6,
          "voiceSpread": 68,
          "attack": 1.0,
          "decay": 1.3,
          "sustain": 0.76,
          "release": 4.9,
          "filterType": "bandpass",
          "cutoff": 2280,
          "resonance": 2.8,
          "lfoRate": 0.2,
          "lfoAmount": 185,
          "noiseType": "dust",
          "noiseAmount": 22,
          "drift": 31,
          "stereoWidth": 94,
          "deepDreamOrbit": true,
          "coherence": 21,
          "decoherence": 20,
          "fmAmount": 12,
          "fmRatio": 6.2,
          "fmAttack": 1.0,
          "fmDecay": 1.7,
          "fmSustain": 0.18,
          "fmRelease": 3.7,
          "reverbMix": 0.76,
          "reverbDecay": 7.2,
          "delayMix": 0.31,
          "delayTime": 0.75,
          "masterVolume": 0.12,
          "presence": 49
        })
    },
  dreamVeil: {
    name: "Dream Veil",
    collection: "Celestial Dreams",
    settings: {
      waveform: "trapezoid",
      waveformB: "triangle",
      oscBLevel: 0.32,
      oscBDetune: 6,
      voiceSpread: 55,
      attack: 1.6,
      decay: 1.4,
      sustain: 0.78,
      release: 4.2,
      filterType: "lowpass",
      cutoff: 2200,
      resonance: 2.4,
      lfoRate: 0.22,
      lfoAmount: 130,
      lfoDestination: "filter",
      noiseType: "air",
      noiseAmount: 10,
      drift: 8,
      stereoWidth: 35,
      reverbMix: 0.68,
      reverbDecay: 5.8,
      delayMix: 0.28,
      delayTime: 0.52,
      delayFeedback: 0.34,
      masterVolume: 0.18,
    },
  },

    astralChoir: {
  name: "Astral Choir",
  collection: "Celestial Dreams",
  settings: {
    waveform: "sawtooth",
    waveformB: "triangle",
    oscBLevel: 0.46,
    oscBDetune: 18,
    voiceSpread: 82,

    attack: 2.8,
    decay: 1.8,
    sustain: 0.82,
    release: 6.2,

    filterType: "lowpass",
    cutoff: 3400,
    resonance: 1.2,

    lfoRate: 0.11,
    lfoAmount: 180,
    lfoDestination: "filter",

    noiseType: "cosmic",
    noiseAmount: 22,
    drift: 20,
    stereoWidth: 72,

    reverbMix: 0.82,
    reverbDecay: 7.4,

    delayMix: 0.34,
    delayTime: 0.74,
    delayFeedback: 0.36,

    masterVolume: 0.15,
  },
},

  frozenHorizon: {
  name: "Frozen Horizon",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "triangle",
    waveformB: "sawtooth",
    oscBLevel: 0.28,
    oscBDetune: -14,
    voiceSpread: 76,

    attack: 3.4,
    decay: 2.2,
    sustain: 0.72,
    release: 6.8,

    filterType: "lowpass",
    cutoff: 1400,
    resonance: 3.1,

    lfoRate: 0.08,
    lfoAmount: 110,
    lfoDestination: "filter",

    noiseType: "dark",
    noiseAmount: 16,
    drift: 24,
    stereoWidth: 84,

    reverbMix: 0.78,
    reverbDecay: 7.8,

    delayMix: 0.18,
    delayTime: 0.86,
    delayFeedback: 0.24,

    masterVolume: 0.16,
  },
},  

    celestialMist: {
  name: "Celestial Mist",
  collection: "Celestial Dreams",  
  settings: {
    waveform: "trapezoid",
    waveformB: "sine",
    oscBLevel: 0.34,
    oscBDetune: 9,
    voiceSpread: 80,

    attack: 2.4,
    decay: 1.9,
    sustain: 0.84,
    release: 6.4,

    filterType: "lowpass",
    cutoff: 2600,
    resonance: 1.6,

    lfoRate: 0.13,
    lfoAmount: 140,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 18,
    drift: 18,
    stereoWidth: 78,

    reverbMix: 0.8,
    reverbDecay: 7.2,

    delayMix: 0.26,
    delayTime: 0.72,
    delayFeedback: 0.3,

    masterVolume: 0.16,
  },
},

starlightPassage: {
  name: "Starlight Passage",
  collection: "Celestial Dreams",
  settings: {
    waveform: "trapezoid",
    waveformB: "triangle",
    oscBLevel: 0.36,
    oscBDetune: 12,
    voiceSpread: 90,

    attack: 3.2,
    decay: 2.1,
    sustain: 0.86,
    release: 7.6,

    filterType: "lowpass",
    cutoff: 3600,
    resonance: 1.2,

    lfoRate: 0.10,
    lfoAmount: 120,
    lfoDestination: "filter",

    noiseType: "cosmic",
    noiseAmount: 20,
    drift: 22,
    stereoWidth: 94,

    reverbMix: 0.88,
    reverbDecay: 8,

    delayMix: 0.34,
    delayTime: 0.72,
    delayFeedback: 0.34,

    masterVolume: 0.15,
  },
},

heavensGate: {
  name: "Heaven's Gate",
  collection: "Celestial Dreams",
  settings: {
    waveform: "sawtooth",
    waveformB: "sine",
    oscBLevel: 0.30,
    oscBDetune: 7,
    voiceSpread: 86,

    attack: 2.6,
    decay: 1.8,
    sustain: 0.84,
    release: 6.8,

    filterType: "lowpass",
    cutoff: 4200,
    resonance: 0.9,

    lfoRate: 0.08,
    lfoAmount: 90,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 14,
    drift: 16,
    stereoWidth: 88,

    reverbMix: 0.9,
    reverbDecay: 8,

    delayMix: 0.26,
    delayTime: 0.62,
    delayFeedback: 0.26,

    masterVolume: 0.14,
  },
},

auroraResonance: {
  name: "Aurora Resonance",
  collection: "Celestial Dreams",
  settings: {
    waveform: "triangle",
    waveformB: "trapezoid",
    oscBLevel: 0.40,
    oscBDetune: 16,
    voiceSpread: 92,

    attack: 3.8,
    decay: 2.4,
    sustain: 0.82,
    release: 8,

    filterType: "lowpass",
    cutoff: 3000,
    resonance: 1.6,

    lfoRate: 0.14,
    lfoAmount: 180,
    lfoDestination: "filter",

    noiseType: "cosmic",
    noiseAmount: 18,
    drift: 24,
    stereoWidth: 96,

    reverbMix: 0.86,
    reverbDecay: 8,

    delayMix: 0.30,
    delayTime: 0.78,
    delayFeedback: 0.32,

    masterVolume: 0.15,
  },
},
    
endlessSleep: {
  name: "Endless Sleep",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "sine",
    waveformB: "trapezoid",
    oscBLevel: 0.28,
    oscBDetune: -8,
    voiceSpread: 62,

    attack: 4.2,
    decay: 2.8,
    sustain: 0.76,
    release: 8,

    filterType: "lowpass",
    cutoff: 1100,
    resonance: 2.2,

    lfoRate: 0.06,
    lfoAmount: 90,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 12,
    drift: 14,
    stereoWidth: 66,

    reverbMix: 0.86,
    reverbDecay: 8,

    delayMix: 0.16,
    delayTime: 0.9,
    delayFeedback: 0.2,

    masterVolume: 0.15,
  },
},

silentCathedral: {
  name: "Silent Cathedral",
  collection: "Ancient Worlds",
  settings: {
    waveform: "triangle",
    waveformB: "trapezoid",
    oscBLevel: 0.42,
    oscBDetune: -18,
    voiceSpread: 88,

    attack: 3.1,
    decay: 2.1,
    sustain: 0.86,
    release: 7.2,

    filterType: "lowpass",
    cutoff: 1900,
    resonance: 3.6,

    lfoRate: 0.09,
    lfoAmount: 160,
    lfoDestination: "filter",

    noiseType: "dark",
    noiseAmount: 18,
    drift: 22,
    stereoWidth: 90,

    reverbMix: 0.9,
    reverbDecay: 8,

    delayMix: 0.2,
    delayTime: 0.82,
    delayFeedback: 0.26,

    masterVolume: 0.14,
  },
},

shadowSanctum: {
  name: "Shadow Sanctum",
  collection: "Forgotten Realms",
  settings: {
    waveform: "trapezoid",
    waveformB: "sawtooth",
    oscBLevel: 0.36,
    oscBDetune: -16,
    voiceSpread: 74,

    attack: 3.6,
    decay: 2.4,
    sustain: 0.78,
    release: 7.5,

    filterType: "lowpass",
    cutoff: 850,
    resonance: 4.2,

    lfoRate: 0.07,
    lfoAmount: 210,
    lfoDestination: "filter",

    noiseType: "dark",
    noiseAmount: 24,
    drift: 28,
    stereoWidth: 86,

    reverbMix: 0.88,
    reverbDecay: 8,

    delayMix: 0.22,
    delayTime: 0.92,
    delayFeedback: 0.32,

    masterVolume: 0.13,
  },
},

forgottenCrypt: {
  name: "Forgotten Crypt",
  collection: "Forgotten Realms",
  settings: {
    waveform: "triangle",
    waveformB: "square",
    oscBLevel: 0.3,
    oscBDetune: -22,
    voiceSpread: 70,

    attack: 2.8,
    decay: 2.6,
    sustain: 0.74,
    release: 7.8,

    filterType: "lowpass",
    cutoff: 700,
    resonance: 5.5,

    lfoRate: 0.05,
    lfoAmount: 260,
    lfoDestination: "filter",

    noiseType: "machine",
    noiseAmount: 18,
    drift: 30,
    stereoWidth: 78,

    reverbMix: 0.9,
    reverbDecay: 8,

    delayMix: 0.18,
    delayTime: 1.05,
    delayFeedback: 0.26,

    masterVolume: 0.12,
  },
},

desolateMemory: {
  name: "Desolate Memory",
  collection: "Forgotten Realms",
  settings: {
    waveform: "sine",
    waveformB: "trapezoid",
    oscBLevel: 0.26,
    oscBDetune: 13,
    voiceSpread: 64,

    attack: 4.6,
    decay: 3,
    sustain: 0.68,
    release: 8,

    filterType: "lowpass",
    cutoff: 620,
    resonance: 3.8,

    lfoRate: 0.04,
    lfoAmount: 180,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 20,
    drift: 34,
    stereoWidth: 82,

    reverbMix: 0.92,
    reverbDecay: 8,

    delayMix: 0.14,
    delayTime: 1.12,
    delayFeedback: 0.22,

    masterVolume: 0.12,
  },
},

hypnagogia: {
  name: "Hypnagogia",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "trapezoid",
    waveformB: "triangle",
    oscBLevel: 0.31,
    oscBDetune: 7,
    voiceSpread: 72,

    attack: 3.8,
    decay: 2.4,
    sustain: 0.8,
    release: 7.6,

    filterType: "lowpass",
    cutoff: 1700,
    resonance: 2.4,

    lfoRate: 0.075,
    lfoAmount: 140,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 18,
    drift: 26,
    stereoWidth: 82,

    reverbMix: 0.84,
    reverbDecay: 7.6,

    delayMix: 0.24,
    delayTime: 0.88,
    delayFeedback: 0.28,

    masterVolume: 0.15,
  },
},

dreamRecall: {
  name: "Dream Recall",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "triangle",
    waveformB: "sine",
    oscBLevel: 0.34,
    oscBDetune: 5,
    voiceSpread: 76,

    attack: 2.9,
    decay: 2.2,
    sustain: 0.82,
    release: 6.6,

    filterType: "lowpass",
    cutoff: 2200,
    resonance: 1.8,

    lfoRate: 0.10,
    lfoAmount: 120,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 14,
    drift: 18,
    stereoWidth: 74,

    reverbMix: 0.78,
    reverbDecay: 6.8,

    delayMix: 0.20,
    delayTime: 0.64,
    delayFeedback: 0.24,

    masterVolume: 0.16,
  },
},

floatingMind: {
  name: "Floating Mind",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "sine",
    waveformB: "triangle",
    oscBLevel: 0.29,
    oscBDetune: 8,
    voiceSpread: 84,

    attack: 4.0,
    decay: 2.6,
    sustain: 0.86,
    release: 7.8,

    filterType: "lowpass",
    cutoff: 1900,
    resonance: 1.5,

    lfoRate: 0.07,
    lfoAmount: 150,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 20,
    drift: 28,
    stereoWidth: 90,

    reverbMix: 0.86,
    reverbDecay: 7.8,

    delayMix: 0.24,
    delayTime: 0.82,
    delayFeedback: 0.26,

    masterVolume: 0.15,
  },
},

consciousDrift: {
  name: "Conscious Drift",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "triangle",
    waveformB: "trapezoid",
    oscBLevel: 0.36,
    oscBDetune: 10,
    voiceSpread: 80,

    attack: 3.4,
    decay: 2.2,
    sustain: 0.80,
    release: 7.2,

    filterType: "lowpass",
    cutoff: 2100,
    resonance: 2.1,

    lfoRate: 0.09,
    lfoAmount: 170,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 18,
    drift: 22,
    stereoWidth: 82,

    reverbMix: 0.82,
    reverbDecay: 7.0,

    delayMix: 0.28,
    delayTime: 0.74,
    delayFeedback: 0.32,

    masterVolume: 0.16,
  },
},

lucidGateway: {
  name: "Lucid Gateway",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "sawtooth",
    waveformB: "triangle",
    oscBLevel: 0.42,
    oscBDetune: 15,
    voiceSpread: 88,

    attack: 2.5,
    decay: 1.9,
    sustain: 0.84,
    release: 6.8,

    filterType: "lowpass",
    cutoff: 3200,
    resonance: 1.3,

    lfoRate: 0.12,
    lfoAmount: 110,
    lfoDestination: "filter",

    noiseType: "cosmic",
    noiseAmount: 16,
    drift: 18,
    stereoWidth: 92,

    reverbMix: 0.88,
    reverbDecay: 7.6,

    delayMix: 0.30,
    delayTime: 0.66,
    delayFeedback: 0.30,

    masterVolume: 0.15,
  },
},

falseAwakening: {
  name: "False Awakening",
  collection: "Lucid Dreaming",
  settings: {
    waveform: "trapezoid",
    waveformB: "square",
    oscBLevel: 0.33,
    oscBDetune: -9,
    voiceSpread: 78,

    attack: 3.2,
    decay: 2.5,
    sustain: 0.76,
    release: 7.4,

    filterType: "lowpass",
    cutoff: 1600,
    resonance: 2.8,

    lfoRate: 0.08,
    lfoAmount: 200,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 24,
    drift: 30,
    stereoWidth: 86,

    reverbMix: 0.84,
    reverbDecay: 7.8,

    delayMix: 0.18,
    delayTime: 0.94,
    delayFeedback: 0.22,

    masterVolume: 0.15,
  },
},

forgottenTemple: {
  name: "Forgotten Temple",
  collection: "Ancient Worlds",
  settings: {
    waveform: "trapezoid",
    waveformB: "triangle",
    oscBLevel: 0.38,
    oscBDetune: -12,
    voiceSpread: 78,

    attack: 3.2,
    decay: 2.4,
    sustain: 0.78,
    release: 7.2,

    filterType: "lowpass",
    cutoff: 1200,
    resonance: 4.4,

    lfoRate: 0.06,
    lfoAmount: 220,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 24,
    drift: 30,
    stereoWidth: 84,

    reverbMix: 0.9,
    reverbDecay: 8,

    delayMix: 0.32,
    delayTime: 0.92,
    delayFeedback: 0.42,

    masterVolume: 0.13,
  },
},

ancientMachinePad: {
  name: "Ancient Machine",
  collection: "Ancient Worlds",
  settings: {
    waveform: "sawtooth",
    waveformB: "square",
    oscBLevel: 0.44,
    oscBDetune: 17,
    voiceSpread: 70,

    attack: 2.4,
    decay: 1.8,
    sustain: 0.74,
    release: 5.8,

    filterType: "lowpass",
    cutoff: 1500,
    resonance: 6.2,

    lfoRate: 0.18,
    lfoAmount: 280,
    lfoDestination: "filter",

    noiseType: "machine",
    noiseAmount: 26,
    drift: 24,
    stereoWidth: 72,

    reverbMix: 0.74,
    reverbDecay: 6.4,

    delayMix: 0.38,
    delayTime: 0.46,
    delayFeedback: 0.54,

    masterVolume: 0.13,
  },
},

 stoneGiants: {
  name: "Stone Giants",
  collection: "Ancient Worlds",
  settings: {
    waveform: "trapezoid",
    waveformB: "sawtooth",
    oscBLevel: 0.4,
    oscBDetune: -20,
    voiceSpread: 64,
    attack: 4.4,
    decay: 2.6,
    sustain: 0.82,
    release: 8,
    filterType: "lowpass",
    cutoff: 900,
    resonance: 5.8,
    lfoRate: 0.045,
    lfoAmount: 240,
    lfoDestination: "filter",
    noiseType: "dark",
    noiseAmount: 20,
    drift: 36,
    stereoWidth: 76,
    reverbMix: 0.88,
    reverbDecay: 8,
    delayMix: 0.2,
    delayTime: 1.1,
    delayFeedback: 0.3,
    masterVolume: 0.12,
  },
},

sunkenKingdom: {
  name: "Sunken Kingdom",
  collection: "Ancient Worlds",
  settings: {
    waveform: "triangle",
    waveformB: "trapezoid",
    oscBLevel: 0.36,
    oscBDetune: 14,
    voiceSpread: 86,
    attack: 3.6,
    decay: 2.3,
    sustain: 0.78,
    release: 7.6,
    filterType: "lowpass",
    cutoff: 1600,
    resonance: 3.2,
    lfoRate: 0.12,
    lfoAmount: 210,
    lfoDestination: "filter",
    noiseType: "air",
    noiseAmount: 22,
    drift: 30,
    stereoWidth: 92,
    reverbMix: 0.92,
    reverbDecay: 8,
    delayMix: 0.34,
    delayTime: 0.78,
    delayFeedback: 0.36,
    masterVolume: 0.13,
  },
},

templeOfEchoes: {
  name: "Temple of Echoes",
  collection: "Ancient Worlds",
  settings: {
    waveform: "sawtooth",
    waveformB: "triangle",
    oscBLevel: 0.34,
    oscBDetune: 9,
    voiceSpread: 82,
    attack: 2.8,
    decay: 2.1,
    sustain: 0.8,
    release: 7.8,
    filterType: "lowpass",
    cutoff: 2100,
    resonance: 4.8,
    lfoRate: 0.08,
    lfoAmount: 190,
    lfoDestination: "filter",
    noiseType: "dust",
    noiseAmount: 18,
    drift: 24,
    stereoWidth: 88,
    reverbMix: 0.9,
    reverbDecay: 8,
    delayMix: 0.48,
    delayTime: 0.96,
    delayFeedback: 0.58,
    masterVolume: 0.12,
  },
},

forgottenKingdom: {
  name: "Forgotten Kingdom",
  collection: "Ancient Worlds",
  settings: {
    waveform: "trapezoid",
    waveformB: "square",
    oscBLevel: 0.32,
    oscBDetune: -11,
    voiceSpread: 78,
    attack: 3.9,
    decay: 2.5,
    sustain: 0.76,
    release: 8,
    filterType: "lowpass",
    cutoff: 1300,
    resonance: 3.7,
    lfoRate: 0.065,
    lfoAmount: 170,
    lfoDestination: "filter",
    noiseType: "dark",
    noiseAmount: 18,
    drift: 28,
    stereoWidth: 84,
    reverbMix: 0.86,
    reverbDecay: 8,
    delayMix: 0.26,
    delayTime: 0.88,
    delayFeedback: 0.32,
    masterVolume: 0.13,
  },
},   

hollowMonastery: {
  name: "Hollow Monastery",
  collection: "Forgotten Realms",
  settings: {
    waveform: "triangle",
    waveformB: "trapezoid",
    oscBLevel: 0.34,
    oscBDetune: -18,
    voiceSpread: 80,

    attack: 4.2,
    decay: 2.6,
    sustain: 0.74,
    release: 8,

    filterType: "lowpass",
    cutoff: 950,
    resonance: 4.6,

    lfoRate: 0.055,
    lfoAmount: 240,
    lfoDestination: "filter",

    noiseType: "air",
    noiseAmount: 22,
    drift: 34,
    stereoWidth: 92,

    reverbMix: 0.94,
    reverbDecay: 8,

    delayMix: 0.26,
    delayTime: 1.02,
    delayFeedback: 0.30,

    masterVolume: 0.12,
  },
},

abandonedThrone: {
  name: "Abandoned Throne",
  collection: "Forgotten Realms",
  settings: {
    waveform: "square",
    waveformB: "triangle",
    oscBLevel: 0.40,
    oscBDetune: -15,
    voiceSpread: 70,

    attack: 3.6,
    decay: 2.4,
    sustain: 0.82,
    release: 7.8,

    filterType: "lowpass",
    cutoff: 820,
    resonance: 5.2,

    lfoRate: 0.05,
    lfoAmount: 280,
    lfoDestination: "filter",

    noiseType: "dark",
    noiseAmount: 20,
    drift: 28,
    stereoWidth: 84,

    reverbMix: 0.90,
    reverbDecay: 8,

    delayMix: 0.22,
    delayTime: 0.94,
    delayFeedback: 0.24,

    masterVolume: 0.12,
  },
},

lastShrine: {
  name: "The Last Shrine",
  collection: "Forgotten Realms",
  settings: {
    waveform: "trapezoid",
    waveformB: "sine",
    oscBLevel: 0.30,
    oscBDetune: 9,
    voiceSpread: 88,

    attack: 5,
    decay: 3,
    sustain: 0.70,
    release: 8,

    filterType: "lowpass",
    cutoff: 1200,
    resonance: 3.4,

    lfoRate: 0.04,
    lfoAmount: 160,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 26,
    drift: 36,
    stereoWidth: 94,

    reverbMix: 0.96,
    reverbDecay: 8,

    delayMix: 0.36,
    delayTime: 1.12,
    delayFeedback: 0.42,

    masterVolume: 0.11,
  },
},

echoingRuins: {
  name: "Echoing Ruins",
  collection: "Forgotten Realms",
  settings: {
    waveform: "triangle",
    waveformB: "square",
    oscBLevel: 0.38,
    oscBDetune: -10,
    voiceSpread: 82,

    attack: 3.8,
    decay: 2.4,
    sustain: 0.78,
    release: 7.8,

    filterType: "lowpass",
    cutoff: 1000,
    resonance: 4.2,

    lfoRate: 0.07,
    lfoAmount: 220,
    lfoDestination: "filter",

    noiseType: "dust",
    noiseAmount: 28,
    drift: 30,
    stereoWidth: 90,

    reverbMix: 0.92,
    reverbDecay: 8,

    delayMix: 0.40,
    delayTime: 1.06,
    delayFeedback: 0.50,

    masterVolume: 0.12,
  },
},

forgottenEmpire: {
  name: "Forgotten Empire",
  collection: "Forgotten Realms",
  settings: {
    waveform: "sawtooth",
    waveformB: "triangle",
    oscBLevel: 0.36,
    oscBDetune: 12,
    voiceSpread: 86,

    attack: 4.2,
    decay: 2.6,
    sustain: 0.82,
    release: 8,

    filterType: "lowpass",
    cutoff: 1400,
    resonance: 3.6,

    lfoRate: 0.06,
    lfoAmount: 190,
    lfoDestination: "filter",

    noiseType: "dark",
    noiseAmount: 18,
    drift: 34,
    stereoWidth: 88,

    reverbMix: 0.90,
    reverbDecay: 8,

    delayMix: 0.30,
    delayTime: 0.96,
    delayFeedback: 0.34,

    masterVolume: 0.12,
  },
},
},    

    
  leads: {
    nightCaller: {
      name: "Night Caller",
      collection: "Shadow Realms",
      engine: "synth",
      // A hollow one-note beckoning drone; hold C1–G2 and let fixed oscillator movement unfold.
      settings: shadowRealmSettings("leads", {
          "origin": "hollow",
          "waveform": "trapezoid",
          "waveformB": "triangle",
          "waveFusion": 34,
          "oscBDetune": 11,
          "subLevel": 26,
          "beatTrackingMode": "fixed",
          "beatRate": 0.35,
          "attack": 0.34,
          "decay": 1.15,
          "sustain": 0.91,
          "release": 4.4,
          "cutoff": 1360,
          "resonance": 5.2,
          "lfoRate": 0.2,
          "lfoAmount": 120,
          "noiseType": "dark",
          "noiseAmount": 13,
          "drift": 23,
          "deepDreamOrbit": true,
          "coherence": 28,
          "fmAmount": 5,
          "fmRatio": 2.5,
          "fmAttack": 0.5,
          "fmDecay": 1.7,
          "fmSustain": 0.28,
          "fmRelease": 2.5,
          "reverbMix": 0.66,
          "reverbDecay": 6.4,
          "delayMix": 0.24,
          "delayTime": 0.58,
          "masterVolume": 0.16,
          "presence": 37
        })
    },
    veilSiren: {
      name: "Veil Siren",
      collection: "Shadow Realms",
      engine: "synth",
      // A glassy spectral melody with long singing tails; try octave 0 and -1.
      settings: shadowRealmSettings("leads", {
          "origin": "glass",
          "waveform": "sine",
          "waveformB": "sawtooth",
          "waveFusion": 58,
          "dreamMorphMotion": true,
          "oscBDetune": -9,
          "voiceSpread": 49,
          "subLevel": 4,
          "attack": 0.18,
          "decay": 0.85,
          "sustain": 0.82,
          "release": 3.0,
          "filterType": "bandpass",
          "cutoff": 2400,
          "resonance": 3.4,
          "lfoRate": 0.3,
          "lfoAmount": 170,
          "noiseType": "air",
          "noiseAmount": 16,
          "drift": 18,
          "stereoWidth": 79,
          "deepDreamOrbit": true,
          "fmAmount": 11,
          "fmRatio": 3.4,
          "fmAttack": 0.16,
          "fmDecay": 0.9,
          "fmSustain": 0.33,
          "fmRelease": 1.9,
          "reverbMix": 0.61,
          "reverbDecay": 5.8,
          "delayMix": 0.32,
          "delayTime": 0.45,
          "masterVolume": 0.15,
          "presence": 62
        })
    },
    phantomSignal: {
      name: "Phantom Signal",
      collection: "Shadow Realms",
      engine: "synth",
      // A pulsing electronic lead; beat tracking synced to 130 BPM.
      settings: shadowRealmSettings("leads", {
          "origin": "cosmic",
          "waveform": "square",
          "waveformB": "sawtooth",
          "waveFusion": 48,
          "oscBDetune": 17,
          "voiceSpread": 21,
          "beatTrackingMode": "tempo",
          "beatTempo": 130,
          "beatDivision": 0.5,
          "attack": 0.02,
          "decay": 0.3,
          "sustain": 0.57,
          "release": 0.66,
          "cutoff": 2900,
          "resonance": 5.1,
          "lfoRate": 2.2,
          "lfoAmount": 340,
          "noiseType": "machine",
          "noiseAmount": 9,
          "coherence": 35,
          "fmAmount": 15,
          "fmRatio": 4.0,
          "fmAttack": 0.01,
          "fmDecay": 0.24,
          "fmSustain": 0.18,
          "fmRelease": 0.45,
          "reverbMix": 0.27,
          "delayMix": 0.36,
          "delayTime": 0.23,
          "delayFeedback": 0.4,
          "masterVolume": 0.17,
          "presence": 55
        })
    },
    ritualNeedle: {
      name: "Ritual Needle",
      collection: "Shadow Realms",
      engine: "synth",
      // Sharper, percussive FM-based lead for eerie short motifs.
      settings: shadowRealmSettings("leads", {
          "origin": "glass",
          "waveform": "trapezoid",
          "waveformB": "square",
          "waveFusion": 24,
          "oscBLevel": 0.24,
          "oscBDetune": -4,
          "subLevel": 0,
          "attack": 0.01,
          "decay": 0.22,
          "sustain": 0.43,
          "release": 0.48,
          "cutoff": 5400,
          "resonance": 2.3,
          "lfoRate": 0.8,
          "lfoAmount": 16,
          "noiseType": "dust",
          "noiseAmount": 8,
          "fmAmount": 22,
          "fmRatio": 6.4,
          "fmAttack": 0.01,
          "fmDecay": 0.24,
          "fmSustain": 0.07,
          "fmRelease": 0.17,
          "reverbMix": 0.28,
          "reverbDecay": 3.7,
          "delayMix": 0.22,
          "delayTime": 0.32,
          "masterVolume": 0.13,
          "presence": 48
        })
    },
    mirrorWraith: {
      name: "Mirror Wraith",
      collection: "Shadow Realms",
      engine: "synth",
      // An airy hollow glide, part melody and part spectral wind.
      settings: shadowRealmSettings("leads", {
          "origin": "hollow",
          "waveform": "sine",
          "waveformB": "trapezoid",
          "waveFusion": 65,
          "dreamMorphMotion": true,
          "oscBDetune": 9,
          "voiceSpread": 45,
          "subLevel": 7,
          "glideEnabled": true,
          "glideTime": 0.19,
          "attack": 0.33,
          "decay": 0.9,
          "sustain": 0.73,
          "release": 2.6,
          "filterType": "highpass",
          "cutoff": 470,
          "resonance": 3.1,
          "lfoRate": 0.3,
          "lfoAmount": 125,
          "noiseType": "air",
          "noiseAmount": 26,
          "drift": 34,
          "stereoWidth": 87,
          "deepDreamOrbit": true,
          "decoherence": 27,
          "fmAmount": 8,
          "fmRatio": 1.5,
          "fmAttack": 0.32,
          "fmDecay": 1.4,
          "fmSustain": 0.2,
          "fmRelease": 1.8,
          "reverbMix": 0.72,
          "reverbDecay": 6.8,
          "delayMix": 0.29,
          "delayTime": 0.64,
          "masterVolume": 0.15,
          "presence": 52
        })
    },
    hollowBroadcast: {
      name: "Hollow Broadcast",
      collection: "Shadow Realms",
      engine: "synth",
      // Detuned radio-phantom lead, with machine grit and narrow resonance.
      settings: shadowRealmSettings("leads", {
          "origin": "ancient",
          "waveform": "sawtooth",
          "waveformB": "square",
          "waveFusion": 73,
          "oscBLevel": 0.37,
          "oscBDetune": -22,
          "voiceSpread": 14,
          "subLevel": 0,
          "beatTrackingMode": "fixed",
          "beatRate": 1.3,
          "attack": 0.04,
          "decay": 0.55,
          "sustain": 0.61,
          "release": 1.7,
          "filterType": "bandpass",
          "cutoff": 1280,
          "resonance": 7.2,
          "lfoRate": 1.3,
          "lfoAmount": 260,
          "noiseType": "machine",
          "noiseAmount": 22,
          "drift": 28,
          "stereoWidth": 39,
          "decoherence": 35,
          "fmAmount": 14,
          "fmRatio": 5.1,
          "fmAttack": 0.04,
          "fmDecay": 0.8,
          "fmSustain": 0.32,
          "fmRelease": 0.65,
          "reverbMix": 0.42,
          "delayMix": 0.37,
          "delayTime": 0.28,
          "masterVolume": 0.14,
          "presence": 56
        })
    },
    witchlightArpeggio: {
      name: "Witchlight Arpeggio",
      collection: "Shadow Realms",
      engine: "synth",
      // Crystal-tipped plucks for rhythmic motifs, arpeggios controlled manually.
      settings: shadowRealmSettings("leads", {
          "origin": "dream",
          "waveform": "triangle",
          "waveformB": "sine",
          "waveFusion": 22,
          "oscBDetune": 3,
          "voiceSpread": 10,
          "subLevel": 0,
          "attack": 0.01,
          "decay": 0.37,
          "sustain": 0.1,
          "release": 0.76,
          "cutoff": 4200,
          "resonance": 2.6,
          "lfoRate": 0.6,
          "lfoAmount": 60,
          "noiseType": "dust",
          "noiseAmount": 17,
          "drift": 4,
          "stereoWidth": 54,
          "coherence": 16,
          "fmAmount": 17,
          "fmRatio": 7.0,
          "fmAttack": 0.01,
          "fmDecay": 0.23,
          "fmSustain": 0.03,
          "fmRelease": 0.32,
          "reverbMix": 0.49,
          "reverbDecay": 5.1,
          "delayMix": 0.33,
          "delayTime": 0.38,
          "masterVolume": 0.15,
          "presence": 45
        })
    },
    obsidianThread: {
      name: "Obsidian Thread",
      collection: "Shadow Realms",
      engine: "synth",
      // Controlled dark melodic lead with subtle unstable movement.
      settings: shadowRealmSettings("leads", {
          "origin": "vintage",
          "waveform": "trapezoid",
          "waveformB": "triangle",
          "waveFusion": 39,
          "oscBDetune": 7,
          "voiceSpread": 31,
          "subLevel": 30,
          "beatTrackingMode": "fixed",
          "beatRate": 0.55,
          "glideEnabled": true,
          "glideTime": 0.12,
          "attack": 0.11,
          "decay": 0.75,
          "sustain": 0.82,
          "release": 2.2,
          "cutoff": 1750,
          "resonance": 3.6,
          "lfoRate": 0.2,
          "lfoAmount": 90,
          "noiseType": "dark",
          "noiseAmount": 8,
          "drift": 17,
          "stereoWidth": 48,
          "deepDreamOrbit": true,
          "coherence": 19,
          "decoherence": 8,
          "fmAmount": 4,
          "fmRatio": 2.0,
          "fmAttack": 0.22,
          "fmDecay": 1.4,
          "fmSustain": 0.25,
          "fmRelease": 1.0,
          "reverbMix": 0.41,
          "delayMix": 0.2,
          "delayTime": 0.47,
          "masterVolume": 0.18,
          "presence": 39
        })
    },
    blackVeilReference: {
      name: "Black Veil — Reference",
      collection: "Shadow Encounters",
      engine: "synth",
      // Values reconstructed from the screenshots. Master gain reduced from
      // screenshot's 97% to 55% for safer audition and less limiter pumping.
      settings: {
    waveform: "trapezoid", waveformB: "sawtooth",
    origin: "glass", waveFusion: 41, waveFusionCurve: "smooth",
    dreamMorphMotion: true, subWaveform: "sine", subLevel: 43,
    oscBLevel: 0.32, oscBDetune: 6, voiceSpread: 49,
    beatTrackingMode: "natural", beatRate: 0.5, beatTempo: 120, beatDivision: 1,
    noiseType: "air", noiseAmount: 0, drift: 37, stereoWidth: 67,
    deepDreamOrbit: true, coherence: 0, decoherence: 0,
    fmAmount: 3, fmRatio: 3.2, fmAttack: 0.43,
    fmDecay: 0.65, fmSustain: 0.33, fmRelease: 3.39,
    attack: 0.20, decay: 1.76, sustain: 0.86, release: 4.45,
    filterType: "lowpass", cutoff: 5073, resonance: 5.2,
    lfoRate: 0.2, lfoAmount: 130, lfoDestination: "filter",
    reverbMix: 0.48, reverbDecay: 3.6,
    delayMix: 0.30, delayTime: 0.20, delayFeedback: 0.18,
    masterVolume: 0.55, presence: 94,
    glideEnabled: false, glideTime: 0.12
      }
    },
    blackVeilFocused: {
      name: "Black Veil — Focused",
      collection: "Shadow Encounters",
      engine: "synth",
      // A conservative alternate patch: deeper humming center, less midrange
      // edge and less diffuse masking. This requires auditioning by ear.
      settings: {
    waveform: "trapezoid", waveformB: "sawtooth",
    origin: "glass", waveFusion: 41, waveFusionCurve: "smooth",
    dreamMorphMotion: true, subWaveform: "sine", subLevel: 43,
    oscBLevel: 0.32, oscBDetune: 6, voiceSpread: 49,
    beatTrackingMode: "natural", beatRate: 0.5, beatTempo: 120, beatDivision: 1,
    noiseType: "air", noiseAmount: 0, drift: 37, stereoWidth: 67,
    deepDreamOrbit: true, coherence: 0, decoherence: 0,
    fmAmount: 3, fmRatio: 3.2, fmAttack: 0.43,
    fmDecay: 0.65, fmSustain: 0.33, fmRelease: 3.39,
    attack: 0.20, decay: 1.76, sustain: 0.86, release: 4.45,
    filterType: "lowpass", cutoff: 5073, resonance: 5.2,
    lfoRate: 0.2, lfoAmount: 130, lfoDestination: "filter",
    reverbMix: 0.48, reverbDecay: 3.6,
    delayMix: 0.30, delayTime: 0.20, delayFeedback: 0.18,
    masterVolume: 0.55, presence: 94,
    glideEnabled: false, glideTime: 0.12,
        subLevel: 48, voiceSpread: 44, drift: 29,
        cutoff: 3400, resonance: 3.6, lfoAmount: 100,
        reverbMix: 0.43, delayMix: 0.24,
        stereoWidth: 62, presence: 90
      }
    }
  },
bass: {
    witchHouseSub: {
      name: "Witch House Sub",
      collection: "Shadow Realms",
      engine: "synth",
      // Dark rounded sub with an audible upper voice; start at octave -1.
      settings: shadowRealmSettings("bass", {
          "origin": "vintage",
          "waveform": "triangle",
          "waveformB": "square",
          "waveFusion": 15,
          "oscBLevel": 0.17,
          "oscBDetune": 2,
          "subLevel": 67,
          "voiceSpread": 3,
          "attack": 0.02,
          "decay": 0.32,
          "sustain": 0.81,
          "release": 0.68,
          "cutoff": 660,
          "resonance": 1.6,
          "noiseType": "dark",
          "noiseAmount": 0,
          "drift": 4,
          "stereoWidth": 9,
          "fmAmount": 0,
          "reverbMix": 0.09,
          "delayMix": 0,
          "masterVolume": 0.2,
          "presence": 15
        })
    },
    pressureSwell172: {
      name: "Pressure Swell 172",
      collection: "Shadow Realms",
      engine: "synth",
      // DnB-style swelling bass; 172-BPM beat target and moving filter.
      settings: shadowRealmSettings("bass", {
          "origin": "cosmic",
          "waveform": "sawtooth",
          "waveformB": "trapezoid",
          "waveFusion": 39,
          "oscBLevel": 0.32,
          "oscBDetune": 9,
          "subLevel": 41,
          "voiceSpread": 15,
          "beatTrackingMode": "tempo",
          "beatTempo": 172,
          "beatDivision": 1,
          "attack": 0.42,
          "decay": 0.72,
          "sustain": 0.75,
          "release": 1.5,
          "cutoff": 1480,
          "resonance": 4.5,
          "lfoRate": 2.9,
          "lfoAmount": 900,
          "noiseType": "dark",
          "noiseAmount": 7,
          "drift": 14,
          "stereoWidth": 33,
          "deepDreamOrbit": false,
          "coherence": 12,
          "fmAmount": 9,
          "fmRatio": 2.0,
          "fmAttack": 0.33,
          "fmDecay": 0.72,
          "fmSustain": 0.37,
          "fmRelease": 0.75,
          "reverbMix": 0.18,
          "delayMix": 0.06,
          "masterVolume": 0.16,
          "presence": 43
        })
    },
    graveWobble: {
      name: "Grave Wobble",
      collection: "Shadow Realms",
      engine: "synth",
      // Wobbling bass via filter LFO; rate is free-running, not transport-synced.
      settings: shadowRealmSettings("bass", {
          "origin": "hollow",
          "waveform": "square",
          "waveformB": "sawtooth",
          "waveFusion": 56,
          "oscBLevel": 0.34,
          "oscBDetune": -5,
          "subLevel": 43,
          "voiceSpread": 7,
          "beatTrackingMode": "fixed",
          "beatRate": 0.7,
          "attack": 0.02,
          "decay": 0.55,
          "sustain": 0.77,
          "release": 0.72,
          "cutoff": 1180,
          "resonance": 5.6,
          "lfoRate": 2.4,
          "lfoAmount": 850,
          "noiseType": "machine",
          "noiseAmount": 4,
          "stereoWidth": 15,
          "fmAmount": 6,
          "fmRatio": 1.5,
          "fmAttack": 0.01,
          "fmDecay": 0.65,
          "fmSustain": 0.28,
          "fmRelease": 0.52,
          "reverbMix": 0.14,
          "delayMix": 0.08,
          "masterVolume": 0.16,
          "presence": 37
        })
    },
    ironFistBass: {
      name: "Iron Fist Bass",
      collection: "Shadow Realms",
      engine: "synth",
      // Short, punchy bass with a bright FM attack and dry weight.
      settings: shadowRealmSettings("bass", {
          "origin": "pure",
          "waveform": "sawtooth",
          "waveformB": "triangle",
          "waveFusion": 11,
          "oscBLevel": 0.18,
          "oscBDetune": 0,
          "subLevel": 60,
          "voiceSpread": 0,
          "attack": 0.01,
          "decay": 0.18,
          "sustain": 0.39,
          "release": 0.21,
          "cutoff": 2100,
          "resonance": 2.1,
          "lfoAmount": 0,
          "noiseAmount": 0,
          "stereoWidth": 0,
          "fmAmount": 14,
          "fmRatio": 3,
          "fmAttack": 0.01,
          "fmDecay": 0.12,
          "fmSustain": 0,
          "fmRelease": 0.12,
          "reverbMix": 0.04,
          "delayMix": 0,
          "masterVolume": 0.18,
          "presence": 39
        })
    },
    corruptedCircuit: {
      name: "Corrupted Circuit",
      collection: "Shadow Realms",
      engine: "synth",
      // Harsh digital FM grit without a distortion effect; use careful volume.
      settings: shadowRealmSettings("bass", {
          "origin": "glass",
          "waveform": "square",
          "waveformB": "sawtooth",
          "waveFusion": 62,
          "oscBLevel": 0.38,
          "oscBDetune": 4,
          "subWaveform": "square",
          "subLevel": 29,
          "voiceSpread": 11,
          "attack": 0.01,
          "decay": 0.36,
          "sustain": 0.7,
          "release": 0.48,
          "cutoff": 3250,
          "resonance": 3.0,
          "lfoRate": 4.2,
          "lfoAmount": 250,
          "noiseType": "machine",
          "noiseAmount": 13,
          "stereoWidth": 16,
          "decoherence": 12,
          "fmAmount": 29,
          "fmRatio": 5.8,
          "fmAttack": 0.01,
          "fmDecay": 0.48,
          "fmSustain": 0.43,
          "fmRelease": 0.29,
          "reverbMix": 0.12,
          "delayMix": 0.07,
          "masterVolume": 0.11,
          "presence": 47
        })
    },
    velvetUndertow: {
      name: "Velvet Undertow",
      collection: "Shadow Realms",
      engine: "synth",
      // Warm rounded electronic bass with subtle drifting unison.
      settings: shadowRealmSettings("bass", {
          "origin": "vintage",
          "waveform": "triangle",
          "waveformB": "sine",
          "waveFusion": 23,
          "oscBLevel": 0.3,
          "oscBDetune": 5,
          "subLevel": 57,
          "voiceSpread": 6,
          "attack": 0.04,
          "decay": 0.51,
          "sustain": 0.73,
          "release": 0.93,
          "cutoff": 1260,
          "resonance": 1.2,
          "lfoRate": 0.4,
          "lfoAmount": 45,
          "noiseType": "air",
          "noiseAmount": 3,
          "drift": 11,
          "stereoWidth": 20,
          "deepDreamOrbit": false,
          "fmAmount": 2,
          "fmRatio": 1.0,
          "fmAttack": 0.08,
          "fmDecay": 0.5,
          "fmSustain": 0.1,
          "reverbMix": 0.16,
          "delayMix": 0,
          "masterVolume": 0.19,
          "presence": 18
        })
    },
    dreamDataBass: {
      name: "Dream Data Bass",
      collection: "Shadow Realms",
      engine: "synth",
      // Digital dreamy bass with a glass attack and atmospheric tail.
      settings: shadowRealmSettings("bass", {
          "origin": "glass",
          "waveform": "sine",
          "waveformB": "trapezoid",
          "waveFusion": 50,
          "dreamMorphMotion": true,
          "oscBLevel": 0.27,
          "oscBDetune": 8,
          "subLevel": 39,
          "voiceSpread": 20,
          "attack": 0.06,
          "decay": 0.65,
          "sustain": 0.52,
          "release": 2.2,
          "cutoff": 2700,
          "resonance": 2.8,
          "lfoRate": 0.3,
          "lfoAmount": 120,
          "noiseType": "cosmic",
          "noiseAmount": 8,
          "drift": 12,
          "stereoWidth": 58,
          "coherence": 27,
          "fmAmount": 13,
          "fmRatio": 4.4,
          "fmAttack": 0.02,
          "fmDecay": 0.82,
          "fmSustain": 0.08,
          "fmRelease": 1.2,
          "reverbMix": 0.39,
          "reverbDecay": 5.6,
          "delayMix": 0.22,
          "delayTime": 0.46,
          "masterVolume": 0.15,
          "presence": 39
        })
    },
    nightstepRoller: {
      name: "Nightstep Roller",
      collection: "Shadow Realms",
      engine: "synth",
      // Fast rolling DnB bass with a chattering filter and compact release.
      settings: shadowRealmSettings("bass", {
          "origin": "ancient",
          "waveform": "sawtooth",
          "waveformB": "square",
          "waveFusion": 46,
          "oscBLevel": 0.36,
          "oscBDetune": -8,
          "subLevel": 46,
          "voiceSpread": 10,
          "beatTrackingMode": "tempo",
          "beatTempo": 174,
          "beatDivision": 0.5,
          "attack": 0.01,
          "decay": 0.4,
          "sustain": 0.68,
          "release": 0.37,
          "cutoff": 1520,
          "resonance": 4.8,
          "lfoRate": 5.8,
          "lfoAmount": 640,
          "noiseType": "dark",
          "noiseAmount": 6,
          "stereoWidth": 13,
          "coherence": 22,
          "fmAmount": 12,
          "fmRatio": 2.5,
          "fmAttack": 0.01,
          "fmDecay": 0.33,
          "fmSustain": 0.23,
          "fmRelease": 0.28,
          "reverbMix": 0.1,
          "delayMix": 0.04,
          "masterVolume": 0.15,
          "presence": 46
        })
    },
  },

choir: {
    dreamChoir: {
        name: "Dream Choir",
        engine: "choir",

        settings: {
            attack: 0.45,
            decay: 1.4,
            sustain: 0.82,
            release: 2.2,

            origin: "pure",
            presence: 12,

            waveFusion: 0,
            waveFusionCurve: "smooth",
            dreamMorphMotion: false,

            noiseType: "air",
            noiseAmount: 0,
            drift: 2,
            stereoWidth: 45,
            deepDreamOrbit: false,

            reverbMix: 0.55,
            reverbDecay: 7.0,

            delayMix: 0.10,
            delayTime: 0.42,
            delayFeedback: 0.18,

            masterVolume: 0.80,
        },
    },
},

textures: {
    steelDrag: {
      name: "Steel Drag",
      collection: "Shadow Realms",
      engine: "synth",
      // Stylized metal scrape: hold then release a mid-high note; not recorded foley.
      settings: shadowRealmSettings("textures", {
          "origin": "glass",
          "waveform": "sawtooth",
          "waveformB": "square",
          "waveFusion": 69,
          "oscBLevel": 0.3,
          "oscBDetune": 18,
          "voiceSpread": 21,
          "attack": 0.55,
          "decay": 0.9,
          "sustain": 0.45,
          "release": 1.4,
          "filterType": "highpass",
          "cutoff": 1400,
          "resonance": 6.3,
          "lfoRate": 5.5,
          "lfoAmount": 740,
          "noiseType": "machine",
          "noiseAmount": 81,
          "drift": 21,
          "stereoWidth": 59,
          "decoherence": 44,
          "fmAmount": 24,
          "fmRatio": 7.2,
          "fmAttack": 0.45,
          "fmDecay": 1.3,
          "fmSustain": 0.46,
          "fmRelease": 0.9,
          "reverbMix": 0.44,
          "delayMix": 0.19,
          "masterVolume": 0.1,
          "presence": 41
        })
    },
    ironKnock: {
      name: "Iron Knock",
      collection: "Shadow Realms",
      engine: "synth",
      // Single synthetic metallic impact; a short key press triggers a reverb tail.
      settings: shadowRealmSettings("textures", {
          "origin": "ancient",
          "waveform": "square",
          "waveformB": "trapezoid",
          "waveFusion": 64,
          "oscBLevel": 0.38,
          "oscBDetune": 0,
          "attack": 0.01,
          "decay": 0.2,
          "sustain": 0,
          "release": 0.22,
          "filterType": "bandpass",
          "cutoff": 1880,
          "resonance": 6.8,
          "lfoRate": 2,
          "lfoAmount": 0,
          "noiseType": "machine",
          "noiseAmount": 81,
          "drift": 5,
          "stereoWidth": 24,
          "deepDreamOrbit": false,
          "fmAmount": 35,
          "fmRatio": 8.0,
          "fmAttack": 0.01,
          "fmDecay": 0.16,
          "fmSustain": 0,
          "fmRelease": 0.16,
          "reverbMix": 0.67,
          "reverbDecay": 5.9,
          "delayMix": 0.26,
          "delayTime": 0.39,
          "delayFeedback": 0.33,
          "masterVolume": 0.1,
          "presence": 43
        })
    },
    hollowFootfall: {
      name: "Hollow Footfall",
      collection: "Shadow Realms",
      engine: "synth",
      // One stylized footstep-like thud with corridor echoes per key press.
      settings: shadowRealmSettings("textures", {
          "origin": "hollow",
          "waveform": "triangle",
          "waveformB": "sine",
          "waveFusion": 16,
          "oscBLevel": 0.1,
          "subLevel": 17,
          "voiceSpread": 0,
          "attack": 0.01,
          "decay": 0.19,
          "sustain": 0,
          "release": 0.22,
          "filterType": "lowpass",
          "cutoff": 620,
          "resonance": 2.5,
          "lfoRate": 0.5,
          "lfoAmount": 0,
          "noiseType": "air",
          "noiseAmount": 70,
          "drift": 1,
          "stereoWidth": 36,
          "deepDreamOrbit": false,
          "fmAmount": 4,
          "fmRatio": 2.2,
          "fmAttack": 0.01,
          "fmDecay": 0.1,
          "fmSustain": 0,
          "fmRelease": 0.14,
          "reverbMix": 0.62,
          "reverbDecay": 5.6,
          "delayMix": 0.48,
          "delayTime": 0.41,
          "delayFeedback": 0.48,
          "masterVolume": 0.16,
          "presence": 18
        })
    },
    wallScratches: {
      name: "Wall Scratches",
      collection: "Shadow Realms",
      engine: "synth",
      // Rapid jagged scraping illusion; mid-high notes expose the texture.
      settings: shadowRealmSettings("textures", {
          "origin": "hollow",
          "waveform": "trapezoid",
          "waveformB": "sawtooth",
          "waveFusion": 52,
          "oscBLevel": 0.34,
          "oscBDetune": -9,
          "voiceSpread": 15,
          "attack": 0.09,
          "decay": 0.75,
          "sustain": 0.35,
          "release": 0.67,
          "filterType": "highpass",
          "cutoff": 970,
          "resonance": 7.8,
          "lfoRate": 6.3,
          "lfoAmount": 1450,
          "noiseType": "white",
          "noiseAmount": 91,
          "drift": 32,
          "stereoWidth": 49,
          "deepDreamOrbit": false,
          "decoherence": 32,
          "fmAmount": 18,
          "fmRatio": 9.2,
          "fmAttack": 0.08,
          "fmDecay": 0.7,
          "fmSustain": 0.38,
          "fmRelease": 0.55,
          "reverbMix": 0.29,
          "reverbDecay": 3.6,
          "delayMix": 0.16,
          "masterVolume": 0.1,
          "presence": 48
        })
    },
    abandonedVent: {
      name: "Abandoned Vent",
      collection: "Shadow Realms",
      engine: "synth",
      // Moving wind/air-bed illusion; hold one note and sweep the cutoff.
      settings: shadowRealmSettings("textures", {
          "origin": "dream",
          "waveform": "sine",
          "waveformB": "triangle",
          "waveFusion": 52,
          "oscBLevel": 0.1,
          "subLevel": 0,
          "voiceSpread": 10,
          "attack": 1.5,
          "decay": 1.4,
          "sustain": 0.85,
          "release": 4.5,
          "filterType": "highpass",
          "cutoff": 760,
          "resonance": 1.2,
          "lfoRate": 0.2,
          "lfoAmount": 440,
          "noiseType": "air",
          "noiseAmount": 100,
          "drift": 28,
          "stereoWidth": 87,
          "deepDreamOrbit": true,
          "decoherence": 23,
          "fmAmount": 1,
          "fmRatio": 1.5,
          "fmAttack": 1.3,
          "fmDecay": 2.2,
          "fmSustain": 0.16,
          "fmRelease": 2.4,
          "reverbMix": 0.75,
          "reverbDecay": 7.1,
          "delayMix": 0.23,
          "delayTime": 0.88,
          "masterVolume": 0.16,
          "presence": 23
        })
    },
    deadChannel: {
      name: "Dead Channel",
      collection: "Shadow Realms",
      engine: "synth",
      // TV-like static/fuzz bed; highpass white noise, with a pitched electronic undertone.
      settings: shadowRealmSettings("textures", {
          "origin": "glass",
          "waveform": "square",
          "waveformB": "triangle",
          "waveFusion": 46,
          "oscBLevel": 0.13,
          "subLevel": 0,
          "voiceSpread": 8,
          "attack": 0.1,
          "decay": 0.75,
          "sustain": 0.8,
          "release": 1.9,
          "filterType": "highpass",
          "cutoff": 3200,
          "resonance": 2.4,
          "lfoRate": 3.5,
          "lfoAmount": 520,
          "noiseType": "white",
          "noiseAmount": 100,
          "drift": 10,
          "stereoWidth": 62,
          "deepDreamOrbit": false,
          "decoherence": 20,
          "fmAmount": 7,
          "fmRatio": 4.0,
          "fmAttack": 0.1,
          "fmDecay": 0.5,
          "fmSustain": 0.22,
          "fmRelease": 0.7,
          "reverbMix": 0.28,
          "reverbDecay": 2.7,
          "delayMix": 0.08,
          "masterVolume": 0.12,
          "presence": 43
        })
    },
    factoryCorridor: {
      name: "Factory Corridor",
      collection: "Shadow Realms",
      engine: "synth",
      // Ancient machine rumble, occasional ticks and cavernous movement.
      settings: shadowRealmSettings("textures", {
          "origin": "ancient",
          "waveform": "triangle",
          "waveformB": "square",
          "waveFusion": 37,
          "oscBLevel": 0.26,
          "oscBDetune": 15,
          "subLevel": 21,
          "voiceSpread": 28,
          "beatTrackingMode": "fixed",
          "beatRate": 0.3,
          "attack": 0.85,
          "decay": 1.2,
          "sustain": 0.74,
          "release": 4.2,
          "filterType": "bandpass",
          "cutoff": 870,
          "resonance": 5.1,
          "lfoRate": 0.2,
          "lfoAmount": 180,
          "noiseType": "machine",
          "noiseAmount": 93,
          "drift": 24,
          "stereoWidth": 72,
          "deepDreamOrbit": true,
          "coherence": 25,
          "fmAmount": 9,
          "fmRatio": 3.2,
          "fmAttack": 0.7,
          "fmDecay": 1.4,
          "fmSustain": 0.28,
          "fmRelease": 2.3,
          "reverbMix": 0.71,
          "reverbDecay": 7.5,
          "delayMix": 0.36,
          "delayTime": 0.69,
          "masterVolume": 0.12,
          "presence": 28
        })
    },
    shatteredMirror: {
      name: "Shattered Mirror",
      collection: "Shadow Realms",
      engine: "synth",
      // A single bright FM/crystalline impact with dust flecks and long echoes.
      settings: shadowRealmSettings("textures", {
          "origin": "glass",
          "waveform": "sine",
          "waveformB": "trapezoid",
          "waveFusion": 73,
          "oscBLevel": 0.4,
          "oscBDetune": 24,
          "voiceSpread": 34,
          "attack": 0.01,
          "decay": 0.32,
          "sustain": 0,
          "release": 0.65,
          "filterType": "highpass",
          "cutoff": 1300,
          "resonance": 4.8,
          "lfoRate": 1.3,
          "lfoAmount": 100,
          "noiseType": "dust",
          "noiseAmount": 96,
          "drift": 6,
          "stereoWidth": 88,
          "deepDreamOrbit": true,
          "coherence": 18,
          "fmAmount": 31,
          "fmRatio": 11.0,
          "fmAttack": 0.01,
          "fmDecay": 0.23,
          "fmSustain": 0,
          "fmRelease": 0.39,
          "reverbMix": 0.8,
          "reverbDecay": 7.8,
          "delayMix": 0.32,
          "delayTime": 0.54,
          "delayFeedback": 0.42,
          "masterVolume": 0.08,
          "presence": 54
        })
    },
  },
};
    



// ========================================
// DREAM BINDER — DREAM ATLAS · 13 realms · 104 hand-voiced Synth patches.
// Additive factory bank registration only. Existing sounds remain byte-identical.
// All 104 settings are complete; loading one cannot inherit preceding controls.
// ========================================
const dreamAtlasRealms = [
  {
    "id": "lucidDreaming",
    "title": "Lucid Dreaming",
    "theme": "The moment you realize the world is a dream."
  },
  {
    "id": "cityscape",
    "title": "Cityscape",
    "theme": "Neon streets and windows that lead nowhere."
  },
  {
    "id": "houseOfMemories",
    "title": "The House of Memories",
    "theme": "Rooms, staircases and voices held inside the past."
  },
  {
    "id": "neverEndingFields",
    "title": "Never Ending Fields",
    "theme": "Wind, wild grass, distant lights and a horizon without an edge."
  },
  {
    "id": "ancientWorlds",
    "title": "Ancient Worlds",
    "theme": "Still water, ancient stone and impossible gardens."
  },
  {
    "id": "celestialDreams",
    "title": "Celestial Dreams",
    "theme": "Cloud oceans, thin air and the scale of impossible altitude."
  },
  {
    "id": "secretSparkleCaverns",
    "title": "Secret Sparkle Caverns",
    "theme": "Bioluminescent stone, impossible crystals and delicate echoes."
  },
  {
    "id": "shadowEncounters",
    "title": "Shadow Encounters",
    "theme": "Reflections that move differently from the original."
  },
  {
    "id": "forgottenRealms",
    "title": "Forgotten Realms",
    "theme": "Comforting places and memories that linger beyond waking."
  },
  {
    "id": "infiniteCarRide",
    "title": "Infinite Car Ride",
    "theme": "A nighttime road, passing lamps and nowhere to arrive."
  },
  {
    "id": "dreamDistortions",
    "title": "Dream Distortions",
    "theme": "Weightlessness, inverted gravity and disorientation."
  },
  {
    "id": "theVoid",
    "title": "The Void",
    "theme": "Missing moments and clocks out of agreement."
  },
  {
    "id": "sensualExperience",
    "title": "Sensual Experience",
    "theme": "Intimate warmth, closeness, tenderness and embodied dream sensation."
  }
];
const dreamAtlasPatches = [
  {
    "key": "atlas_lucidStates_Conscious_Awakening",
    "name": "Conscious Awakening",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "pads",
    "description": "A horizon of light gradually comes into focus.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "dream",
      "waveFusion": 58,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 6,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 13,
      "stereoWidth": 72,
      "deepDreamOrbit": true,
      "coherence": 31,
      "decoherence": 4,
      "fmAmount": 8,
      "fmRatio": 2.5,
      "fmAttack": 1.2,
      "fmDecay": 0.8,
      "fmSustain": 0.38,
      "fmRelease": 0.3,
      "attack": 1.65,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.8,
      "filterType": "lowpass",
      "cutoff": 3100,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 125,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_Weightless_Geometry",
    "name": "Weightless Geometry",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "pads",
    "description": "A floating bodyless room with gentle inner motion.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "dream",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 21,
      "oscBLevel": 0.35,
      "oscBDetune": 6,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.17,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 13,
      "stereoWidth": 87,
      "deepDreamOrbit": true,
      "coherence": 49,
      "decoherence": 4,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.95,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 1500,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.72,
      "reverbDecay": 5.7,
      "delayMix": 0.12,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_The_Memory_Returns",
    "name": "The Memory Returns",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "keys",
    "description": "A clear note carrying a half-remembered melody.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 18,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 6,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 4,
      "drift": 13,
      "stereoWidth": 72,
      "deepDreamOrbit": true,
      "coherence": 31,
      "decoherence": 4,
      "fmAmount": 18,
      "fmRatio": 3.0,
      "fmAttack": 0.01,
      "fmDecay": 0.52,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.012,
      "decay": 1.35,
      "sustain": 0.16,
      "release": 3.6,
      "filterType": "lowpass",
      "cutoff": 3400,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.51,
      "reverbDecay": 5.8,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_Familiar_Stranger",
    "name": "Familiar Stranger",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "leads",
    "description": "A voice-like tone, friendly yet impossibly unfamiliar.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 32,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": -9,
      "voiceSpread": 26,
      "beatTrackingMode": "fixed",
      "beatRate": 0.44,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 13,
      "stereoWidth": 72,
      "deepDreamOrbit": true,
      "coherence": 31,
      "decoherence": 4,
      "fmAmount": 7,
      "fmRatio": 1.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.22,
      "decay": 0.72,
      "sustain": 0.82,
      "release": 2.8,
      "filterType": "lowpass",
      "cutoff": 2350,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 5.8,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 37,
      "glideEnabled": true,
      "glideTime": 0.16,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_Soft_Lucidity",
    "name": "Soft Lucidity",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "bass",
    "description": "An elastic, soft pulse beneath the awakening.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 12,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 53,
      "oscBLevel": 0.22,
      "oscBDetune": 6,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 40,
      "decoherence": 4,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.022,
      "decay": 0.47,
      "sustain": 0.52,
      "release": 0.58,
      "filterType": "lowpass",
      "cutoff": 1150,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.14,
      "reverbDecay": 2.0,
      "delayMix": 0.04,
      "delayTime": 0.4,
      "delayFeedback": 0.12,
      "masterVolume": 0.17,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_Beyond_the_Window",
    "name": "Beyond the Window",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "textures",
    "description": "An airy exterior world heard through distant glass.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 43,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 6,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 73,
      "drift": 22,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 31,
      "decoherence": 4,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.2,
      "decay": 0.9,
      "sustain": 0.76,
      "release": 4.3,
      "filterType": "highpass",
      "cutoff": 950,
      "resonance": 3.5,
      "lfoRate": 0.3,
      "lfoAmount": 205,
      "lfoDestination": "filter",
      "reverbMix": 0.74,
      "reverbDecay": 5.8,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.11,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_lucidStates_Dream_Sequence",
    "name": "Dream Sequence",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "arpeggiator",
    "description": "Flowing eighth-note pearls through a lucid landscape.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "dream",
      "waveFusion": 43,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 6,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 31,
      "decoherence": 4,
      "fmAmount": 23,
      "fmRatio": 5,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.015,
      "decay": 0.36,
      "sustain": 0.12,
      "release": 0.6,
      "filterType": "lowpass",
      "cutoff": 4400,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 5.8,
      "delayMix": 0.28,
      "delayTime": 0.33,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.63,
      "arpTempo": 92
    }
  },
  {
    "key": "atlas_lucidStates_Between_Two_Sleeps",
    "name": "Between Two Sleeps",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "pads",
    "description": "Euphoric calm that wavers at the edge of waking.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "square",
      "origin": "dream",
      "waveFusion": 64,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 6,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.26,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 13,
      "stereoWidth": 72,
      "deepDreamOrbit": true,
      "coherence": 26,
      "decoherence": 17,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.3,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.7,
      "filterType": "lowpass",
      "cutoff": 2550,
      "resonance": 2.1,
      "lfoRate": 0.1,
      "lfoAmount": 90,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.37,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 37,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Neon_Afterimage",
    "name": "Neon Afterimage",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "pads",
    "description": "Blue-purple neon stains wet pavement after midnight.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sawtooth",
      "origin": "glass",
      "waveFusion": 61,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 14,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 7,
      "drift": 10,
      "stereoWidth": 61,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.12,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.1,
      "filterType": "lowpass",
      "cutoff": 1900,
      "resonance": 2.1,
      "lfoRate": 0.3,
      "lfoAmount": 185,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.44,
      "delayFeedback": 0.36,
      "masterVolume": 0.14,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Empty_Boulevard",
    "name": "Empty Boulevard",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "pads",
    "description": "A vast abandoned boulevard humming at 3 a.m.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 25,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 24,
      "oscBLevel": 0.35,
      "oscBDetune": 8,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.35,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 27,
      "drift": 10,
      "stereoWidth": 78,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.2,
      "filterType": "lowpass",
      "cutoff": 1070,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.67,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.38,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Rain_on_Glass",
    "name": "Rain on Glass",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "keys",
    "description": "Bright points of light against a rainy window.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 31,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 8,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 19,
      "drift": 10,
      "stereoWidth": 61,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 24,
      "fmRatio": 6.1,
      "fmAttack": 0.01,
      "fmDecay": 0.27,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.012,
      "decay": 0.46,
      "sustain": 0.1,
      "release": 1.8,
      "filterType": "lowpass",
      "cutoff": 6000,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 4.8,
      "delayMix": 0.2,
      "delayTime": 0.28,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Rooftop_Transmission",
    "name": "Rooftop Transmission",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "leads",
    "description": "A narrow analog signal crossing a forest of antennas.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "sawtooth",
      "origin": "glass",
      "waveFusion": 46,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 8,
      "voiceSpread": 16,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 12,
      "drift": 10,
      "stereoWidth": 61,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 13,
      "fmRatio": 2.2,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.04,
      "decay": 0.72,
      "sustain": 0.77,
      "release": 2.4,
      "filterType": "lowpass",
      "cutoff": 3000,
      "resonance": 4.8,
      "lfoRate": 0.7,
      "lfoAmount": 80,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 4.8,
      "delayMix": 0.2,
      "delayTime": 0.38,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 49,
      "glideEnabled": true,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Underground_Current",
    "name": "Underground Current",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "bass",
    "description": "The mechanical heart beneath a sleeping city.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 67,
      "oscBLevel": 0.22,
      "oscBDetune": 3,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 5,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.011,
      "decay": 0.3,
      "sustain": 0.68,
      "release": 0.45,
      "filterType": "lowpass",
      "cutoff": 880,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.09,
      "reverbDecay": 2.0,
      "delayMix": 0.03,
      "delayTime": 0.38,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Ventilation_Shaft",
    "name": "Ventilation Shaft",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "textures",
    "description": "Filtered ventilation and deep infrastructure echoes.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 49,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 8,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 83,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 39,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.5,
      "decay": 0.9,
      "sustain": 0.75,
      "release": 2.6,
      "filterType": "highpass",
      "cutoff": 720,
      "resonance": 3.5,
      "lfoRate": 1.5,
      "lfoAmount": 320,
      "lfoDestination": "filter",
      "reverbMix": 0.6,
      "reverbDecay": 4.8,
      "delayMix": 0.19,
      "delayTime": 0.38,
      "delayFeedback": 0.22,
      "masterVolume": 0.1,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cityscapes_Crosswalk_at_Infinity",
    "name": "Crosswalk at Infinity",
    "atlasRealm": "cityscape",
    "collection": "Cityscape",
    "category": "arpeggiator",
    "description": "A restless sixteenth-note signal between silent avenues.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 49,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 8,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 19,
      "fmRatio": 3.7,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.19,
      "sustain": 0.08,
      "release": 0.38,
      "filterType": "lowpass",
      "cutoff": 2750,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.26,
      "reverbDecay": 4.8,
      "delayMix": 0.31,
      "delayTime": 0.38,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 3,
      "arpMode": "asPlayed",
      "arpGate": 0.44,
      "arpTempo": 116
    }
  },
  {
    "key": "atlas_cityscapes_Skyline_Receding",
    "name": "Skyline Receding",
    "atlasRealm": "forgottenRealms",
    "collection": "Forgotten Realms",
    "category": "pads",
    "description": "Buildings shrink into a misty magnetic skyline.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 52,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 8,
      "voiceSpread": 54,
      "beatTrackingMode": "tempo",
      "beatRate": 0.5,
      "beatTempo": 92,
      "beatDivision": 2,
      "noiseType": "air",
      "noiseAmount": 22,
      "drift": 10,
      "stereoWidth": 87,
      "deepDreamOrbit": true,
      "coherence": 16,
      "decoherence": 16,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.5,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 2800,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 140,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.38,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 49,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_Sunlit_Hallway",
    "name": "Sunlit Hallway",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "pads",
    "description": "A warm doorway to somewhere you once knew.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "vintage",
      "waveFusion": 17,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 4,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 15,
      "drift": 12,
      "stereoWidth": 49,
      "deepDreamOrbit": true,
      "coherence": 40,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.8,
      "filterType": "lowpass",
      "cutoff": 1950,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.64,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_The_Unopened_Room",
    "name": "The Unopened Room",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "pads",
    "description": "A dim room full of things nobody remembers.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "hollow",
      "waveFusion": 22,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 16,
      "oscBLevel": 0.35,
      "oscBDetune": 4,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.2,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 21,
      "drift": 12,
      "stereoWidth": 71,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 24,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.4,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.7,
      "filterType": "lowpass",
      "cutoff": 780,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_Music_Box_on_the_Shelf",
    "name": "Music Box on the Shelf",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "keys",
    "description": "Fragile struck tones with an intimate nostalgic tail.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "vintage",
      "waveFusion": 16,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 4,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 4,
      "drift": 12,
      "stereoWidth": 49,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 15,
      "fmRatio": 4.0,
      "fmAttack": 0.01,
      "fmDecay": 0.39,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.8,
      "sustain": 0.08,
      "release": 2.9,
      "filterType": "lowpass",
      "cutoff": 4200,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.42,
      "reverbDecay": 4.4,
      "delayMix": 0.2,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_A_Voice_from_Upstairs",
    "name": "A Voice from Upstairs",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "leads",
    "description": "A distant invitation from the top of the stairs.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 38,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": -7,
      "voiceSpread": 26,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 5,
      "drift": 12,
      "stereoWidth": 49,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 7,
      "fmRatio": 2.1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.31,
      "decay": 0.72,
      "sustain": 0.83,
      "release": 3.3,
      "filterType": "lowpass",
      "cutoff": 1560,
      "resonance": 2.5,
      "lfoRate": 0.2,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 4.4,
      "delayMix": 0.2,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 31,
      "glideEnabled": true,
      "glideTime": 0.23,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_Floorboard_Heartbeat",
    "name": "Floorboard Heartbeat",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "bass",
    "description": "A soft rounded thump heard through wooden flooring.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 12,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 48,
      "oscBLevel": 0.22,
      "oscBDetune": 4,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 6,
      "fmRatio": 1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.021,
      "decay": 0.36,
      "sustain": 0.3,
      "release": 0.52,
      "filterType": "lowpass",
      "cutoff": 670,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.11,
      "reverbDecay": 2.0,
      "delayMix": 0,
      "delayTime": 0.46,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_Wallpaper_Hiss",
    "name": "Wallpaper Hiss",
    "atlasRealm": "forgottenRealms",
    "collection": "Forgotten Realms",
    "category": "textures",
    "description": "A curtain of old tape grain around a fading room.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "square",
      "origin": "vintage",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 4,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "white",
      "noiseAmount": 82,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.65,
      "decay": 1.2,
      "sustain": 0.65,
      "release": 3.4,
      "filterType": "highpass",
      "cutoff": 2000,
      "resonance": 3.5,
      "lfoRate": 0.2,
      "lfoAmount": 120,
      "lfoDestination": "filter",
      "reverbMix": 0.66,
      "reverbDecay": 4.4,
      "delayMix": 0.19,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.1,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_houseOfMemories_Staircase_Repetition",
    "name": "Staircase Repetition",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "arpeggiator",
    "description": "Gentle quarter-note steps ascending through forgotten floors.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "vintage",
      "waveFusion": 29,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 4,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 12,
      "fmRatio": 3,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.013,
      "decay": 0.55,
      "sustain": 0.09,
      "release": 0.9,
      "filterType": "lowpass",
      "cutoff": 2100,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 4.4,
      "delayMix": 0.29,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 1,
      "arpMode": "up",
      "arpGate": 0.73,
      "arpTempo": 74
    }
  },
  {
    "key": "atlas_houseOfMemories_Photograph_in_Rain",
    "name": "Photograph in Rain",
    "atlasRealm": "forgottenRealms",
    "collection": "Forgotten Realms",
    "category": "keys",
    "description": "A cloudy pluck like a picture slowly dissolving.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "vintage",
      "waveFusion": 33,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 4,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 22,
      "drift": 19,
      "stereoWidth": 49,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 0,
      "fmAmount": 8,
      "fmRatio": 2.3,
      "fmAttack": 0.01,
      "fmDecay": 0.38,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.04,
      "decay": 1.6,
      "sustain": 0.19,
      "release": 3.1,
      "filterType": "lowpass",
      "cutoff": 1300,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 4.4,
      "delayMix": 0.21,
      "delayTime": 0.46,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 31,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Golden_Distance",
    "name": "Golden Distance",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "pads",
    "description": "Grass and afternoon sunlight extending forever.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 28,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 3,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 18,
      "drift": 9,
      "stereoWidth": 84,
      "deepDreamOrbit": true,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 5,
      "fmRatio": 2.1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.85,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 3000,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 95,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Blue_Hour_Prairie",
    "name": "Blue Hour Prairie",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "pads",
    "description": "Fields turning blue as the last sunlight disappears.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "sawtooth",
      "origin": "hollow",
      "waveFusion": 18,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 19,
      "oscBLevel": 0.35,
      "oscBDetune": 3,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.16,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 17,
      "drift": 9,
      "stereoWidth": 84,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.9,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 900,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Dew_on_the_Grass",
    "name": "Dew on the Grass",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "keys",
    "description": "Light crystalline drops suspended over the meadow.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 24,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 3,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 12,
      "drift": 9,
      "stereoWidth": 84,
      "deepDreamOrbit": true,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 20,
      "fmRatio": 5.4,
      "fmAttack": 0.01,
      "fmDecay": 0.3,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.44,
      "sustain": 0.08,
      "release": 2.3,
      "filterType": "lowpass",
      "cutoff": 4900,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 6.3,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Distant_Shepherd",
    "name": "Distant Shepherd",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "leads",
    "description": "A gentle singing line from the far side of the field.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 39,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 3,
      "voiceSpread": 24,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 6,
      "drift": 9,
      "stereoWidth": 84,
      "deepDreamOrbit": true,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 7,
      "fmRatio": 2.1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.28,
      "decay": 0.72,
      "sustain": 0.79,
      "release": 2.8,
      "filterType": "lowpass",
      "cutoff": 1900,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 52,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 6.3,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 33,
      "glideEnabled": true,
      "glideTime": 0.18,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Roots_Beneath_Earth",
    "name": "Roots Beneath Earth",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "bass",
    "description": "Warm deep vibration beneath the open landscape.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 12,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 61,
      "oscBLevel": 0.22,
      "oscBDetune": 3,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.045,
      "decay": 0.7,
      "sustain": 0.78,
      "release": 1.0,
      "filterType": "lowpass",
      "cutoff": 780,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.12,
      "reverbDecay": 2.0,
      "delayMix": 0,
      "delayTime": 0.4,
      "delayFeedback": 0.12,
      "masterVolume": 0.14,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Grasswind",
    "name": "Grasswind",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "textures",
    "description": "A soft-moving synthetic breeze through endless stalks.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 31,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 3,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 94,
      "drift": 18,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.6,
      "decay": 0.9,
      "sustain": 0.83,
      "release": 4.2,
      "filterType": "highpass",
      "cutoff": 1250,
      "resonance": 3.5,
      "lfoRate": 0.4,
      "lfoAmount": 230,
      "lfoDestination": "filter",
      "reverbMix": 0.57,
      "reverbDecay": 6.3,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.11,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_neverEndingFields_Fireflies_by_the_Road",
    "name": "Fireflies by the Road",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "arpeggiator",
    "description": "Unhurried eighth-note sparks appearing beyond the grass.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 31,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 3,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 7,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 48,
      "decoherence": 0,
      "fmAmount": 19,
      "fmRatio": 6.2,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.29,
      "sustain": 0.08,
      "release": 0.83,
      "filterType": "lowpass",
      "cutoff": 4400,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 6.3,
      "delayMix": 0.34,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "random",
      "arpGate": 0.5,
      "arpTempo": 83
    }
  },
  {
    "key": "atlas_neverEndingFields_After_the_Rain",
    "name": "After the Rain",
    "atlasRealm": "neverEndingFields",
    "collection": "Never Ending Fields",
    "category": "pads",
    "description": "A quiet clean landscape stretching beyond memory.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "trapezoid",
      "origin": "dream",
      "waveFusion": 47,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 3,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 24,
      "drift": 13,
      "stereoWidth": 84,
      "deepDreamOrbit": true,
      "coherence": 52,
      "decoherence": 0,
      "fmAmount": 9,
      "fmRatio": 4,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.25,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.7,
      "filterType": "lowpass",
      "cutoff": 3900,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.78,
      "reverbDecay": 5.7,
      "delayMix": 0.18,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 33,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Castle_Beneath_Clouds",
    "name": "Castle Beneath Clouds",
    "atlasRealm": "forgottenRealms",
    "collection": "Forgotten Realms",
    "category": "pads",
    "description": "Immense stone towers rising into luminous cloud.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "ancient",
      "waveFusion": 40,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 16,
      "oscBLevel": 0.35,
      "oscBDetune": 7,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.29,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 14,
      "drift": 12,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 37,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.9,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 1560,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.76,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Stillwater_Garden",
    "name": "Stillwater Garden",
    "atlasRealm": "forgottenRealms",
    "collection": "Forgotten Realms",
    "category": "pads",
    "description": "A vast pond almost completely without a ripple.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 20,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 2,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 5,
      "drift": 3,
      "stereoWidth": 81,
      "deepDreamOrbit": true,
      "coherence": 54,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 2,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.2,
      "filterType": "lowpass",
      "cutoff": 2200,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.09,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Silver_Fountain",
    "name": "Silver Fountain",
    "atlasRealm": "ancientWorlds",
    "collection": "Ancient Worlds",
    "category": "keys",
    "description": "Tiny bright droplets between old marble pillars.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 26,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 7,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 14,
      "drift": 12,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 25,
      "decoherence": 0,
      "fmAmount": 26,
      "fmRatio": 7.1,
      "fmAttack": 0.01,
      "fmDecay": 0.31,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.6,
      "sustain": 0.12,
      "release": 2.8,
      "filterType": "lowpass",
      "cutoff": 5900,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 6.4,
      "delayMix": 0.2,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Keeper_of_the_Gate",
    "name": "Keeper of the Gate",
    "atlasRealm": "ancientWorlds",
    "collection": "Ancient Worlds",
    "category": "leads",
    "description": "A broad ancient melody echoing from an empty watchtower.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sawtooth",
      "origin": "ancient",
      "waveFusion": 38,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 7,
      "voiceSpread": 27,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 14,
      "drift": 12,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 25,
      "decoherence": 0,
      "fmAmount": 10,
      "fmRatio": 2.8,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.17,
      "decay": 0.72,
      "sustain": 0.8,
      "release": 3.5,
      "filterType": "lowpass",
      "cutoff": 2050,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 6.4,
      "delayMix": 0.2,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 38,
      "glideEnabled": true,
      "glideTime": 0.14,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Moat_Below",
    "name": "Moat Below",
    "atlasRealm": "ancientWorlds",
    "collection": "Ancient Worlds",
    "category": "bass",
    "description": "Deep measured bass under the still surface of a moat.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "ancient",
      "waveFusion": 14,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 56,
      "oscBLevel": 0.22,
      "oscBDetune": 7,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 25,
      "decoherence": 0,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.038,
      "decay": 0.46,
      "sustain": 0.68,
      "release": 0.76,
      "filterType": "lowpass",
      "cutoff": 940,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.18,
      "reverbDecay": 2.0,
      "delayMix": 0.04,
      "delayTime": 0.53,
      "delayFeedback": 0.12,
      "masterVolume": 0.16,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Stone_Hall_Drips",
    "name": "Stone Hall Drips",
    "atlasRealm": "ancientWorlds",
    "collection": "Ancient Worlds",
    "category": "textures",
    "description": "Water-like synthetic ticks receding in a huge hall.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "ancient",
      "waveFusion": 37,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 7,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 63,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 25,
      "decoherence": 0,
      "fmAmount": 34,
      "fmRatio": 9.1,
      "fmAttack": 0.01,
      "fmDecay": 0.15,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.18,
      "sustain": 0.05,
      "release": 2.1,
      "filterType": "lowpass",
      "cutoff": 5000,
      "resonance": 3.5,
      "lfoRate": 0.8,
      "lfoAmount": 220,
      "lfoDestination": "filter",
      "reverbMix": 0.55,
      "reverbDecay": 6.4,
      "delayMix": 0.42,
      "delayTime": 0.7,
      "delayFeedback": 0.22,
      "masterVolume": 0.09,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_castlesAndPonds_Court_of_Lanterns",
    "name": "Court of Lanterns",
    "atlasRealm": "ancientWorlds",
    "collection": "Ancient Worlds",
    "category": "arpeggiator",
    "description": "A gently descending eighth-note court dance.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "ancient",
      "waveFusion": 37,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 7,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 25,
      "decoherence": 0,
      "fmAmount": 21,
      "fmRatio": 4.5,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.016,
      "decay": 0.38,
      "sustain": 0.1,
      "release": 0.72,
      "filterType": "lowpass",
      "cutoff": 3800,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 6.4,
      "delayMix": 0.29,
      "delayTime": 0.53,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "down",
      "arpGate": 0.66,
      "arpTempo": 88
    }
  },
  {
    "key": "atlas_castlesAndPonds_Moon_on_the_Water",
    "name": "Moon on the Water",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "Moonlight moving through the reflected castle.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "ancient",
      "waveFusion": 46,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 7,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 14,
      "drift": 12,
      "stereoWidth": 92,
      "deepDreamOrbit": true,
      "coherence": 32,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.3,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.6,
      "filterType": "lowpass",
      "cutoff": 3000,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 160,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 38,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Above_the_Cloud_Sea",
    "name": "Above the Cloud Sea",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "An endless canopy of white clouds from the summit.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "sawtooth",
      "origin": "cosmic",
      "waveFusion": 30,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 9,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 25,
      "drift": 22,
      "stereoWidth": 92,
      "deepDreamOrbit": true,
      "coherence": 35,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.95,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 2850,
      "resonance": 2.1,
      "lfoRate": 0.1,
      "lfoAmount": 105,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_The_Summit_is_Silent",
    "name": "The Summit is Silent",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "Thin frozen air, absolute stillness, immense distance.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "cosmic",
      "waveFusion": 17,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 9,
      "voiceSpread": 82,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 36,
      "drift": 6,
      "stereoWidth": 97,
      "deepDreamOrbit": true,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 2,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 1220,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.81,
      "reverbDecay": 5.7,
      "delayMix": 0.08,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Ice_Crystal_Sunlight",
    "name": "Ice-Crystal Sunlight",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "keys",
    "description": "Hard, glittering points of reflected alpine sun.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 9,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 18,
      "drift": 22,
      "stereoWidth": 92,
      "deepDreamOrbit": true,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 31,
      "fmRatio": 8.3,
      "fmAttack": 0.01,
      "fmDecay": 0.21,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.29,
      "sustain": 0.06,
      "release": 2.8,
      "filterType": "lowpass",
      "cutoff": 7100,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 7.2,
      "delayMix": 0.2,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Skyline_Call",
    "name": "Skyline Call",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "leads",
    "description": "A high open melodic signal across vast alpine air.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "triangle",
      "origin": "cosmic",
      "waveFusion": 39,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 9,
      "voiceSpread": 26,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 12,
      "drift": 22,
      "stereoWidth": 92,
      "deepDreamOrbit": true,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 12,
      "fmRatio": 2.4,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.37,
      "decay": 0.72,
      "sustain": 0.73,
      "release": 3.8,
      "filterType": "lowpass",
      "cutoff": 3600,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 7.2,
      "delayMix": 0.2,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 41,
      "glideEnabled": true,
      "glideTime": 0.13,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Bedrock_Resonance",
    "name": "Bedrock Resonance",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "bass",
    "description": "Ancient rock vibrating underneath immense peaks.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "square",
      "origin": "cosmic",
      "waveFusion": 45,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 68,
      "oscBLevel": 0.22,
      "oscBDetune": 9,
      "voiceSpread": 8,
      "beatTrackingMode": "fixed",
      "beatRate": 0.2,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 15,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.09,
      "decay": 0.76,
      "sustain": 0.82,
      "release": 1.6,
      "filterType": "lowpass",
      "cutoff": 740,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.21,
      "reverbDecay": 2.0,
      "delayMix": 0.02,
      "delayTime": 0.67,
      "delayFeedback": 0.12,
      "masterVolume": 0.13,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Glacial_Draft",
    "name": "Glacial Draft",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "textures",
    "description": "A synthetic icy wind crossing bare mountain faces.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "cosmic",
      "waveFusion": 45,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 9,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 96,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.5,
      "decay": 0.9,
      "sustain": 0.84,
      "release": 4.5,
      "filterType": "highpass",
      "cutoff": 1600,
      "resonance": 3.5,
      "lfoRate": 0.6,
      "lfoAmount": 300,
      "lfoDestination": "filter",
      "reverbMix": 0.63,
      "reverbDecay": 7.2,
      "delayMix": 0.19,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.1,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Cloudstep_Ascension",
    "name": "Cloudstep Ascension",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "arpeggiator",
    "description": "Bright quarter-note steps slowly climbing above the clouds.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 45,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 9,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 24,
      "decoherence": 0,
      "fmAmount": 24,
      "fmRatio": 6.5,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.38,
      "sustain": 0.13,
      "release": 1.0,
      "filterType": "lowpass",
      "cutoff": 4400,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 7.2,
      "delayMix": 0.35,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 1,
      "arpMode": "up",
      "arpGate": 0.57,
      "arpTempo": 68
    }
  },
  {
    "key": "atlas_dreamMountainPeaks_Solar_Halo",
    "name": "Solar Halo",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "An enormous halo in an impossibly clear sky.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "sine",
      "origin": "cosmic",
      "waveFusion": 57,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 9,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 25,
      "drift": 22,
      "stereoWidth": 92,
      "deepDreamOrbit": true,
      "coherence": 44,
      "decoherence": 8,
      "fmAmount": 15,
      "fmRatio": 2.7,
      "fmAttack": 0.9,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.2,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 3950,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.67,
      "delayFeedback": 0.22,
      "masterVolume": 0.13,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Blue_Crystal_Cathedral",
    "name": "Blue Crystal Cathedral",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "pads",
    "description": "A cavern cathedral gently singing through its crystals.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 59,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 13,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 24,
      "drift": 8,
      "stereoWidth": 88,
      "deepDreamOrbit": true,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 19,
      "fmRatio": 6.3,
      "fmAttack": 0.9,
      "fmDecay": 0.8,
      "fmSustain": 0.18,
      "fmRelease": 0.3,
      "attack": 1.5,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 4300,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Cave_of_Sleeping_Stars",
    "name": "Cave of Sleeping Stars",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "Tiny lights embedded in a completely dark ceiling.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 25,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 11,
      "oscBLevel": 0.35,
      "oscBDetune": 13,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.24,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 39,
      "drift": 8,
      "stereoWidth": 88,
      "deepDreamOrbit": true,
      "coherence": 19,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.85,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 1700,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.78,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Prism_Drops",
    "name": "Prism Drops",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "keys",
    "description": "Struck glass drops with bright upper partials.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 35,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 13,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 24,
      "drift": 8,
      "stereoWidth": 88,
      "deepDreamOrbit": true,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 37,
      "fmRatio": 9.3,
      "fmAttack": 0.01,
      "fmDecay": 0.22,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.34,
      "sustain": 0.07,
      "release": 2.9,
      "filterType": "lowpass",
      "cutoff": 6800,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.63,
      "reverbDecay": 7.4,
      "delayMix": 0.2,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.11,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Light_Through_Quartz",
    "name": "Light Through Quartz",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "leads",
    "description": "A thin luminous thread tracing cracks in stone.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 44,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 13,
      "voiceSpread": 24,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 11,
      "drift": 8,
      "stereoWidth": 88,
      "deepDreamOrbit": true,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 22,
      "fmRatio": 7.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.12,
      "decay": 0.72,
      "sustain": 0.74,
      "release": 2.4,
      "filterType": "lowpass",
      "cutoff": 5600,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 7.4,
      "delayMix": 0.2,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 46,
      "glideEnabled": true,
      "glideTime": 0.11,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Crystal_Foundation",
    "name": "Crystal Foundation",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "bass",
    "description": "A smooth sub-bass running beneath the glitter.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 19,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 57,
      "oscBLevel": 0.22,
      "oscBDetune": 13,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 12,
      "fmRatio": 3.2,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.035,
      "decay": 0.55,
      "sustain": 0.57,
      "release": 0.82,
      "filterType": "lowpass",
      "cutoff": 1320,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.2,
      "reverbDecay": 2.0,
      "delayMix": 0.09,
      "delayTime": 0.49,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Selenite_Scratches",
    "name": "Selenite Scratches",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "textures",
    "description": "Stylized crystalline scraping, brittle shimmer and echoes.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 64,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 13,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 88,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 42,
      "fmRatio": 10.4,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.35,
      "decay": 0.9,
      "sustain": 0.33,
      "release": 1.7,
      "filterType": "highpass",
      "cutoff": 2500,
      "resonance": 6.5,
      "lfoRate": 5.1,
      "lfoAmount": 700,
      "lfoDestination": "filter",
      "reverbMix": 0.55,
      "reverbDecay": 7.4,
      "delayMix": 0.19,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.08,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Crystal_Rain_Sequence",
    "name": "Crystal Rain Sequence",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "arpeggiator",
    "description": "Rapid thirty-second-note crystals suspended in echo.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 47,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 13,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 28,
      "decoherence": 0,
      "fmAmount": 36,
      "fmRatio": 8.6,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.18,
      "sustain": 0.03,
      "release": 0.51,
      "filterType": "lowpass",
      "cutoff": 6500,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 7.4,
      "delayMix": 0.42,
      "delayTime": 0.31,
      "delayFeedback": 0.22,
      "masterVolume": 0.1,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 4,
      "arpMode": "updown",
      "arpGate": 0.42,
      "arpTempo": 84
    }
  },
  {
    "key": "atlas_secretSparkleCaverns_Geode_Opening",
    "name": "Geode Opening",
    "atlasRealm": "secretSparkleCaverns",
    "collection": "Secret Sparkle Caverns",
    "category": "keys",
    "description": "A dense resonant strike revealing glassy overtones.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 69,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 13,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 13,
      "drift": 8,
      "stereoWidth": 88,
      "deepDreamOrbit": true,
      "coherence": 46,
      "decoherence": 0,
      "fmAmount": 30,
      "fmRatio": 5.7,
      "fmAttack": 0.01,
      "fmDecay": 0.61,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 1.17,
      "sustain": 0.17,
      "release": 3.4,
      "filterType": "lowpass",
      "cutoff": 3750,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 7.4,
      "delayMix": 0.2,
      "delayTime": 0.49,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 46,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_The_Other_Side",
    "name": "The Other Side",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "pads",
    "description": "A smooth reflection opens into an unrelated room.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 61,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": -13,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.28,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 9,
      "drift": 24,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 34,
      "decoherence": 29,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.75,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.8,
      "filterType": "lowpass",
      "cutoff": 2700,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.48,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Reflections_Misalign",
    "name": "Reflections Misalign",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "pads",
    "description": "Two copies of the same world slowly drifting apart.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 52,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 24,
      "voiceSpread": 89,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 9,
      "drift": 24,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 9,
      "decoherence": 48,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.1,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 1600,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 240,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.48,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Silver_Fingertips",
    "name": "Silver Fingertips",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "keys",
    "description": "Cold reflective keys; one strike produces split-colored echoes.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 59,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": -13,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 9,
      "drift": 24,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 20,
      "decoherence": 27,
      "fmAmount": 28,
      "fmRatio": 6.9,
      "fmAttack": 0.01,
      "fmDecay": 0.3,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.011,
      "decay": 0.69,
      "sustain": 0.13,
      "release": 2.7,
      "filterType": "lowpass",
      "cutoff": 4750,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 5.8,
      "delayMix": 0.43,
      "delayTime": 0.27,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Reverse_Doppelg_nger",
    "name": "Reverse Doppelgänger",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "leads",
    "description": "An unstable voice moving between near-identical timbres.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 45,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": -13,
      "voiceSpread": 26,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 9,
      "drift": 39,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 20,
      "decoherence": 27,
      "fmAmount": 17,
      "fmRatio": 2.7,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.18,
      "decay": 0.72,
      "sustain": 0.76,
      "release": 2.9,
      "filterType": "lowpass",
      "cutoff": 2500,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 5.8,
      "delayMix": 0.2,
      "delayTime": 0.48,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 44,
      "glideEnabled": true,
      "glideTime": 0.31,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Behind_the_Mirror",
    "name": "Behind the Mirror",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "bass",
    "description": "A hollow, glass-edged pulse on the wrong side of reality.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 26,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 41,
      "oscBLevel": 0.22,
      "oscBDetune": -13,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 20,
      "decoherence": 27,
      "fmAmount": 16,
      "fmRatio": 3.8,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.02,
      "decay": 0.46,
      "sustain": 0.67,
      "release": 0.73,
      "filterType": "lowpass",
      "cutoff": 1050,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.18,
      "reverbDecay": 2.0,
      "delayMix": 0.06,
      "delayTime": 0.48,
      "delayFeedback": 0.12,
      "masterVolume": 0.14,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Cracked_Looking_Glass",
    "name": "Cracked Looking Glass",
    "atlasRealm": "shadowEncounters",
    "collection": "Shadow Encounters",
    "category": "textures",
    "description": "Metallic grain, fractured highs and a shifting reflection.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 52,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": -13,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 82,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 20,
      "decoherence": 27,
      "fmAmount": 36,
      "fmRatio": 8.7,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.08,
      "decay": 0.9,
      "sustain": 0.41,
      "release": 2.3,
      "filterType": "highpass",
      "cutoff": 1800,
      "resonance": 6.7,
      "lfoRate": 4.6,
      "lfoAmount": 540,
      "lfoDestination": "filter",
      "reverbMix": 0.55,
      "reverbDecay": 5.8,
      "delayMix": 0.19,
      "delayTime": 0.48,
      "delayFeedback": 0.22,
      "masterVolume": 0.09,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_mirrorWalking_Double_Exposure",
    "name": "Double Exposure",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "arpeggiator",
    "description": "As-played sixteenths chase the reflected keyboard order.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 42,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": -13,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 20,
      "decoherence": 27,
      "fmAmount": 25,
      "fmRatio": 4.4,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.25,
      "sustain": 0.13,
      "release": 0.53,
      "filterType": "lowpass",
      "cutoff": 4300,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 5.8,
      "delayMix": 0.39,
      "delayTime": 0.24,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 3,
      "arpMode": "asPlayed",
      "arpGate": 0.51,
      "arpTempo": 103
    }
  },
  {
    "key": "atlas_mirrorWalking_Hall_of_Doubles",
    "name": "Hall of Doubles",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "pads",
    "description": "A hall where every surface repeats a different version.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "glass",
      "waveFusion": 72,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": -13,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 24,
      "drift": 24,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 12,
      "decoherence": 42,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.55,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 2200,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.75,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.48,
      "delayFeedback": 0.5,
      "masterVolume": 0.14,
      "presence": 44,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Blanket_Fort",
    "name": "Blanket Fort",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "pads",
    "description": "Soft sheltered warmth around a candlelit nook.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "vintage",
      "waveFusion": 24,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 2,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 7,
      "drift": 4,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 60,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.7,
      "filterType": "lowpass",
      "cutoff": 1900,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.51,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Window_Rain_at_Dawn",
    "name": "Window Rain at Dawn",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "pads",
    "description": "Slow raindrops against a warm morning window.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "vintage",
      "waveFusion": 28,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 3,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 23,
      "drift": 5,
      "stereoWidth": 73,
      "deepDreamOrbit": true,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.7,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 2550,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 55,
      "lfoDestination": "filter",
      "reverbMix": 0.57,
      "reverbDecay": 5.7,
      "delayMix": 0.17,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Sleepy_Lantern_Keys",
    "name": "Sleepy Lantern Keys",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "keys",
    "description": "Rounded soft struck keys with little upper attack.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 17,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 3,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 5,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 4,
      "fmRatio": 2,
      "fmAttack": 0.01,
      "fmDecay": 0.38,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.025,
      "decay": 0.98,
      "sustain": 0.16,
      "release": 2.4,
      "filterType": "lowpass",
      "cutoff": 2100,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.36,
      "reverbDecay": 4.2,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Humming_on_the_Sofa",
    "name": "Humming on the Sofa",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "leads",
    "description": "A tender sustained analog melody under a blanket.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "vintage",
      "waveFusion": 19,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 3,
      "voiceSpread": 14,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 7,
      "drift": 5,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 2,
      "fmRatio": 2.1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.31,
      "decay": 0.72,
      "sustain": 0.8,
      "release": 2.7,
      "filterType": "lowpass",
      "cutoff": 1650,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 35,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 4.2,
      "delayMix": 0.2,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 28,
      "glideEnabled": true,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Fireside_Low_Note",
    "name": "Fireside Low Note",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "bass",
    "description": "Gentle warm low register; no aggressive transients.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 11,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 51,
      "oscBLevel": 0.22,
      "oscBDetune": 3,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.055,
      "decay": 0.68,
      "sustain": 0.64,
      "release": 0.85,
      "filterType": "lowpass",
      "cutoff": 790,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.11,
      "reverbDecay": 2.0,
      "delayMix": 0,
      "delayTime": 0.4,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Soft_Quilt_Air",
    "name": "Soft Quilt Air",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "textures",
    "description": "A low filtered airy bed, more feeling than noise.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 24,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 3,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 71,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.55,
      "decay": 0.9,
      "sustain": 0.77,
      "release": 4.6,
      "filterType": "lowpass",
      "cutoff": 1350,
      "resonance": 3.5,
      "lfoRate": 0.2,
      "lfoAmount": 45,
      "lfoDestination": "filter",
      "reverbMix": 0.53,
      "reverbDecay": 4.2,
      "delayMix": 0.19,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.11,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_cozyDreams_Nightlight_Carousel",
    "name": "Nightlight Carousel",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "arpeggiator",
    "description": "Soft quarter notes circling peacefully without urgency.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "vintage",
      "waveFusion": 24,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 3,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 45,
      "decoherence": 0,
      "fmAmount": 5,
      "fmRatio": 3,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.024,
      "decay": 0.65,
      "sustain": 0.12,
      "release": 0.72,
      "filterType": "lowpass",
      "cutoff": 2400,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.38,
      "reverbDecay": 4.2,
      "delayMix": 0.14,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 1,
      "arpMode": "updown",
      "arpGate": 0.75,
      "arpTempo": 66
    }
  },
  {
    "key": "atlas_cozyDreams_Safe_Harbor",
    "name": "Safe Harbor",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "A smooth tranquil one-note sanctuary.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "sine",
      "origin": "vintage",
      "waveFusion": 13,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 26,
      "oscBLevel": 0.24,
      "oscBDetune": 3,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 1,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 68,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.95,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 990,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.6,
      "reverbDecay": 5.7,
      "delayMix": 0.05,
      "delayTime": 0.4,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 28,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Midnight_Motorway",
    "name": "Midnight Motorway",
    "atlasRealm": "infiniteCarRide",
    "collection": "Infinite Car Ride",
    "category": "pads",
    "description": "Hypnotic orange streetlights disappearing over wet road.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "cosmic",
      "waveFusion": 51,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 21,
      "oscBLevel": 0.35,
      "oscBDetune": 10,
      "voiceSpread": 54,
      "beatTrackingMode": "tempo",
      "beatRate": 0.5,
      "beatTempo": 96,
      "beatDivision": 0.5,
      "noiseType": "machine",
      "noiseAmount": 17,
      "drift": 15,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.24,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.5,
      "filterType": "lowpass",
      "cutoff": 1850,
      "resonance": 2.1,
      "lfoRate": 0.3,
      "lfoAmount": 150,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.35,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Rearview_Stars",
    "name": "Rearview Stars",
    "atlasRealm": "lucidDreaming",
    "collection": "Lucid Dreaming",
    "category": "pads",
    "description": "Distant stars appearing in an endlessly receding mirror.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "cosmic",
      "waveFusion": 34,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 10,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 28,
      "drift": 15,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 41,
      "decoherence": 0,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.78,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 2600,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.72,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.35,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Passing_Lamp_Keys",
    "name": "Passing Lamp Keys",
    "atlasRealm": "infiniteCarRide",
    "collection": "Infinite Car Ride",
    "category": "keys",
    "description": "Small bright piano-like sparks, each light a passing landmark.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "cosmic",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 10,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 17,
      "drift": 15,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 22,
      "fmRatio": 4.8,
      "fmAttack": 0.01,
      "fmDecay": 0.38,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.34,
      "sustain": 0.1,
      "release": 1.7,
      "filterType": "lowpass",
      "cutoff": 4500,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 5.0,
      "delayMix": 0.39,
      "delayTime": 0.26,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Radio_in_the_Distance",
    "name": "Radio in the Distance",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "leads",
    "description": "A narrow wistful analog melody heard through car speakers.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "sine",
      "origin": "cosmic",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 10,
      "voiceSpread": 17,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "white",
      "noiseAmount": 9,
      "drift": 15,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 7,
      "fmRatio": 2.1,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.11,
      "decay": 0.72,
      "sustain": 0.76,
      "release": 2.3,
      "filterType": "lowpass",
      "cutoff": 1600,
      "resonance": 3.6,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 5.0,
      "delayMix": 0.2,
      "delayTime": 0.35,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 39,
      "glideEnabled": true,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Engine_at_Idle",
    "name": "Engine at Idle",
    "atlasRealm": "infiniteCarRide",
    "collection": "Infinite Car Ride",
    "category": "bass",
    "description": "A warm persistent motor-like bass pulse.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "triangle",
      "origin": "cosmic",
      "waveFusion": 31,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 62,
      "oscBLevel": 0.22,
      "oscBDetune": 3,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.023,
      "decay": 0.5,
      "sustain": 0.73,
      "release": 0.54,
      "filterType": "lowpass",
      "cutoff": 900,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.13,
      "reverbDecay": 2.0,
      "delayMix": 0.04,
      "delayTime": 0.35,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Road_Noise",
    "name": "Road Noise",
    "atlasRealm": "infiniteCarRide",
    "collection": "Infinite Car Ride",
    "category": "textures",
    "description": "Airborne tire noise and distant synthetic roadway hiss.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "triangle",
      "origin": "cosmic",
      "waveFusion": 43,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 10,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "white",
      "noiseAmount": 86,
      "drift": 22,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.76,
      "decay": 0.9,
      "sustain": 0.82,
      "release": 3.4,
      "filterType": "highpass",
      "cutoff": 950,
      "resonance": 3.5,
      "lfoRate": 0.9,
      "lfoAmount": 230,
      "lfoDestination": "filter",
      "reverbMix": 0.38,
      "reverbDecay": 5.0,
      "delayMix": 0.19,
      "delayTime": 0.35,
      "delayFeedback": 0.22,
      "masterVolume": 0.09,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_infiniteCarRide_Lane_Markers_Forever",
    "name": "Lane Markers Forever",
    "atlasRealm": "infiniteCarRide",
    "collection": "Infinite Car Ride",
    "category": "arpeggiator",
    "description": "Regular eighth notes mimicking the flow of road markings.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "triangle",
      "origin": "cosmic",
      "waveFusion": 27,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 10,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 0,
      "fmAmount": 15,
      "fmRatio": 4.4,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.012,
      "decay": 0.24,
      "sustain": 0.19,
      "release": 0.38,
      "filterType": "lowpass",
      "cutoff": 2400,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 5.0,
      "delayMix": 0.24,
      "delayTime": 0.29,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.56,
      "arpTempo": 104
    }
  },
  {
    "key": "atlas_infiniteCarRide_No_Final_Exit",
    "name": "No Final Exit",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "A dark tranquil drone with distant rhythmic undercurrent.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "sawtooth",
      "origin": "cosmic",
      "waveFusion": 38,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 35,
      "oscBLevel": 0.35,
      "oscBDetune": 10,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.45,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 27,
      "drift": 15,
      "stereoWidth": 75,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 15,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.6,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 1100,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.64,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.35,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Gravity_Unlearned",
    "name": "Gravity Unlearned",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "A suspended low note, pressure without direction.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "hollow",
      "waveFusion": 34,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 30,
      "oscBLevel": 0.35,
      "oscBDetune": -16,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.14,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 22,
      "drift": 28,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 980,
      "resonance": 2.1,
      "lfoRate": 0.1,
      "lfoAmount": 175,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Ceiling_Beneath_You",
    "name": "Ceiling Beneath You",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "pads",
    "description": "An unstable layer turning spatial orientation inside out.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "trapezoid",
      "origin": "hollow",
      "waveFusion": 67,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": -16,
      "voiceSpread": 93,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 22,
      "drift": 28,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 6,
      "decoherence": 57,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.24,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.6,
      "filterType": "lowpass",
      "cutoff": 2300,
      "resonance": 2.1,
      "lfoRate": 0.3,
      "lfoAmount": 250,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Upside_Down_Piano",
    "name": "Upside-Down Piano",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "keys",
    "description": "Glassy struck notes that keep no stable center.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 58,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": -16,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 22,
      "drift": 34,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 42,
      "fmAmount": 29,
      "fmRatio": 5.9,
      "fmAttack": 0.01,
      "fmDecay": 0.38,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.012,
      "decay": 0.63,
      "sustain": 0.12,
      "release": 2.5,
      "filterType": "lowpass",
      "cutoff": 2900,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 6.2,
      "delayMix": 0.45,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Reverse_Lift",
    "name": "Reverse Lift",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "leads",
    "description": "A gliding melodic signal rising through an impossible void.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "triangle",
      "origin": "hollow",
      "waveFusion": 44,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": -16,
      "voiceSpread": 26,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 22,
      "drift": 28,
      "stereoWidth": 91,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 15,
      "fmRatio": 2.6,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.32,
      "decay": 0.72,
      "sustain": 0.77,
      "release": 3.6,
      "filterType": "lowpass",
      "cutoff": 2600,
      "resonance": 2.5,
      "lfoRate": 0.2,
      "lfoAmount": 14,
      "lfoDestination": "pitch",
      "reverbMix": 0.43,
      "reverbDecay": 6.2,
      "delayMix": 0.2,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 39,
      "glideEnabled": true,
      "glideTime": 0.44,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Negative_Mass",
    "name": "Negative Mass",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "bass",
    "description": "A dense hollow low-register foundation that seems to float.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "sine",
      "origin": "hollow",
      "waveFusion": 23,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 58,
      "oscBLevel": 0.22,
      "oscBDetune": -16,
      "voiceSpread": 8,
      "beatTrackingMode": "fixed",
      "beatRate": 0.18,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.11,
      "decay": 0.69,
      "sustain": 0.75,
      "release": 1.3,
      "filterType": "lowpass",
      "cutoff": 720,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.24,
      "reverbDecay": 2.0,
      "delayMix": 0.04,
      "delayTime": 0.56,
      "delayFeedback": 0.12,
      "masterVolume": 0.13,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Air_Without_Floor",
    "name": "Air Without Floor",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "textures",
    "description": "A drifting breath with no physical source.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "hollow",
      "waveFusion": 56,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": -16,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 92,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.48,
      "decay": 0.9,
      "sustain": 0.89,
      "release": 4.1,
      "filterType": "highpass",
      "cutoff": 850,
      "resonance": 3.5,
      "lfoRate": 0.6,
      "lfoAmount": 270,
      "lfoDestination": "filter",
      "reverbMix": 0.78,
      "reverbDecay": 6.2,
      "delayMix": 0.19,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.09,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_fallingInReverse_Inverse_Cascade",
    "name": "Inverse Cascade",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "arpeggiator",
    "description": "An inverted rapid sixteenth-note fall that keeps ascending.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "hollow",
      "waveFusion": 56,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": -16,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "cosmic",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 27,
      "fmRatio": 6.6,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.26,
      "sustain": 0.06,
      "release": 0.56,
      "filterType": "lowpass",
      "cutoff": 3100,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 6.2,
      "delayMix": 0.36,
      "delayTime": 0.21,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 3,
      "arpMode": "down",
      "arpGate": 0.41,
      "arpTempo": 112
    }
  },
  {
    "key": "atlas_fallingInReverse_Without_a_Ground",
    "name": "Without a Ground",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "A profound slow drift into featureless reverse space.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "hollow",
      "waveFusion": 19,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 21,
      "oscBLevel": 0.35,
      "oscBDetune": -16,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.11,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 42,
      "drift": 28,
      "stereoWidth": 94,
      "deepDreamOrbit": true,
      "coherence": 13,
      "decoherence": 38,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 2,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 680,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.8,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.56,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 39,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Displaced_Seconds",
    "name": "Displaced Seconds",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "pads",
    "description": "A dim temporal pulse inside a seemingly still atmosphere.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 54,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 11,
      "voiceSpread": 54,
      "beatTrackingMode": "tempo",
      "beatRate": 0.5,
      "beatTempo": 84,
      "beatDivision": 2,
      "noiseType": "dust",
      "noiseAmount": 16,
      "drift": 17,
      "stereoWidth": 79,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 34,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.4,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 1450,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 155,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.34,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Forgotten_Minute",
    "name": "Forgotten Minute",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "The gradual sensation of a lost interval of time.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sawtooth",
      "origin": "hollow",
      "waveFusion": 44,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 19,
      "oscBLevel": 0.35,
      "oscBDetune": 11,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dark",
      "noiseAmount": 25,
      "drift": 17,
      "stereoWidth": 79,
      "deepDreamOrbit": true,
      "coherence": 8,
      "decoherence": 48,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 940,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.34,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Clock_Without_Hands",
    "name": "Clock Without Hands",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "keys",
    "description": "Bright but irregular-seeming struck synthetic ticks.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 21,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 11,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 16,
      "drift": 17,
      "stereoWidth": 79,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 34,
      "fmAmount": 34,
      "fmRatio": 9.6,
      "fmAttack": 0.01,
      "fmDecay": 0.13,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.01,
      "decay": 0.16,
      "sustain": 0.04,
      "release": 0.48,
      "filterType": "lowpass",
      "cutoff": 5800,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 5.1,
      "delayMix": 0.24,
      "delayTime": 0.34,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Yesterday_Tomorrow",
    "name": "Yesterday Tomorrow",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "leads",
    "description": "An unstable digital melody that sounds a little out of phase.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 55,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": -21,
      "voiceSpread": 28,
      "beatTrackingMode": "fixed",
      "beatRate": 0.7,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 16,
      "drift": 17,
      "stereoWidth": 79,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 34,
      "fmAmount": 20,
      "fmRatio": 3.7,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.045,
      "decay": 0.72,
      "sustain": 0.73,
      "release": 2.8,
      "filterType": "lowpass",
      "cutoff": 2300,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 5.1,
      "delayMix": 0.2,
      "delayTime": 0.34,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 47,
      "glideEnabled": true,
      "glideTime": 0.28,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Temporal_Anchor",
    "name": "Temporal Anchor",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "bass",
    "description": "A forceful, steady low note against the drifting world.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sawtooth",
      "waveformB": "triangle",
      "origin": "glass",
      "waveFusion": 28,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 66,
      "oscBLevel": 0.22,
      "oscBDetune": 11,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 47,
      "decoherence": 6,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.27,
      "sustain": 0.59,
      "release": 0.47,
      "filterType": "lowpass",
      "cutoff": 1180,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.11,
      "reverbDecay": 2.0,
      "delayMix": 0.05,
      "delayTime": 0.34,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Tape_Jump",
    "name": "Tape Jump",
    "atlasRealm": "dreamDistortions",
    "collection": "Dream Distortions",
    "category": "textures",
    "description": "Stylized jump-cut noise and digital time fragments.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "square",
      "waveformB": "trapezoid",
      "origin": "glass",
      "waveFusion": 49,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 11,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "machine",
      "noiseAmount": 89,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 34,
      "fmAmount": 29,
      "fmRatio": 7.8,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.02,
      "decay": 0.39,
      "sustain": 0.38,
      "release": 0.52,
      "filterType": "highpass",
      "cutoff": 1850,
      "resonance": 3.5,
      "lfoRate": 6.8,
      "lfoAmount": 620,
      "lfoDestination": "filter",
      "reverbMix": 0.55,
      "reverbDecay": 5.1,
      "delayMix": 0.19,
      "delayTime": 0.34,
      "delayFeedback": 0.22,
      "masterVolume": 0.08,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_timeSkip_Lost_Frame_Loop",
    "name": "Lost Frame Loop",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "arpeggiator",
    "description": "Fast thirty-second-note fragments in a cycling order.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "square",
      "origin": "glass",
      "waveFusion": 49,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 11,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "dust",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 22,
      "decoherence": 34,
      "fmAmount": 22,
      "fmRatio": 7.1,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.01,
      "decay": 0.14,
      "sustain": 0.07,
      "release": 0.33,
      "filterType": "lowpass",
      "cutoff": 3900,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.41,
      "reverbDecay": 5.1,
      "delayMix": 0.4,
      "delayTime": 0.19,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 4,
      "arpMode": "random",
      "arpGate": 0.32,
      "arpTempo": 109
    }
  },
  {
    "key": "atlas_timeSkip_Unfinished_Hour",
    "name": "Unfinished Hour",
    "atlasRealm": "theVoid",
    "collection": "The Void",
    "category": "pads",
    "description": "A hovering clock-like resonance that never resolves.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "glass",
      "waveFusion": 63,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 11,
      "voiceSpread": 54,
      "beatTrackingMode": "tempo",
      "beatRate": 0.5,
      "beatTempo": 73,
      "beatDivision": 4,
      "noiseType": "dust",
      "noiseAmount": 16,
      "drift": 17,
      "stereoWidth": 79,
      "deepDreamOrbit": true,
      "coherence": 23,
      "decoherence": 24,
      "fmAmount": 14,
      "fmRatio": 1.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.22,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.5,
      "filterType": "lowpass",
      "cutoff": 1750,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.34,
      "delayFeedback": 0.46,
      "masterVolume": 0.14,
      "presence": 47,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Velvet_Gravity",
    "name": "Velvet Gravity",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "pads",
    "description": "Close, dark velvet warmth with slow inner movement.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 26,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 26,
      "oscBLevel": 0.35,
      "oscBDetune": 5,
      "voiceSpread": 54,
      "beatTrackingMode": "fixed",
      "beatRate": 0.24,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 11,
      "stereoWidth": 66,
      "deepDreamOrbit": true,
      "coherence": 54,
      "decoherence": 4,
      "fmAmount": 0,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.55,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.7,
      "filterType": "lowpass",
      "cutoff": 1130,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.59,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Soft_Skin_of_Light",
    "name": "Soft Skin of Light",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "pads",
    "description": "Luminous, gentle closeness with rich smooth harmonics.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "trapezoid",
      "origin": "dream",
      "waveFusion": 44,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": true,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 5,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 4,
      "drift": 11,
      "stereoWidth": 66,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 4,
      "fmAmount": 8,
      "fmRatio": 2.0,
      "fmAttack": 1.4,
      "fmDecay": 0.8,
      "fmSustain": 0.26,
      "fmRelease": 0.3,
      "attack": 1.8,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 4.9,
      "filterType": "lowpass",
      "cutoff": 2800,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Warmth_Remembered",
    "name": "Warmth Remembered",
    "atlasRealm": "houseOfMemories",
    "collection": "The House of Memories",
    "category": "keys",
    "description": "A tender resonant strike with a long soft afterglow.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "triangle",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 19,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.28,
      "oscBDetune": 5,
      "voiceSpread": 20,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 11,
      "stereoWidth": 66,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 4,
      "fmAmount": 9,
      "fmRatio": 3.1,
      "fmAttack": 0.01,
      "fmDecay": 0.67,
      "fmSustain": 0.04,
      "fmRelease": 0.75,
      "attack": 0.024,
      "decay": 1.2,
      "sustain": 0.18,
      "release": 3.2,
      "filterType": "lowpass",
      "cutoff": 2600,
      "resonance": 1.3,
      "lfoRate": 0.3,
      "lfoAmount": 15,
      "lfoDestination": "filter",
      "reverbMix": 0.46,
      "reverbDecay": 4.6,
      "delayMix": 0.2,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Close_Enough_to_Hear",
    "name": "Close Enough to Hear",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "leads",
    "description": "An expressive mellow melodic line with gentle pitch transitions.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "trapezoid",
      "waveformB": "sine",
      "origin": "dream",
      "waveFusion": 29,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 13,
      "oscBLevel": 0.32,
      "oscBDetune": 5,
      "voiceSpread": 19,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 11,
      "stereoWidth": 66,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 4,
      "fmAmount": 5,
      "fmRatio": 1.4,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.27,
      "decay": 0.72,
      "sustain": 0.84,
      "release": 3.0,
      "filterType": "lowpass",
      "cutoff": 1900,
      "resonance": 2.5,
      "lfoRate": 0.3,
      "lfoAmount": 65,
      "lfoDestination": "filter",
      "reverbMix": 0.43,
      "reverbDecay": 4.6,
      "delayMix": 0.2,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.15,
      "presence": 41,
      "glideEnabled": true,
      "glideTime": 0.2,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Gentle_Pulse",
    "name": "Gentle Pulse",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "bass",
    "description": "A low, rounded heartbeat-like electronic foundation.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 35,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 58,
      "oscBLevel": 0.22,
      "oscBDetune": 5,
      "voiceSpread": 8,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 0,
      "drift": 3,
      "stereoWidth": 25,
      "deepDreamOrbit": false,
      "coherence": 53,
      "decoherence": 4,
      "fmAmount": 3,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 0.07,
      "decay": 0.64,
      "sustain": 0.56,
      "release": 0.7,
      "filterType": "lowpass",
      "cutoff": 790,
      "resonance": 2.2,
      "lfoRate": 0.5,
      "lfoAmount": 0,
      "lfoDestination": "filter",
      "reverbMix": 0.12,
      "reverbDecay": 2.0,
      "delayMix": 0.02,
      "delayTime": 0.43,
      "delayFeedback": 0.12,
      "masterVolume": 0.15,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Quiet_Breathing",
    "name": "Quiet Breathing",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "textures",
    "description": "Soft filtered breath and warmth in a gentle room.",
    "recommendedOctave": "-1 / 0",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 35,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.16,
      "oscBDetune": 5,
      "voiceSpread": 22,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 74,
      "drift": 20,
      "stereoWidth": 74,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 4,
      "fmAmount": 13,
      "fmRatio": 3.5,
      "fmAttack": 0.01,
      "fmDecay": 0.8,
      "fmSustain": 0,
      "fmRelease": 0.3,
      "attack": 1.1,
      "decay": 0.9,
      "sustain": 0.81,
      "release": 3.9,
      "filterType": "highpass",
      "cutoff": 620,
      "resonance": 3.5,
      "lfoRate": 0.4,
      "lfoAmount": 83,
      "lfoDestination": "filter",
      "reverbMix": 0.44,
      "reverbDecay": 4.6,
      "delayMix": 0.19,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.11,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  },
  {
    "key": "atlas_sensualExperience_Slow_Circles",
    "name": "Slow Circles",
    "atlasRealm": "sensualExperience",
    "collection": "Sensual Experience",
    "category": "arpeggiator",
    "description": "Relaxed eighth notes tracing a gentle repeating contour.",
    "recommendedOctave": "0 / +1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "triangle",
      "origin": "dream",
      "waveFusion": 35,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 0,
      "oscBLevel": 0.24,
      "oscBDetune": 5,
      "voiceSpread": 15,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 2,
      "drift": 3,
      "stereoWidth": 54,
      "deepDreamOrbit": true,
      "coherence": 36,
      "decoherence": 4,
      "fmAmount": 7,
      "fmRatio": 3.2,
      "fmAttack": 0.01,
      "fmDecay": 0.25,
      "fmSustain": 0.04,
      "fmRelease": 0.3,
      "attack": 0.023,
      "decay": 0.42,
      "sustain": 0.22,
      "release": 0.63,
      "filterType": "lowpass",
      "cutoff": 1900,
      "resonance": 1.7,
      "lfoRate": 0.3,
      "lfoAmount": 30,
      "lfoDestination": "filter",
      "reverbMix": 0.38,
      "reverbDecay": 4.6,
      "delayMix": 0.16,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.12,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": true,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "updown",
      "arpGate": 0.8,
      "arpTempo": 70
    }
  },
  {
    "key": "atlas_sensualExperience_Afterglow",
    "name": "Afterglow",
    "atlasRealm": "celestialDreams",
    "collection": "Celestial Dreams",
    "category": "pads",
    "description": "A glowing sustained single note whose edges softly disappear.",
    "recommendedOctave": "-2 / -1",
    "engine": "synth",
    "settings": {
      "waveform": "sine",
      "waveformB": "sawtooth",
      "origin": "dream",
      "waveFusion": 21,
      "waveFusionCurve": "smooth",
      "dreamMorphMotion": false,
      "subWaveform": "sine",
      "subLevel": 14,
      "oscBLevel": 0.35,
      "oscBDetune": 5,
      "voiceSpread": 54,
      "beatTrackingMode": "natural",
      "beatRate": 0.5,
      "beatTempo": 120,
      "beatDivision": 1,
      "noiseType": "air",
      "noiseAmount": 9,
      "drift": 6,
      "stereoWidth": 76,
      "deepDreamOrbit": true,
      "coherence": 63,
      "decoherence": 4,
      "fmAmount": 6,
      "fmRatio": 2.6,
      "fmAttack": 1.1,
      "fmDecay": 0.8,
      "fmSustain": 0.17,
      "fmRelease": 0.3,
      "attack": 1.7,
      "decay": 1.45,
      "sustain": 0.85,
      "release": 5,
      "filterType": "lowpass",
      "cutoff": 2350,
      "resonance": 2.1,
      "lfoRate": 0.2,
      "lfoAmount": 118,
      "lfoDestination": "filter",
      "reverbMix": 0.61,
      "reverbDecay": 5.7,
      "delayMix": 0.19,
      "delayTime": 0.43,
      "delayFeedback": 0.22,
      "masterVolume": 0.14,
      "presence": 41,
      "glideEnabled": false,
      "glideTime": 0.12,
      "arpEnabled": false,
      "arpLatch": false,
      "arpRate": 2,
      "arpMode": "up",
      "arpGate": 0.7,
      "arpTempo": 100
    }
  }
];
presetBanks.arpeggiator ||= {};
for (const patch of dreamAtlasPatches) {
  if (!presetBanks[patch.category]) presetBanks[patch.category] = {};
  if (Object.hasOwn(presetBanks[patch.category], patch.key)) throw Error(`Dream Atlas factory preset collision: ${patch.key}`);
  presetBanks[patch.category][patch.key] = patch;
}

// Industrial Electronic — Stage 6: 41 original factory sounds.
// Separate from the 104 Dream Atlas sounds; no user presets are overwritten.
presetBanks.industrial ||= {};
const dbIndustrialFactoryPatches = [{"key":"industrialIronPulse","name":"Iron Pulse","description":"Driving saturated pulse bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.2,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.2,"filterType":"lowpass","cutoff":480,"resonance":2,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":60,"dbRingDepth":35,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":48,"dbDriveMix":48,"dbDriveTone":2300,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":75,"dbGateDuty":30}},{"key":"industrialConcreteHeartbeat","name":"Concrete Heartbeat","description":"Low rhythmic machine throb","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.24,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.23500000000000001,"filterType":"lowpass","cutoff":680,"resonance":3,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":76,"dbRingDepth":38,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":58,"dbDriveMix":55,"dbDriveTone":2800,"dbDriveCharacter":"hard","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":118,"dbGateDivision":"1/4","dbGateDepth":85,"dbGateDuty":40}},{"key":"industrialBlackCircuit","name":"Black Circuit","description":"Gritty electronic bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.28,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.27,"filterType":"lowpass","cutoff":980,"resonance":4,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":92,"dbRingDepth":41,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":68,"dbDriveMix":60,"dbDriveTone":3900,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":132,"dbGateDivision":"1/16","dbGateDepth":95,"dbGateDuty":50}},{"key":"industrialFactorySub","name":"Factory Sub","description":"Deep distorted foundation","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.32,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.30500000000000005,"filterType":"lowpass","cutoff":420,"resonance":2,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":108,"dbRingDepth":44,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":42,"dbDriveMix":38,"dbDriveTone":1600,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":110,"dbGateDivision":"1/8","dbGateDepth":75,"dbGateDuty":60}},{"key":"industrialVoltageStomp","name":"Voltage Stomp","description":"Aggressive clipped bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.2,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.34,"filterType":"lowpass","cutoff":1350,"resonance":2.6,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":124,"dbRingDepth":47,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":78,"dbDriveMix":65,"dbDriveTone":4800,"dbDriveCharacter":"hard","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":138,"dbGateDivision":"1/16","dbGateDepth":85,"dbGateDuty":30}},{"key":"industrialRustline","name":"Rustline","description":"Metallic resonant bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.24,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.375,"filterType":"lowpass","cutoff":850,"resonance":5,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":140,"dbRingDepth":50,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":65,"dbDriveMix":58,"dbDriveTone":3100,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":126,"dbGateDivision":"1/8","dbGateDepth":95,"dbGateDuty":40}},{"key":"industrialPressureValve","name":"Pressure Valve","description":"Pumping gated bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.28,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.41000000000000003,"filterType":"lowpass","cutoff":1100,"resonance":3,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":156,"dbRingDepth":53,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":56,"dbDriveMix":50,"dbDriveTone":3600,"dbDriveCharacter":"hard","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":124,"dbGateDivision":"1/8","dbGateDepth":75,"dbGateDuty":50}},{"key":"industrialMidnightAssembly","name":"Midnight Assembly","description":"Dark detuned EBM bass","collection":"Industrial & EBM Bass","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.32,"attack":0.025,"decay":0.3,"sustain":0.6,"release":0.44500000000000006,"filterType":"lowpass","cutoff":620,"resonance":3.8,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.13,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":172,"dbRingDepth":56,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":60,"dbDriveMix":55,"dbDriveTone":2500,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":130,"dbGateDivision":"1/16","dbGateDepth":85,"dbGateDuty":60}},{"key":"industrialIonDischarge","name":"Ion Discharge","description":"Sharp descending energy blast","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"sine","oscBLevel":0.12,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.12,"sustain":0,"release":0.08,"filterType":"lowpass","cutoff":6200,"resonance":2.0,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.12,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-36,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.13,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":85,"dbRingDepth":0,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":35,"dbDriveMix":28,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialPhotonRicochet","name":"Photon Ricochet","description":"Bouncing laser sequence","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.16499999999999998,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.19,"sustain":0.08,"release":0.16,"filterType":"lowpass","cutoff":4700,"resonance":2.7,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.115,"delayTime":0.16,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":24,"dbPitchEnvAttack":0.015,"dbPitchEnvDecay":0.22,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":240,"dbRingDepth":32,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":41,"dbDriveMix":32,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialArcFlash","name":"Arc Flash","description":"Snapping high-voltage zap","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"sawtooth","oscBLevel":0.21,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.08,"sustain":0,"release":0.12,"filterType":"lowpass","cutoff":8500,"resonance":3.4,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.15000000000000002,"delayTime":0.2,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-48,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.09,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":500,"dbRingDepth":0,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":47,"dbDriveMix":36,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialSatellitePing","name":"Satellite Ping","description":"Bright electronic telemetry","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sine","waveformB":"sine","oscBLevel":0.255,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.27,"sustain":0.14,"release":0.28,"filterType":"lowpass","cutoff":3900,"resonance":4.1,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.185,"delayTime":0.24,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12,"dbPitchEnvAttack":0.04,"dbPitchEnvDecay":0.35,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":1250,"dbRingDepth":45,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":53,"dbDriveMix":40,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialPlasmaNeedle","name":"Plasma Needle","description":"Thin piercing electronic beam","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.34,"sustain":0.15,"release":0.32,"filterType":"lowpass","cutoff":7000,"resonance":4.8,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.22000000000000003,"delayTime":0.28,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-24,"dbPitchEnvAttack":0.02,"dbPitchEnvDecay":0.26,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":680,"dbRingDepth":55,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":59,"dbDriveMix":44,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialRetroTerminal","name":"Retro Terminal","description":"Vintage computer blips","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sawtooth","oscBLevel":0.345,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.09,"sustain":0,"release":0.11,"filterType":"lowpass","cutoff":5200,"resonance":5.5,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.255,"delayTime":0.32,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":18,"dbPitchEnvAttack":0.01,"dbPitchEnvDecay":0.12,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":310,"dbRingDepth":0,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":65,"dbDriveMix":48,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialQuantumBurst","name":"Quantum Burst","description":"Chaotic short laser pulse","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"sine","oscBLevel":0.39,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.15,"sustain":0.06,"release":0.14,"filterType":"lowpass","cutoff":9800,"resonance":6.199999999999999,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.29000000000000004,"delayTime":0.36,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-42,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.15,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":1900,"dbRingDepth":75,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":71,"dbDriveMix":52,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialAlienTransponder","name":"Alien Transponder","description":"Unstable coded transmission","collection":"Lasers & Electronics","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sine","waveformB":"square","oscBLevel":0.435,"oscBDetune":3,"subWaveform":"sine","subLevel":0,"attack":0.002,"decay":0.45,"sustain":0.2,"release":0.5,"filterType":"lowpass","cutoff":3200,"resonance":6.8999999999999995,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.325,"delayTime":0.4,"delayFeedback":0.2,"masterVolume":0.105,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":30,"dbPitchEnvAttack":0.08,"dbPitchEnvDecay":0.45,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":420,"dbRingDepth":50,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":77,"dbDriveMix":56,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8,"dbSHDepth":0,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialHydraulicBeast","name":"Hydraulic Beast","description":"Low resonant hydraulic roar","collection":"Mechanical Growls","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":9,"subWaveform":"sine","subLevel":0.2,"attack":0.08,"decay":0.7,"sustain":0.65,"release":1.2,"filterType":"lowpass","cutoff":600,"resonance":5.0,"lfoRate":0.25,"lfoAmount":180,"lfoDestination":"filter","noiseAmount":3,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.1,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":45,"dbRingDepth":30,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":58,"dbDriveMix":48,"dbDriveTone":1800,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":2,"dbSHDepth":12,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialServoPredator","name":"Servo Predator","description":"Moving robotic formants","collection":"Mechanical Growls","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sawtooth","oscBLevel":0.3,"oscBDetune":13,"subWaveform":"sine","subLevel":0.2,"attack":0.14,"decay":0.8799999999999999,"sustain":0.65,"release":1.52,"filterType":"lowpass","cutoff":880,"resonance":5.7,"lfoRate":0.47,"lfoAmount":265,"lfoDestination":"filter","noiseAmount":5,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.1,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":85,"dbRingDepth":40,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":65,"dbDriveMix":53,"dbDriveTone":2450,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":4,"dbSHDepth":17,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialGrindingTitan","name":"Grinding Titan","description":"Heavy metallic friction","collection":"Mechanical Growls","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"triangle","oscBLevel":0.3,"oscBDetune":17,"subWaveform":"sine","subLevel":0.2,"attack":0.2,"decay":1.06,"sustain":0.65,"release":1.8399999999999999,"filterType":"lowpass","cutoff":1160,"resonance":6.4,"lfoRate":0.69,"lfoAmount":350,"lfoDestination":"filter","noiseAmount":7,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.1,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":125,"dbRingDepth":50,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":72,"dbDriveMix":58,"dbDriveTone":3100,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":6,"dbSHDepth":22,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialPistonWraith","name":"Piston Wraith","description":"Rhythmic industrial growl","collection":"Mechanical Growls","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":21,"subWaveform":"sine","subLevel":0.2,"attack":0.26,"decay":1.24,"sustain":0.65,"release":2.16,"filterType":"lowpass","cutoff":1440,"resonance":7.1,"lfoRate":0.91,"lfoAmount":435,"lfoDestination":"filter","noiseAmount":9,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.1,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":165,"dbRingDepth":60,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":79,"dbDriveMix":63,"dbDriveTone":3750,"dbDriveCharacter":"soft","dbSHEnabled":true,"dbSHRate":8,"dbSHDepth":27,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialSteelLeviathan","name":"Steel Leviathan","description":"Massive evolving machine drone","collection":"Mechanical Growls","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sawtooth","oscBLevel":0.3,"oscBDetune":25,"subWaveform":"sine","subLevel":0.2,"attack":0.32,"decay":1.42,"sustain":0.65,"release":2.48,"filterType":"lowpass","cutoff":1720,"resonance":7.8,"lfoRate":1.13,"lfoAmount":520,"lfoDestination":"filter","noiseAmount":11,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.1,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":205,"dbRingDepth":70,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":86,"dbDriveMix":68,"dbDriveTone":4400,"dbDriveCharacter":"fold","dbSHEnabled":true,"dbSHRate":10,"dbSHDepth":32,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialCorruptMemory","name":"Corrupt Memory","description":"Erratic digital artifacts","collection":"Glitch & Experimental","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.12,"attack":0.004,"decay":0.15,"sustain":0.22,"release":0.17,"filterType":"lowpass","cutoff":2700,"resonance":4,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.09,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":320,"dbRingDepth":35,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":35,"dbDriveMix":35,"dbDriveTone":4500,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":19,"dbSHDepth":65,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":125,"dbGateDivision":"1/16","dbGateDepth":75,"dbGateDuty":22}},{"key":"industrialBrokenProtocol","name":"Broken Protocol","description":"Random pitch circuitry","collection":"Glitch & Experimental","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.12,"attack":0.004,"decay":0.22999999999999998,"sustain":0.22,"release":0.26,"filterType":"lowpass","cutoff":3700,"resonance":5,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.09,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":90,"dbRingDepth":48,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":47,"dbDriveMix":43,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":true,"dbSHRate":9,"dbSHDepth":80,"dbSHDestination":"pitch","dbGateEnabled":false,"dbGateBpm":134,"dbGateDivision":"1/16","dbGateDepth":75,"dbGateDuty":30}},{"key":"industrialBitstorm","name":"Bitstorm","description":"Rapid clipped electronic fluctuations","collection":"Glitch & Experimental","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.12,"attack":0.004,"decay":0.31,"sustain":0.22,"release":0.35,"filterType":"lowpass","cutoff":4700,"resonance":6,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.09,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":1300,"dbRingDepth":61,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":59,"dbDriveMix":51,"dbDriveTone":4500,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":38,"dbSHDepth":48,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":143,"dbGateDivision":"1/16","dbGateDepth":75,"dbGateDuty":38}},{"key":"industrialGhostInTheRelay","name":"Ghost in the Relay","description":"Sparse malfunctioning pulses","collection":"Glitch & Experimental","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.3,"oscBDetune":3,"subWaveform":"sine","subLevel":0.12,"attack":0.004,"decay":0.39,"sustain":0.22,"release":0.44000000000000006,"filterType":"lowpass","cutoff":5700,"resonance":7,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.1,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.09,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":170,"dbRingDepth":74,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":71,"dbDriveMix":59,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":true,"dbSHRate":4.5,"dbSHDepth":72,"dbSHDestination":"pitch","dbGateEnabled":true,"dbGateBpm":152,"dbGateDivision":"1/16","dbGateDepth":75,"dbGateDuty":46}},{"key":"industrialNocturnalSignal","name":"Nocturnal Signal","description":"Haunting detuned dark lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sawtooth","oscBLevel":0.34,"oscBDetune":7,"subWaveform":"sine","subLevel":0.08,"attack":0.045,"decay":0.35,"sustain":0.65,"release":0.5,"filterType":"lowpass","cutoff":2100,"resonance":3.0,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.2,"reverbDecay":2.2,"delayMix":0.16,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":170,"dbRingDepth":20,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":35,"dbDriveMix":35,"dbDriveTone":3400,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialObsidianSiren","name":"Obsidian Siren","description":"Screaming industrial lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"square","oscBLevel":0.39,"oscBDetune":14,"subWaveform":"sine","subLevel":0.08,"attack":0.012,"decay":0.47,"sustain":0.65,"release":0.7,"filterType":"lowpass","cutoff":4400,"resonance":3.7,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.23500000000000001,"reverbDecay":2.2,"delayMix":0.185,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":230,"dbRingDepth":27,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":42,"dbDriveMix":41,"dbDriveTone":3950,"dbDriveCharacter":"hard","dbSHEnabled":false,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialNeonFuneral","name":"Neon Funeral","description":"Melancholic saturated lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"sawtooth","oscBLevel":0.44000000000000006,"oscBDetune":-5,"subWaveform":"sine","subLevel":0.08,"attack":0.12,"decay":0.59,"sustain":0.65,"release":0.9,"filterType":"lowpass","cutoff":1600,"resonance":4.4,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.27,"reverbDecay":2.2,"delayMix":0.21000000000000002,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":290,"dbRingDepth":34,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":49,"dbDriveMix":47,"dbDriveTone":4500,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialViralTransmission","name":"Viral Transmission","description":"Aggressive modulated lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"square","oscBLevel":0.49000000000000005,"oscBDetune":10,"subWaveform":"sine","subLevel":0.08,"attack":0.01,"decay":0.71,"sustain":0.65,"release":1.1,"filterType":"lowpass","cutoff":5300,"resonance":5.1,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.30500000000000005,"reverbDecay":2.2,"delayMix":0.23500000000000001,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":350,"dbRingDepth":41,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":56,"dbDriveMix":53,"dbDriveTone":5050,"dbDriveCharacter":"fold","dbSHEnabled":true,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialCathedralCircuit","name":"Cathedral Circuit","description":"Eerie echoing lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"sawtooth","oscBLevel":0.54,"oscBDetune":3,"subWaveform":"sine","subLevel":0.08,"attack":0.22,"decay":0.83,"sustain":0.65,"release":1.3,"filterType":"lowpass","cutoff":2400,"resonance":5.8,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.34,"reverbDecay":2.2,"delayMix":0.26,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":410,"dbRingDepth":48,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":63,"dbDriveMix":59,"dbDriveTone":5600,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialShadowVoltage","name":"Shadow Voltage","description":"Cutting syncopated electro lead","collection":"Dark Electro Leads","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"square","oscBLevel":0.5900000000000001,"oscBDetune":-11,"subWaveform":"sine","subLevel":0.08,"attack":0.025,"decay":0.95,"sustain":0.65,"release":1.5,"filterType":"lowpass","cutoff":3800,"resonance":6.5,"lfoRate":1.4,"lfoAmount":0,"lfoDestination":"filter","noiseAmount":0,"drift":0,"stereoWidth":35,"deepDreamOrbit":false,"reverbMix":0.375,"reverbDecay":2.2,"delayMix":0.28500000000000003,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.115,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":470,"dbRingDepth":55,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":70,"dbDriveMix":65,"dbDriveTone":6150,"dbDriveCharacter":"hard","dbSHEnabled":false,"dbSHRate":7,"dbSHDepth":15,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45}},{"key":"industrialAbandonedFoundry","name":"Abandoned Foundry","description":"Long hollow factory ambience","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"triangle","oscBLevel":0.15,"oscBDetune":-12,"subWaveform":"sine","subLevel":0.06,"attack":0.8,"decay":1.1,"sustain":0.65,"release":2.2,"filterType":"lowpass","cutoff":900,"resonance":2.5,"lfoRate":0.13,"lfoAmount":60,"lfoDestination":"filter","noiseAmount":7,"drift":4,"stereoWidth":50,"deepDreamOrbit":true,"reverbMix":0.35,"reverbDecay":4.0,"delayMix":0.14,"delayTime":0.3,"delayFeedback":0.2,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":35,"dbRingDepth":12,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":22,"dbDriveMix":20,"dbDriveTone":4500,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":0.7,"dbSHDepth":8,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"dark"}},{"key":"industrialTransformerHum","name":"Transformer Hum","description":"Electrical substation drone","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"sine","oscBLevel":0.19,"oscBDetune":-9,"subWaveform":"sine","subLevel":0.072,"attack":1.02,"decay":1.25,"sustain":0.65,"release":2.5500000000000003,"filterType":"lowpass","cutoff":480,"resonance":2.98,"lfoRate":0.2,"lfoAmount":95,"lfoDestination":"filter","noiseAmount":3,"drift":6,"stereoWidth":53,"deepDreamOrbit":false,"reverbMix":0.375,"reverbDecay":4.32,"delayMix":0.165,"delayTime":0.3,"delayFeedback":0.21500000000000002,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":78,"dbRingDepth":16,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":26,"dbDriveMix":23,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":1.25,"dbSHDepth":11,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"machine"}},{"key":"industrialMetalRain","name":"Metal Rain","description":"Clattering metallic atmosphere","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sine","waveformB":"sawtooth","oscBLevel":0.22999999999999998,"oscBDetune":-6,"subWaveform":"sine","subLevel":0.08399999999999999,"attack":1.24,"decay":1.4000000000000001,"sustain":0.65,"release":2.9000000000000004,"filterType":"lowpass","cutoff":2200,"resonance":3.46,"lfoRate":0.27,"lfoAmount":130,"lfoDestination":"filter","noiseAmount":14,"drift":8,"stereoWidth":56,"deepDreamOrbit":true,"reverbMix":0.39999999999999997,"reverbDecay":4.64,"delayMix":0.19,"delayTime":0.3,"delayFeedback":0.23,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":121,"dbRingDepth":20,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":30,"dbDriveMix":26,"dbDriveTone":4500,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":1.8,"dbSHDepth":14,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"dust"}},{"key":"industrialStaticCorridor","name":"Static Corridor","description":"Noisy dystopian passage","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"triangle","oscBLevel":0.27,"oscBDetune":-3,"subWaveform":"sine","subLevel":0.096,"attack":1.46,"decay":1.55,"sustain":0.65,"release":3.25,"filterType":"lowpass","cutoff":3600,"resonance":3.94,"lfoRate":0.34,"lfoAmount":165,"lfoDestination":"filter","noiseAmount":18,"drift":10,"stereoWidth":59,"deepDreamOrbit":false,"reverbMix":0.425,"reverbDecay":4.96,"delayMix":0.21500000000000002,"delayTime":0.3,"delayFeedback":0.245,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":164,"dbRingDepth":24,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":34,"dbDriveMix":29,"dbDriveTone":4500,"dbDriveCharacter":"soft","dbSHEnabled":true,"dbSHRate":2.35,"dbSHDepth":17,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"white"}},{"key":"industrialCoolingReactor","name":"Cooling Reactor","description":"Descending reactor resonance","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sine","oscBLevel":0.31,"oscBDetune":0,"subWaveform":"sine","subLevel":0.108,"attack":1.6800000000000002,"decay":1.7000000000000002,"sustain":0.65,"release":3.6,"filterType":"lowpass","cutoff":1300,"resonance":4.42,"lfoRate":0.41000000000000003,"lfoAmount":200,"lfoDestination":"filter","noiseAmount":5,"drift":12,"stereoWidth":62,"deepDreamOrbit":true,"reverbMix":0.44999999999999996,"reverbDecay":5.28,"delayMix":0.24000000000000002,"delayTime":0.3,"delayFeedback":0.26,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":207,"dbRingDepth":28,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":38,"dbDriveMix":32,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":2.9000000000000004,"dbSHDepth":20,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"cosmic"}},{"key":"industrialConveyorGhost","name":"Conveyor Ghost","description":"Cycling mechanical movement","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"sawtooth","oscBLevel":0.35,"oscBDetune":3,"subWaveform":"sine","subLevel":0.12,"attack":1.9000000000000001,"decay":1.85,"sustain":0.65,"release":3.95,"filterType":"lowpass","cutoff":1600,"resonance":4.9,"lfoRate":0.48000000000000004,"lfoAmount":235,"lfoDestination":"filter","noiseAmount":10,"drift":14,"stereoWidth":65,"deepDreamOrbit":false,"reverbMix":0.475,"reverbDecay":5.6,"delayMix":0.265,"delayTime":0.3,"delayFeedback":0.275,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":250,"dbRingDepth":32,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":42,"dbDriveMix":35,"dbDriveTone":4500,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":3.45,"dbSHDepth":23,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"machine"}},{"key":"industrialMagneticStorm","name":"Magnetic Storm","description":"Unstable electromagnetic field","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sine","waveformB":"triangle","oscBLevel":0.39,"oscBDetune":6,"subWaveform":"sine","subLevel":0.132,"attack":2.12,"decay":2.0,"sustain":0.65,"release":4.3,"filterType":"lowpass","cutoff":2600,"resonance":5.38,"lfoRate":0.55,"lfoAmount":270,"lfoDestination":"filter","noiseAmount":12,"drift":16,"stereoWidth":68,"deepDreamOrbit":true,"reverbMix":0.5,"reverbDecay":5.92,"delayMix":0.29000000000000004,"delayTime":0.3,"delayFeedback":0.29000000000000004,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":293,"dbRingDepth":36,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":46,"dbDriveMix":38,"dbDriveTone":4500,"dbDriveCharacter":"soft","dbSHEnabled":true,"dbSHRate":4.0,"dbSHDepth":26,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"air"}},{"key":"industrialVacuumChamber","name":"Vacuum Chamber","description":"Deep sterile mechanical space","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"square","waveformB":"sine","oscBLevel":0.43000000000000005,"oscBDetune":9,"subWaveform":"sine","subLevel":0.14400000000000002,"attack":2.34,"decay":2.1500000000000004,"sustain":0.65,"release":4.65,"filterType":"lowpass","cutoff":580,"resonance":5.859999999999999,"lfoRate":0.6200000000000001,"lfoAmount":305,"lfoDestination":"filter","noiseAmount":4,"drift":18,"stereoWidth":71,"deepDreamOrbit":false,"reverbMix":0.525,"reverbDecay":6.24,"delayMix":0.31500000000000006,"delayTime":0.3,"delayFeedback":0.305,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":336,"dbRingDepth":40,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":50,"dbDriveMix":41,"dbDriveTone":4500,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":4.550000000000001,"dbSHDepth":29,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"dark"}},{"key":"industrialFracturedAntenna","name":"Fractured Antenna","description":"Crackling radio interference","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"sawtooth","waveformB":"sawtooth","oscBLevel":0.47,"oscBDetune":12,"subWaveform":"sine","subLevel":0.156,"attack":2.56,"decay":2.3,"sustain":0.65,"release":5.0,"filterType":"lowpass","cutoff":4200,"resonance":6.34,"lfoRate":0.6900000000000001,"lfoAmount":340,"lfoDestination":"filter","noiseAmount":20,"drift":20,"stereoWidth":74,"deepDreamOrbit":true,"reverbMix":0.55,"reverbDecay":6.5600000000000005,"delayMix":0.34,"delayTime":0.3,"delayFeedback":0.32,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":true,"dbRingFrequency":379,"dbRingDepth":44,"dbRingMode":"fixed","dbDriveEnabled":false,"dbDriveAmount":54,"dbDriveMix":44,"dbDriveTone":4500,"dbDriveCharacter":"hard","dbSHEnabled":true,"dbSHRate":5.1000000000000005,"dbSHDepth":32,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"white"}},{"key":"industrialLastMachineAwake","name":"Last Machine Awake","description":"Slowly breathing industrial landscape","collection":"Industrial Textures","category":"industrial","engine":"synth","settings":{"engine":"synth","waveform":"triangle","waveformB":"triangle","oscBLevel":0.51,"oscBDetune":15,"subWaveform":"sine","subLevel":0.16799999999999998,"attack":2.7800000000000002,"decay":2.45,"sustain":0.65,"release":5.35,"filterType":"lowpass","cutoff":1100,"resonance":6.82,"lfoRate":0.7600000000000001,"lfoAmount":375,"lfoDestination":"filter","noiseAmount":8,"drift":22,"stereoWidth":77,"deepDreamOrbit":false,"reverbMix":0.575,"reverbDecay":6.88,"delayMix":0.365,"delayTime":0.3,"delayFeedback":0.335,"masterVolume":0.095,"presence":25,"arpEnabled":false,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-18,"dbPitchEnvAttack":0,"dbPitchEnvDecay":0.2,"dbPitchEnvCurve":"exponential","dbRingEnabled":false,"dbRingFrequency":422,"dbRingDepth":48,"dbRingMode":"fixed","dbDriveEnabled":true,"dbDriveAmount":58,"dbDriveMix":47,"dbDriveTone":4500,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":5.65,"dbSHDepth":35,"dbSHDestination":"filter","dbGateEnabled":false,"dbGateBpm":128,"dbGateDivision":"1/8","dbGateDepth":0,"dbGateDuty":45,"noiseType":"dust"}}];
for (const patch of dbIndustrialFactoryPatches) {
  if (Object.hasOwn(presetBanks.industrial, patch.key)) throw Error(`Industrial factory preset collision: ${patch.key}`);
  presetBanks.industrial[patch.key] = patch;
}

// Genesis Stage X: additive factory showcase.
const dbGenesisShowcase = [["Abyssal Cinema", "industrialFactorySub", {"attack": 1.4, "release": 4, "cutoff": 650, "subLevel": 0.3, "dbDriveEnabled": false, "reverbMix": 0.3, "filterEnvAmount": 18, "filterEnvAttack": 2, "filterEnvSustain": 0.6}], ["Velvet Voltage", "industrialIronPulse", {"cutoff": 350, "filterEnvAmount": 32, "filterEnvDecay": 0.24, "filterEnvSustain": 0.12, "filterKeyTrack": 65, "dbGateEnabled": false}], ["Neon Pursuit", "industrialBlackCircuit", {"cutoff": 1800, "oscBSemitone": 7, "filterEnvAmount": 20, "filterEnvDecay": 0.35, "dbRingEnabled": false, "dbDriveCharacter": "soft", "dbDriveAmount": 30}], ["Glass Horizon", "industrialStaticCorridor", {"waveform": "triangle", "waveformB": "sine", "noiseAmount": 0, "dbSHEnabled": false, "cutoff": 3200, "filterEnvAmount": -12, "filterEnvAttack": 2, "reverbMix": 0.35}], ["Machine Cathedral", "industrialCoolingReactor", {"oscBOctave": 1, "filterType": "bandpass", "cutoff": 900, "filterKeyTrack": 45, "filterEnvAmount": 16, "dbDriveEnabled": false, "reverbMix": 0.32}], ["Pulse Engine", "industrialPressureValve", {"filterEnvAmount": 24, "filterEnvDecay": 0.18, "filterEnvSustain": 0.2, "filterKeyTrack": 75, "dbDriveAmount": 35}], ["Ion Memory", "industrialIonDischarge", {"oscBSemitone": 7, "filterEnvAmount": 30, "filterEnvDecay": 0.2, "filterEnvSustain": 0, "release": 0.5}], ["Last Light", "industrialLastMachineAwake", {"noiseAmount": 2, "dbDriveEnabled": false, "cutoff": 1400, "filterEnvAmount": 24, "filterEnvAttack": 3, "filterEnvDecay": 2, "filterEnvSustain": 0.5, "reverbMix": 0.35}]];
for (const [i, [name, baseKey, overrides]] of dbGenesisShowcase.entries()) {
 const base = presetBanks.industrial[baseKey];
 if (!base) throw Error(`Missing Genesis base: ${baseKey}`);
 const key = `genesisShowcase${i+1}`;
 if (Object.hasOwn(presetBanks.industrial,key)) throw Error(`Genesis collision: ${key}`);
 presetBanks.industrial[key] = {...base,key,name:`Genesis · ${name}`,collection:"Genesis Showcase",description:`Genesis refinement: ${name}`,settings:{...base.settings,genesisMode:"stereo",genesisWidth:75,voiceSpread:45,masterVolume:.09,...overrides}};
}

// Release preparation: complete factory snapshots without modifying user storage.
// Defaults are intentionally neutral when a legacy patch did not specify a feature.
const dbReleasePatchDefaults = Object.freeze({
 waveform:'sine',waveformB:'sawtooth',origin:'pure',waveFusion:50,waveFusionCurve:'smooth',dreamMorphMotion:false,
 subWaveform:'sine',subLevel:0,oscBLevel:.35,voiceSpread:0,beatTrackingMode:'natural',beatRate:.5,beatTempo:120,beatDivision:1,
 attack:.05,decay:.2,sustain:.7,release:.5,filterType:'lowpass',cutoff:4000,resonance:1,lfoRate:2,lfoAmount:0,lfoDestination:'filter',
 ...agDefaults,...dbTextureDefaults,noiseType:'white',noiseAmount:0,drift:0,stereoWidth:0,deepDreamOrbit:false,glideEnabled:false,glideTime:.12,presence:0,
 reverbMix:.25,reverbDecay:3,delayMix:0,delayTime:.55,delayFeedback:.22,masterVolume:.20,
 genesisMode:'legacy',genesisWidth:85,...genesisTuningDefaults,...genesisFilterDefaults,...gLfoDefaults,...dbSpectral.defaults,
 fmAmount:0,fmRatio:3.5,fmAttack:.01,fmDecay:.8,fmSustain:0,fmRelease:.3,coherence:0,decoherence:0,
 polynomialRingEnabled:false,polynomialRingAmount:35,polynomialRingDegree:3,polynomialRingCharacter:'hybrid',krullDimension:1,
 dbPitchEnvEnabled:false,dbPitchEnvAmount:-24,dbPitchEnvAttack:0,dbPitchEnvDecay:.25,dbPitchEnvCurve:'exponential',
 dbRingEnabled:false,dbRingFrequency:110,dbRingDepth:0,dbRingMode:'fixed',dbDriveEnabled:false,dbDriveAmount:30,dbDriveMix:40,dbDriveTone:6000,dbDriveCharacter:'soft',
 dbSHEnabled:false,dbSHRate:8,dbSHDepth:0,dbSHDestination:'filter',dbGateEnabled:false,dbGateBpm:120,dbGateDivision:'8',dbGateDepth:0,dbGateDuty:50,
 arpEnabled:false,arpLatch:false,arpRate:2,arpMode:'up',arpGate:.7,arpTempo:100,soundboardBloom:1,mechanicalKeyClick:false,mechanicalKeyDownGain:.35,mechanicalKeyDownFrequency:950
});
function dbReleaseCompletePatch(settings,engine='synth') {
 return {...dbReleasePatchDefaults,genesisModFx:{chorus:0,flanger:0,phaser:0},genesisFx:{low:0,mid:0,high:0,spread:0,space:'legacy'},...settings,engine};
}
for(const bank of Object.values(presetBanks)) for(const patch of Object.values(bank)) {
 if(patch?.settings)patch.settings=dbReleaseCompletePatch(patch.settings,patch.engine||patch.settings.engine||'synth');
}
// Measured eight-note renders: Grand Piano exceeded full scale at .80;
// both piano factory presets have more output margin at .40. Voicing is unchanged.
for(const id of ['grandPiano','dreamGrand']) if(presetBanks.keys[id]?.settings.engine==='piano')presetBanks.keys[id].settings.masterVolume=.40;

// Dream Binder Release 06 — The Dream Cycle. Deterministic factory voicings.
// The bank entries and Atlas references retain their original identities.
const dbDreamCycleVoicings = {"signature":{"dreamPad":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"origin":"dream","waveFusion":26.0,"oscBLevel":0.28,"voiceSpread":16.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"cutoff":2000.0,"resonance":1.4,"lfoRate":0.2,"lfoAmount":115.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.52,"reverbDecay":5.8,"delayMix":0.2,"delayFeedback":0.32,"masterVolume":0.19,"presence":13.0}},"theWell":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.37,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.29,"decay":1.7,"sustain":0.81,"release":3.67,"cutoff":866.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"stereoWidth":50.0,"reverbMix":0.51,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29}},"abyss":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.31,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":0.91,"decay":1.59,"sustain":0.66,"release":3.89,"cutoff":642.0,"resonance":2.8,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.51,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"resonantDoorway":{"genre":"Electronic","designRole":"polynomial crystalline resonance","description":"Polynomial crystalline resonance · Electronic.","profile":"poly","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.26,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":35.0,"filterKeyTrack":28.0,"polynomialRingEnabled":true,"polynomialRingAmount":26.0,"krullDimension":2,"attack":0.24,"sustain":0.68,"release":2.4,"cutoff":3456.0,"resonance":1.8,"lfoRate":0.5,"lfoAmount":100.0,"stereoWidth":35.0,"reverbMix":0.3,"reverbDecay":3.8,"delayMix":0.2,"delayTime":0.31,"delayFeedback":0.28,"masterVolume":0.15,"presence":12.0}},"falling":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":62.0,"spectralTilt":-20.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12.0,"dbPitchEnvAttack":0.2,"dbPitchEnvDecay":1.7,"origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"attack":1.8,"decay":1.92,"sustain":0.68,"release":4.51,"cutoff":2951.0,"resonance":1.2,"lfoRate":0.3,"lfoAmount":75.0,"stereoWidth":60.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31}},"voidGate":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":31.0,"oscBLevel":0.31,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":13.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.35,"decay":1.88,"sustain":0.68,"release":4.6,"cutoff":460.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"astralPiano":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.19,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":14.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"attack":0.02,"decay":1.35,"sustain":0.24,"release":2.5,"cutoff":6337.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"stereoWidth":30.0,"reverbMix":0.4,"reverbDecay":4.3,"delayMix":0.16,"delayTime":0.53,"presence":12.0}},"portalKey":{"genre":"Trance","designRole":"bright rhythmic pluck","description":"Bright rhythmic pluck · Trance.","profile":"pluck","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBDetune":8.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":75.0,"filterEnvAmount":24.0,"filterEnvDecay":0.19,"filterEnvSustain":0.06,"filterEnvRelease":0.25,"filterKeyTrack":42.0,"attack":0.03,"decay":0.45,"sustain":0.23,"release":0.85,"cutoff":1254.0,"resonance":3.1,"lfoRate":2.0,"lfoAmount":0.0,"stereoWidth":75.0,"reverbMix":0.28,"reverbDecay":3.2,"delayMix":0.24,"delayTime":0.33,"delayFeedback":0.3,"presence":14.0}},"cathedral":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","origin":"dream","waveFusion":38.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBSemitone":7.0,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"coherence":22.0,"attack":1.07,"decay":1.77,"sustain":0.87,"release":3.62,"cutoff":1643.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"stereoWidth":82.0,"reverbMix":0.56,"reverbDecay":6.8,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"ancientMachine":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":74.0,"dbRingDepth":41.0,"dbDriveEnabled":true,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"dbDriveCharacter":"valve","dbGateEnabled":true,"dbGateBpm":110.0,"dbGateDivision":"4","dbGateDepth":34.0,"dbGateDuty":70.0,"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.29,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"attack":0.14,"decay":0.74,"sustain":0.67,"release":1.02,"cutoff":2180.0,"resonance":2.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"stereoWidth":38.0,"reverbMix":0.29,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.15}}},"keys":{"crystalMemory":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":27.0,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"attack":0.01,"decay":1.36,"sustain":0.09,"release":2.21,"cutoff":6926.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","stereoWidth":30.0,"reverbMix":0.36,"reverbDecay":4.3,"delayMix":0.16,"delayTime":0.53,"delayFeedback":0.28,"presence":12.0}},"astralKeys":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","waveFusion":36.0,"waveFusionCurve":"smooth","dreamMorphMotion":false,"oscBLevel":0.37,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.4,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"attack":0.09,"decay":1.17,"sustain":0.46,"release":2.7,"cutoff":4677.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"midnightKeys":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"vintage","waveFusion":22.0,"subLevel":0.0,"oscBLevel":0.36,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.1,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"attack":0.03,"decay":0.77,"sustain":0.42,"release":0.81,"cutoff":2787.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"reverbMix":0.19,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"afterHours":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":22.0,"subLevel":0.0,"oscBLevel":0.36,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"attack":0.02,"decay":0.94,"sustain":0.35,"release":0.92,"cutoff":2887.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","drift":4.0,"stereoWidth":35.0,"reverbMix":0.19,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"lateNightCabaret":{"genre":"Electronic","designRole":"wooden percussive pluck","description":"Wooden percussive pluck · Electronic.","profile":"mallet","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.29,"oscBSemitone":12.0,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":15.0,"filterEnvDecay":0.18,"filterEnvSustain":0.08,"filterEnvRelease":0.25,"filterKeyTrack":55.0,"fmAmount":9.0,"fmRatio":3.0,"fmAttack":0.02,"fmDecay":0.19,"fmRelease":0.45,"attack":0.01,"decay":0.66,"sustain":0.11,"release":0.73,"cutoff":3497.0,"resonance":1.6,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","drift":0.0,"stereoWidth":25.0,"reverbMix":0.2,"reverbDecay":2.4,"delayMix":0.11,"delayTime":0.27,"delayFeedback":0.17,"presence":14.0}},"neonPulse":{"genre":"Trance","designRole":"bright rhythmic pluck","description":"Bright rhythmic pluck · Trance.","profile":"pluck","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.31,"oscBDetune":8.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":75.0,"filterEnvAmount":24.0,"filterEnvDecay":0.19,"filterEnvSustain":0.06,"filterEnvRelease":0.25,"filterKeyTrack":42.0,"attack":0.01,"decay":0.3,"sustain":0.22,"release":0.51,"cutoff":1990.0,"resonance":3.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"stereoWidth":75.0,"reverbMix":0.22,"reverbDecay":3.2,"delayMix":0.24,"delayTime":0.33,"delayFeedback":0.3,"presence":14.0}},"forgottenIvory":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"vintage","waveFusion":22.0,"oscBLevel":0.31,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"attack":0.02,"decay":0.82,"sustain":0.33,"release":0.72,"cutoff":2887.0,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","drift":4.0,"stereoWidth":35.0,"reverbMix":0.2,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"etherealGlass":{"genre":"Electronic","designRole":"polynomial crystalline resonance","description":"Polynomial crystalline resonance · Electronic.","profile":"poly","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"oscBLevel":0.29,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":35.0,"filterKeyTrack":28.0,"polynomialRingEnabled":true,"polynomialRingAmount":24.0,"polynomialRingDegree":4.0,"attack":0.09,"decay":0.87,"sustain":0.46,"release":1.78,"cutoff":4442.0,"lfoRate":0.4,"lfoAmount":100.0,"noiseType":"white","drift":0.0,"stereoWidth":35.0,"reverbMix":0.28,"delayMix":0.2,"delayTime":0.31,"delayFeedback":0.28,"masterVolume":0.15,"presence":12.0}},"liquidMemory":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","origin":"glass","waveFusion":36.0,"dreamMorphMotion":false,"oscBLevel":0.35,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.4,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"attack":0.09,"decay":1.07,"sustain":0.46,"release":2.42,"cutoff":3542.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.39,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"musicBoxToyPiano":{"genre":"Cinematic Soundtrack","designRole":"small fragile music-box tines","description":"Small fragile music-box tines · Cinematic Soundtrack.","profile":"toy","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.17,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":6.0,"filterEnvDecay":0.38,"filterEnvSustain":0.05,"filterEnvRelease":0.5,"filterKeyTrack":35.0,"fmAmount":18.0,"fmRatio":4.1,"fmAttack":0.02,"fmDecay":0.6,"fmRelease":0.45,"attack":0.01,"decay":0.91,"sustain":0.07,"release":1.51,"filterType":"lowpass","cutoff":2793.0,"resonance":1.5,"lfoRate":2.0,"noiseType":"white","stereoWidth":25.0,"reverbDecay":3.8,"delayMix":0.08,"delayTime":0.42,"delayFeedback":0.2,"presence":12.0}},"antiqueWoodenToyPiano":{"genre":"Cinematic Soundtrack","designRole":"small fragile music-box tines","description":"Small fragile music-box tines · Cinematic Soundtrack.","profile":"toy","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.17,"oscBSemitone":12.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":6.0,"filterEnvDecay":0.38,"filterEnvSustain":0.05,"filterEnvRelease":0.5,"filterKeyTrack":35.0,"fmAmount":18.0,"fmRatio":4.1,"fmAttack":0.02,"fmDecay":0.6,"fmRelease":0.45,"attack":0.01,"decay":0.94,"sustain":0.06,"release":1.44,"resonance":1.5,"lfoRate":2.0,"noiseType":"white","stereoWidth":25.0,"reverbMix":0.28,"reverbDecay":3.8,"delayMix":0.08,"delayTime":0.42,"delayFeedback":0.2,"presence":12.0}},"weepingLullaby":{"genre":"Cinematic Soundtrack","designRole":"small fragile music-box tines","description":"Small fragile music-box tines · Cinematic Soundtrack.","profile":"toy","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"mechanicalKeyClick":false,"mechanicalKeyDownGain":0.35,"waveformB":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.17,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":6.0,"filterEnvDecay":0.38,"filterEnvSustain":0.05,"filterEnvRelease":0.5,"filterKeyTrack":35.0,"fmAmount":18.0,"fmRatio":4.3,"fmAttack":0.02,"fmDecay":0.6,"fmRelease":0.45,"attack":0.01,"decay":0.98,"sustain":0.06,"release":1.58,"cutoff":3538.0,"resonance":1.5,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":25.0,"deepDreamOrbit":false,"reverbMix":0.31,"reverbDecay":3.8,"delayMix":0.08,"delayTime":0.42,"delayFeedback":0.2}},"grandPiano":{"genre":"Hip Hop","designRole":"natural piano","description":"Natural piano · Hip Hop.","profile":"piano","settings":{"reverbMix":0.15,"reverbDecay":2.6,"delayMix":0.04,"delayTime":0.35,"delayFeedback":0.18,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"}}},"dreamGrand":{"genre":"Cinematic Soundtrack","designRole":"dream piano","description":"Dream piano · Cinematic Soundtrack.","profile":"piano","settings":{"attack":0.03,"decay":2.0,"reverbMix":0.38,"reverbDecay":5.1,"delayMix":0.17,"delayTime":0.47,"delayFeedback":0.29,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"}}},"reunited":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"vintage","waveFusion":22.0,"oscBLevel":0.32,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"attack":0.02,"decay":1.08,"sustain":0.37,"release":1.16,"cutoff":3302.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"reverbMix":0.19,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_lucidStates_The_Memory_Returns":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"vintage","waveFusion":22.0,"oscBLevel":0.33,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":1.8,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.96,"sustain":0.34,"release":1.3,"cutoff":2472.0,"resonance":1.1,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.23,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_cityscapes_Rain_on_Glass":{"genre":"Trance","designRole":"bright rhythmic pluck","description":"Bright rhythmic pluck · Trance.","profile":"pluck","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.3,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":75.0,"filterEnvAmount":24.0,"filterEnvDecay":0.19,"filterEnvSustain":0.06,"filterEnvRelease":0.25,"filterKeyTrack":42.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"attack":0.01,"decay":0.35,"sustain":0.15,"release":0.78,"cutoff":2231.0,"resonance":3.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":75.0,"deepDreamOrbit":false,"reverbMix":0.26,"reverbDecay":3.2,"delayMix":0.24,"delayTime":0.33,"delayFeedback":0.3,"presence":14.0}},"atlas_houseOfMemories_Music_Box_on_the_Shelf":{"genre":"Cinematic Soundtrack","designRole":"small fragile music-box tines","description":"Small fragile music-box tines · Cinematic Soundtrack.","profile":"toy","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":6.0,"filterEnvDecay":0.38,"filterEnvSustain":0.05,"filterEnvRelease":0.5,"filterKeyTrack":35.0,"fmAmount":18.0,"fmRatio":4.1,"fmAttack":0.02,"fmDecay":0.6,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"decay":0.86,"sustain":0.06,"release":1.67,"cutoff":3516.0,"resonance":1.5,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":25.0,"deepDreamOrbit":false,"reverbMix":0.31,"reverbDecay":3.8,"delayMix":0.08,"delayTime":0.42,"delayFeedback":0.2,"presence":12.0}},"atlas_houseOfMemories_Photograph_in_Rain":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveFusion":22.0,"oscBLevel":0.33,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.2,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"attack":0.03,"decay":1.02,"sustain":0.35,"release":1.21,"cutoff":2411.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.22,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_neverEndingFields_Dew_on_the_Grass":{"genre":"Electronic","designRole":"wooden percussive pluck","description":"Wooden percussive pluck · Electronic.","profile":"mallet","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBSemitone":12.0,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":25.0,"filterEnvAmount":15.0,"filterEnvDecay":0.18,"filterEnvSustain":0.08,"filterEnvRelease":0.25,"filterKeyTrack":55.0,"fmAmount":9.0,"fmRatio":2.8,"fmAttack":0.02,"fmDecay":0.19,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"decay":0.39,"release":0.81,"cutoff":3304.0,"resonance":1.6,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":25.0,"deepDreamOrbit":false,"reverbMix":0.22,"reverbDecay":2.4,"delayMix":0.11,"delayTime":0.27,"delayFeedback":0.17,"presence":14.0}},"atlas_castlesAndPonds_Silver_Fountain":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":27.0,"fmRatio":3.3,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"coherence":0.0,"decay":1.3,"sustain":0.09,"release":2.39,"cutoff":6061.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":30.0,"deepDreamOrbit":false,"reverbMix":0.37,"reverbDecay":4.3,"delayMix":0.16,"delayFeedback":0.28,"presence":12.0}},"atlas_dreamMountainPeaks_Ice_Crystal_Sunlight":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":27.0,"fmRatio":3.5,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"coherence":0.0,"decay":1.23,"sustain":0.08,"release":2.39,"cutoff":6823.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":30.0,"deepDreamOrbit":false,"reverbMix":0.37,"reverbDecay":4.3,"delayMix":0.16,"delayTime":0.53,"delayFeedback":0.28,"presence":12.0}},"atlas_secretSparkleCaverns_Prism_Drops":{"genre":"Electronic","designRole":"polynomial crystalline resonance","description":"Polynomial crystalline resonance · Electronic.","profile":"poly","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":35.0,"filterKeyTrack":28.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"polynomialRingEnabled":true,"polynomialRingAmount":24.0,"polynomialRingDegree":4.0,"attack":0.09,"decay":0.7,"sustain":0.46,"release":1.83,"cutoff":4211.0,"resonance":1.8,"lfoRate":0.4,"lfoAmount":100.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.31,"reverbDecay":3.8,"delayTime":0.31,"delayFeedback":0.28,"presence":12.0}},"atlas_secretSparkleCaverns_Geode_Opening":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":27.0,"fmRatio":3.4,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"coherence":0.0,"decay":1.43,"sustain":0.1,"release":2.5,"cutoff":5812.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":30.0,"deepDreamOrbit":false,"reverbMix":0.37,"reverbDecay":4.3,"delayMix":0.16,"delayTime":0.53,"delayFeedback":0.28,"presence":12.0}},"atlas_mirrorWalking_Silver_Fingertips":{"genre":"Electronic","designRole":"polynomial crystalline resonance","description":"Polynomial crystalline resonance · Electronic.","profile":"poly","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":35.0,"filterKeyTrack":28.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"polynomialRingEnabled":true,"polynomialRingAmount":24.0,"polynomialRingDegree":4.0,"attack":0.09,"decay":0.78,"sustain":0.46,"release":1.8,"cutoff":4155.0,"resonance":1.8,"lfoRate":0.5,"lfoAmount":100.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.29,"reverbDecay":3.8,"delayMix":0.2,"delayTime":0.31,"delayFeedback":0.28,"presence":12.0}},"atlas_cozyDreams_Sleepy_Lantern_Keys":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":22.0,"oscBLevel":0.33,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.1,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"attack":0.03,"decay":0.88,"sustain":0.34,"release":1.09,"cutoff":2534.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.21,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_infiniteCarRide_Passing_Lamp_Keys":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"vintage","waveFusion":22.0,"oscBLevel":0.33,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.1,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.74,"sustain":0.33,"release":0.96,"cutoff":3087.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.22,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_fallingInReverse_Upside_Down_Piano":{"genre":"Cinematic Soundtrack","designRole":"inharmonic glass bell","description":"Inharmonic glass bell · Cinematic Soundtrack.","profile":"bell","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":5.0,"filterEnvAttack":0.015,"filterEnvDecay":0.65,"filterEnvSustain":0.0,"filterEnvRelease":0.7,"filterKeyTrack":42.0,"fmAmount":27.0,"fmRatio":3.5,"fmAttack":0.02,"fmDecay":1.1,"fmSustain":0.03,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.01,"decay":1.31,"sustain":0.09,"release":2.34,"cutoff":6047.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":30.0,"deepDreamOrbit":false,"reverbMix":0.37,"reverbDecay":4.3,"delayMix":0.16,"delayTime":0.53,"delayFeedback":0.28,"presence":12.0}},"atlas_timeSkip_Clock_Without_Hands":{"genre":"Electronic","designRole":"narrow retro digital keys","description":"Narrow retro digital keys · Electronic.","profile":"chiptune","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"square","waveformB":"triangle","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.23,"oscBSemitone":12.0,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":15.0,"filterEnvAmount":9.0,"filterEnvAttack":0.012,"filterEnvDecay":0.18,"filterEnvSustain":0.3,"filterEnvRelease":0.1,"filterKeyTrack":30.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"decay":0.22,"sustain":0.25,"release":0.25,"cutoff":4199.0,"resonance":1.6,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":15.0,"deepDreamOrbit":false,"reverbMix":0.15,"reverbDecay":1.6,"delayMix":0.13,"delayTime":0.19,"presence":8.0}},"atlas_sensualExperience_Warmth_Remembered":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"vintage","waveFusion":22.0,"oscBLevel":0.33,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.2,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.93,"sustain":0.34,"release":1.23,"cutoff":2751.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.22,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}}},"pads":{"voidSanctuary":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.33,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":1.23,"decay":1.88,"sustain":0.71,"release":4.34,"cutoff":758.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"reverbMix":0.51,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32,"presence":0.0}},"unstableHorizon":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveform":"sine","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.25,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"attack":1.6,"decay":1.79,"sustain":0.74,"release":4.47,"cutoff":2910.0,"resonance":1.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.5,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"presence":0.0}},"blackCathedral":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":15.0,"oscBLevel":0.34,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"gLfo2Rate":0.3,"gLfo2Amount":70.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.58,"decay":1.41,"sustain":0.78,"release":3.03,"cutoff":1171.0,"resonance":2.6,"lfoRate":0.3,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.49,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32,"presence":0.0}},"distantLantern":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveFusion":26.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":18.0,"attack":1.54,"sustain":0.82,"release":3.94,"cutoff":2832.0,"resonance":1.4,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.57,"reverbDecay":5.8,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"eclipseBloom":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.91,"decay":1.74,"sustain":0.88,"release":3.39,"cutoff":1562.0,"resonance":1.1,"lfoRate":0.3,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.41,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"fracturedSleep":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.19,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"attack":0.91,"decay":1.65,"sustain":0.65,"release":3.36,"cutoff":3792.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"starlessSea":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.31,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":1.26,"decay":1.92,"sustain":0.72,"release":4.34,"cutoff":768.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"reverbMix":0.52,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32,"presence":0.0}},"glassRemnants":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","waveFusion":36.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.38,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"fmRatio":2.3,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.61,"decay":1.14,"sustain":0.68,"release":3.01,"filterType":"lowpass","cutoff":3047.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.43,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"dreamVeil":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","origin":"dream","waveFusion":43.0,"dreamMorphMotion":true,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"decoherence":9.0,"attack":1.56,"decay":1.71,"sustain":0.81,"release":3.87,"cutoff":2310.0,"resonance":1.4,"lfoRate":0.2,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.56,"delayMix":0.18,"delayTime":0.48,"presence":13.0}},"astralChoir":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"origin":"dream","waveFusion":18.0,"oscBLevel":0.45,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"attack":1.18,"decay":1.72,"sustain":0.87,"release":3.66,"cutoff":2066.0,"resonance":1.1,"lfoRate":0.3,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"reverbMix":0.42,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"frozenHorizon":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":33.0,"oscBLevel":0.23,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"fmAmount":11.0,"fmRatio":2.8,"fmAttack":0.02,"fmSustain":0.22,"fmRelease":0.45,"coherence":12.0,"attack":2.0,"decay":1.97,"release":4.83,"cutoff":2973.0,"resonance":1.2,"lfoRate":0.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"deepDreamOrbit":true,"reverbMix":0.52,"reverbDecay":6.2,"delayTime":0.61,"delayFeedback":0.31,"presence":10.0}},"celestialMist":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"oscBLevel":0.43,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"attack":1.1,"decay":1.74,"sustain":0.87,"release":3.69,"cutoff":1992.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"reverbMix":0.42,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"starlightPassage":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"sawtooth","waveFusion":51.0,"waveFusionCurve":"linear","oscBLevel":0.38,"oscBDetune":9.0,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"attack":1.05,"decay":1.48,"sustain":0.84,"release":3.25,"cutoff":2785.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"reverbMix":0.38,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"heavensGate":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"dream","waveFusion":26.0,"oscBLevel":0.28,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"attack":1.74,"sustain":0.82,"release":4.34,"cutoff":2628.0,"resonance":1.4,"lfoRate":0.2,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.58,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"auroraResonance":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"attack":2.0,"decay":2.0,"sustain":0.74,"release":5.0,"cutoff":3185.0,"resonance":1.2,"lfoRate":0.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31}},"endlessSleep":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.31,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.66,"decay":2.0,"sustain":0.69,"release":4.88,"cutoff":730.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"silentCathedral":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":15.0,"oscBLevel":0.34,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"gLfo2Rate":0.3,"gLfo2Amount":70.0,"attack":0.82,"decay":1.48,"sustain":0.78,"release":3.43,"cutoff":1305.0,"resonance":2.6,"lfoRate":0.3,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"reverbMix":0.5,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32}},"shadowSanctum":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":15.0,"oscBLevel":0.33,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"attack":0.91,"decay":1.54,"sustain":0.76,"release":3.48,"cutoff":1112.0,"resonance":2.6,"lfoRate":0.3,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"reverbMix":0.5,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54}},"forgottenCrypt":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.35,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.65,"decay":2.0,"sustain":0.81,"release":4.36,"cutoff":692.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.52,"reverbDecay":5.8,"delayTime":0.57,"delayFeedback":0.29}},"desolateMemory":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.31,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.73,"decay":2.0,"sustain":0.67,"release":4.88,"cutoff":590.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"hypnagogia":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","origin":"dream","waveFusion":26.0,"oscBLevel":0.28,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"coherence":18.0,"attack":1.95,"decay":1.93,"sustain":0.82,"release":4.48,"cutoff":2232.0,"resonance":1.4,"lfoRate":0.2,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.58,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"dreamRecall":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"origin":"glass","waveFusion":36.0,"oscBLevel":0.36,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.7,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"attack":0.95,"decay":1.34,"sustain":0.69,"release":3.32,"cutoff":3499.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.44,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"floatingMind":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.23,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"attack":2.0,"decay":2.0,"sustain":0.75,"release":5.0,"cutoff":3095.0,"resonance":1.2,"lfoRate":0.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31}},"consciousDrift":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"dream","waveFusion":43.0,"dreamMorphMotion":true,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"decoherence":9.0,"attack":1.88,"decay":1.89,"sustain":0.82,"release":4.41,"cutoff":2454.0,"resonance":1.4,"lfoRate":0.3,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.57,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"lucidGateway":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sawtooth","waveFusion":51.0,"waveFusionCurve":"linear","oscBLevel":0.39,"oscBDetune":9.0,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"attack":0.93,"decay":1.43,"sustain":0.83,"release":3.11,"cutoff":2405.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"reverbMix":0.38,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"falseAwakening":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":15.0,"oscBLevel":0.32,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"attack":0.84,"decay":1.56,"release":3.46,"cutoff":1454.0,"resonance":2.6,"lfoRate":0.4,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"reverbMix":0.5,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32}},"forgottenTemple":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.36,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.72,"decay":2.0,"sustain":0.82,"release":4.25,"cutoff":866.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.52,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29}},"ancientMachinePad":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":77.5,"dbRingDepth":25.0,"waveform":"triangle","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":-4.0,"voiceSpread":0.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"attack":1.09,"decay":1.57,"sustain":0.66,"release":3.09,"cutoff":1383.0,"resonance":2.1,"lfoRate":0.3,"lfoAmount":210.0,"noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.4,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25}},"stoneGiants":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.37,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.94,"decay":2.0,"sustain":0.83,"release":4.39,"cutoff":736.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.52,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29}},"sunkenKingdom":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.33,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.55,"decay":1.99,"sustain":0.69,"release":4.81,"cutoff":780.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"templeOfEchoes":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","origin":"dream","waveFusion":26.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"coherence":18.0,"attack":1.77,"decay":1.87,"sustain":0.82,"release":4.52,"cutoff":2370.0,"resonance":1.4,"lfoRate":0.3,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.58,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"forgottenKingdom":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"oscBLevel":0.43,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"attack":1.37,"decay":1.88,"sustain":0.86,"release":3.98,"cutoff":1559.0,"resonance":1.1,"lfoRate":0.3,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"reverbMix":0.43,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"hollowMonastery":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":15.0,"oscBLevel":0.32,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"attack":1.02,"decay":1.59,"sustain":0.76,"release":3.57,"cutoff":1263.0,"resonance":2.6,"lfoRate":0.4,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"reverbMix":0.51,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32}},"abandonedThrone":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.33,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.55,"decay":2.0,"sustain":0.7,"release":4.85,"cutoff":580.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.53,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32}},"lastShrine":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.16,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"attack":1.64,"decay":1.99,"sustain":0.65,"release":4.06,"cutoff":3018.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"reverbMix":0.48,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12}},"echoingRuins":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.36,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.83,"decay":2.0,"sustain":0.82,"release":4.36,"cutoff":759.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.52,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29}},"forgottenEmpire":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"origin":"dream","waveFusion":18.0,"oscBLevel":0.44,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"attack":1.43,"decay":1.9,"sustain":0.87,"release":3.98,"cutoff":1796.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"reverbMix":0.43,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_lucidStates_Conscious_Awakening":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","waveFusion":26.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":19.0,"filterEnvAttack":0.65,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmSustain":0.0,"coherence":15.0,"decoherence":0.0,"attack":0.42,"decay":1.72,"sustain":0.83,"release":2.1,"cutoff":2900.0,"resonance":1.4,"lfoRate":0.3,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.55,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"atlas_lucidStates_Weightless_Geometry":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.24,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":1.75,"decay":1.8,"sustain":0.74,"release":4.51,"cutoff":3209.0,"resonance":1.2,"lfoRate":0.3,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.51,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31,"presence":0.0}},"atlas_lucidStates_Between_Two_Sleeps":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.38,"oscBDetune":9.0,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":0.71,"decay":1.33,"sustain":0.83,"release":2.73,"cutoff":2348.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"deepDreamOrbit":false,"reverbMix":0.35,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"atlas_cityscapes_Neon_Afterimage":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.38,"oscBDetune":9.0,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"coherence":0.0,"decoherence":0.0,"attack":0.68,"decay":1.33,"sustain":0.83,"release":2.62,"cutoff":2362.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"deepDreamOrbit":false,"reverbMix":0.35,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"atlas_cityscapes_Empty_Boulevard":{"genre":"Techno","designRole":"tempo-locked moving chord","description":"Tempo-locked moving chord · Techno.","profile":"pulsepad","settings":{"genesisModFx":{"chorus":0,"phaser":0.1,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateBpm":132.0,"dbGateDepth":48.0,"dbGateDuty":65.0,"waveform":"sawtooth","waveformB":"square","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":55.0,"filterEnvAmount":8.0,"filterEnvAttack":0.15,"filterEnvDecay":0.45,"filterEnvSustain":0.3,"filterEnvRelease":0.7,"gLfo1Wave":"triangle","gLfo1Sync":"8","beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":0.53,"decay":0.94,"sustain":0.76,"release":1.66,"cutoff":1310.0,"resonance":3.5,"lfoRate":1.0,"lfoAmount":240.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":55.0,"deepDreamOrbit":false,"reverbMix":0.27,"reverbDecay":2.7,"delayMix":0.13,"delayTime":0.31,"delayFeedback":0.24,"presence":12.0,"arpTempo":132.0}},"atlas_cityscapes_Skyline_Receding":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":15.0,"oscBLevel":0.32,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"coherence":0.0,"decoherence":0.0,"attack":0.53,"decay":1.33,"sustain":0.78,"release":3.01,"cutoff":1651.0,"resonance":2.6,"lfoRate":0.3,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.47,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32,"presence":0.0}},"atlas_houseOfMemories_Sunlit_Hallway":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"coherence":0.0,"attack":1.0,"decay":1.65,"sustain":0.87,"release":3.41,"cutoff":2001.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_houseOfMemories_The_Unopened_Room":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","origin":"vintage","subLevel":0.0,"oscBLevel":0.34,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":13.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.27,"decay":0.98,"sustain":0.46,"release":1.5,"cutoff":2125.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.24,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_neverEndingFields_Golden_Distance":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","waveFusion":26.0,"subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":18.0,"attack":1.6,"decay":1.72,"sustain":0.83,"release":4.02,"cutoff":2315.0,"resonance":1.4,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.55,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"atlas_neverEndingFields_Blue_Hour_Prairie":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"attack":1.01,"decay":1.65,"sustain":0.87,"release":3.44,"cutoff":1727.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_neverEndingFields_After_the_Rain":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sine","origin":"glass","waveFusion":36.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.36,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.5,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"coherence":0.0,"attack":0.65,"decay":1.18,"sustain":0.69,"release":2.98,"cutoff":3606.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"atlas_castlesAndPonds_Castle_Beneath_Clouds":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"attack":1.01,"decay":1.65,"sustain":0.87,"release":3.44,"cutoff":1680.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.42,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_castlesAndPonds_Stillwater_Garden":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveFusion":26.0,"subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"attack":1.63,"decay":1.72,"sustain":0.83,"release":3.87,"cutoff":2267.0,"resonance":1.4,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.55,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"atlas_castlesAndPonds_Moon_on_the_Water":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.24,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"coherence":0.0,"attack":1.63,"decay":1.8,"sustain":0.74,"release":4.44,"cutoff":3007.0,"resonance":1.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.5,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31,"presence":0.0}},"atlas_dreamMountainPeaks_Above_the_Cloud_Sea":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"coherence":0.0,"attack":1.02,"decay":1.65,"sustain":0.87,"release":3.44,"cutoff":1941.0,"resonance":1.1,"lfoRate":0.3,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_dreamMountainPeaks_The_Summit_is_Silent":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.24,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"coherence":0.0,"attack":1.75,"decay":1.8,"sustain":0.74,"release":4.51,"cutoff":3136.0,"resonance":1.2,"lfoRate":0.3,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.52,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31,"presence":0.0}},"atlas_dreamMountainPeaks_Solar_Halo":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.38,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"coherence":0.0,"decoherence":0.0,"attack":0.69,"decay":1.33,"sustain":0.83,"release":2.77,"cutoff":2672.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"deepDreamOrbit":false,"reverbMix":0.35,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"atlas_secretSparkleCaverns_Blue_Crystal_Cathedral":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.24,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmSustain":0.0,"coherence":0.0,"attack":1.66,"decay":1.8,"sustain":0.74,"release":4.49,"cutoff":3551.0,"resonance":1.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.5,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31,"presence":0.0}},"atlas_secretSparkleCaverns_Cave_of_Sleeping_Stars":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","waveFusion":36.0,"subLevel":0.0,"oscBLevel":0.36,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":12.0,"fmRatio":2.7,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"coherence":0.0,"attack":0.76,"decay":1.18,"sustain":0.69,"release":3.03,"cutoff":3370.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"atlas_mirrorWalking_The_Other_Side":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":15.0,"oscBLevel":0.32,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":0.58,"decay":1.33,"sustain":0.78,"release":3.0,"cutoff":1512.0,"resonance":2.6,"lfoRate":0.3,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.47,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32,"presence":0.0}},"atlas_mirrorWalking_Reflections_Misalign":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":33.0,"subLevel":0.0,"oscBLevel":0.16,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"fmAmount":11.0,"fmRatio":2.8,"fmAttack":0.02,"fmSustain":0.22,"fmRelease":0.45,"coherence":12.0,"decoherence":0.0,"attack":0.94,"decay":1.65,"sustain":0.68,"release":3.51,"cutoff":3589.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"presence":0.0}},"atlas_mirrorWalking_Hall_of_Doubles":{"genre":"Techno","designRole":"tempo-locked moving chord","description":"Tempo-locked moving chord · Techno.","profile":"pulsepad","settings":{"genesisModFx":{"chorus":0,"phaser":0.1,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateBpm":132.0,"dbGateDepth":48.0,"dbGateDuty":65.0,"waveform":"sawtooth","waveformB":"square","origin":"vintage","waveFusion":43.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":55.0,"filterEnvAmount":8.0,"filterEnvAttack":0.15,"filterEnvDecay":0.45,"filterEnvSustain":0.3,"filterEnvRelease":0.7,"gLfo1Wave":"triangle","gLfo1Sync":"8","coherence":18.0,"decoherence":9.0,"attack":0.48,"decay":0.94,"sustain":0.76,"release":1.8,"cutoff":1747.0,"resonance":3.5,"lfoRate":1.1,"lfoAmount":240.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":55.0,"deepDreamOrbit":false,"reverbMix":0.28,"reverbDecay":2.7,"delayMix":0.13,"delayTime":0.31,"delayFeedback":0.24,"presence":12.0,"arpTempo":132.0}},"atlas_cozyDreams_Blanket_Fort":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"dream","waveFusion":26.0,"subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"coherence":18.0,"attack":1.6,"decay":1.72,"sustain":0.83,"release":3.96,"cutoff":2362.0,"resonance":1.4,"lfoRate":0.3,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.54,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"atlas_cozyDreams_Window_Rain_at_Dawn":{"genre":"Hip Hop","designRole":"warm worn electric keys","description":"Warm worn electric keys · Hip Hop.","profile":"memory","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":22.0,"subLevel":0.0,"oscBLevel":0.34,"oscBDetune":4.0,"voiceSpread":6.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":10.0,"filterEnvDecay":0.36,"filterEnvSustain":0.15,"filterKeyTrack":50.0,"fmAmount":13.0,"fmRatio":2.0,"fmAttack":0.02,"fmDecay":0.32,"fmSustain":0.05,"fmRelease":0.45,"coherence":0.0,"attack":0.33,"decay":0.98,"sustain":0.46,"release":1.56,"cutoff":2557.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":4.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.24,"reverbDecay":2.5,"delayMix":0.12,"delayTime":0.42,"delayFeedback":0.21,"presence":10.0}},"atlas_cozyDreams_Safe_Harbor":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"dream","waveFusion":18.0,"subLevel":0.0,"oscBLevel":0.42,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"coherence":0.0,"attack":1.02,"decay":1.65,"sustain":0.87,"release":3.44,"cutoff":1577.0,"resonance":1.1,"lfoRate":0.4,"lfoAmount":90.0,"noiseType":"white","drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_infiniteCarRide_Midnight_Motorway":{"genre":"Techno","designRole":"tempo-locked moving chord","description":"Tempo-locked moving chord · Techno.","profile":"pulsepad","settings":{"genesisModFx":{"chorus":0,"phaser":0.1,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateBpm":132.0,"dbGateDepth":48.0,"dbGateDuty":65.0,"waveform":"sawtooth","waveformB":"square","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":55.0,"filterEnvAmount":8.0,"filterEnvAttack":0.15,"filterEnvDecay":0.45,"filterEnvSustain":0.3,"filterEnvRelease":0.7,"gLfo1Wave":"triangle","gLfo1Sync":"8","beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"coherence":0.0,"attack":0.43,"decay":0.94,"sustain":0.76,"release":1.71,"cutoff":1463.0,"resonance":3.5,"lfoRate":0.9,"lfoAmount":240.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":55.0,"deepDreamOrbit":false,"reverbMix":0.27,"reverbDecay":2.7,"delayMix":0.13,"delayTime":0.31,"delayFeedback":0.24,"presence":12.0,"arpTempo":132.0}},"atlas_infiniteCarRide_Rearview_Stars":{"genre":"Trance","designRole":"rising stereo saw pad","description":"Rising stereo saw pad · Trance.","profile":"trancepad","settings":{"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.38,"oscBDetune":9.0,"voiceSpread":38.0,"genesisMode":"stereo","filterEnvAmount":13.0,"filterEnvAttack":0.7,"filterEnvDecay":1.5,"filterEnvSustain":0.45,"filterEnvRelease":1.4,"filterKeyTrack":35.0,"coherence":0.0,"attack":0.8,"decay":1.33,"sustain":0.83,"release":2.79,"cutoff":2272.0,"resonance":1.5,"lfoRate":0.4,"lfoAmount":140.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":85.0,"deepDreamOrbit":false,"reverbMix":0.36,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.32,"delayFeedback":0.27,"presence":18.0}},"atlas_infiniteCarRide_No_Final_Exit":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.32,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":1.19,"decay":1.8,"sustain":0.7,"release":4.34,"cutoff":756.0,"resonance":2.8,"lfoAmount":140.0,"noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"reverbMix":0.5,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32,"presence":0.0}},"atlas_fallingInReverse_Gravity_Unlearned":{"genre":"Atmosphere","designRole":"shimmering additive cloud","description":"Shimmering additive cloud · Atmosphere.","profile":"spectral","settings":{"spectralEnabled":true,"spectralLevel":42.0,"spectralMorph":48.0,"spectralTilt":-20.0,"spectralStretch":9.0,"spectralDispersion":16.0,"spectralMotion":28.0,"spectralFocus":60.0,"genesisFx":{"low":0,"mid":0,"high":-1,"spread":0.12,"space":"bright"},"waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.24,"oscBDetune":4.0,"voiceSpread":0.0,"genesisWidth":60.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":1.72,"decay":1.8,"sustain":0.74,"release":4.51,"cutoff":2870.0,"resonance":1.2,"lfoRate":0.2,"lfoAmount":75.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":60.0,"reverbMix":0.5,"reverbDecay":6.2,"delayMix":0.18,"delayTime":0.61,"delayFeedback":0.31,"presence":0.0}},"atlas_fallingInReverse_Ceiling_Beneath_You":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sawtooth","waveFusion":22.0,"dreamMorphMotion":false,"subLevel":24.0,"oscBLevel":0.32,"oscBDetune":-7.0,"voiceSpread":15.0,"genesisMode":"stereo","genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"coherence":0.0,"decoherence":0.0,"attack":1.13,"decay":1.8,"sustain":0.7,"release":4.27,"cutoff":1064.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"drift":0.0,"stereoWidth":43.0,"reverbMix":0.5,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32,"presence":0.0}},"atlas_fallingInReverse_Without_a_Ground":{"genre":"Techno","designRole":"tempo-locked moving chord","description":"Tempo-locked moving chord · Techno.","profile":"pulsepad","settings":{"genesisModFx":{"chorus":0,"phaser":0.1,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateBpm":132.0,"dbGateDepth":48.0,"dbGateDuty":65.0,"waveform":"sawtooth","waveformB":"square","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.29,"oscBDetune":5.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":55.0,"filterEnvAmount":8.0,"filterEnvAttack":0.15,"filterEnvDecay":0.45,"filterEnvSustain":0.3,"filterEnvRelease":0.7,"gLfo1Wave":"triangle","gLfo1Sync":"8","beatTrackingMode":"natural","beatRate":0.5,"coherence":0.0,"decoherence":0.0,"attack":0.56,"decay":0.94,"sustain":0.76,"release":1.8,"cutoff":1174.0,"resonance":3.5,"lfoRate":0.9,"lfoAmount":240.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":55.0,"deepDreamOrbit":false,"reverbMix":0.29,"reverbDecay":2.7,"delayMix":0.13,"delayTime":0.31,"delayFeedback":0.24,"presence":12.0,"arpTempo":132.0}},"atlas_timeSkip_Displaced_Seconds":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","waveFusion":36.0,"subLevel":0.0,"oscBLevel":0.36,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"fmAmount":12.0,"fmRatio":2.3,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.68,"decay":1.18,"sustain":0.69,"release":3.01,"cutoff":2862.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.42,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"atlas_timeSkip_Forgotten_Minute":{"genre":"Witch House","designRole":"haunted detuned organ","description":"Haunted detuned organ · Witch House.","profile":"ritual","settings":{"genesisFx":{"low":0,"mid":0,"high":-4,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":16.0,"dbDriveMix":17.0,"dbDriveTone":1900.0,"waveform":"square","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":15.0,"oscBLevel":0.32,"oscBDetune":-13.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":70.0,"filterEnvAmount":-5.0,"filterEnvAttack":0.7,"filterEnvDecay":1.4,"filterEnvSustain":0.6,"filterEnvRelease":1.4,"coherence":0.0,"decoherence":0.0,"attack":0.59,"decay":1.33,"sustain":0.78,"release":3.03,"cutoff":1218.0,"resonance":2.6,"lfoRate":0.4,"lfoAmount":5.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":7.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.47,"reverbDecay":5.4,"delayMix":0.27,"delayTime":0.54,"delayFeedback":0.32,"presence":0.0}},"atlas_timeSkip_Unfinished_Hour":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.16,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.96,"decay":1.65,"sustain":0.68,"release":3.43,"cutoff":3201.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"presence":0.0}},"atlas_sensualExperience_Velvet_Gravity":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"waveform":"sine","waveformB":"triangle","subLevel":0.0,"oscBLevel":0.29,"voiceSpread":18.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"beatTrackingMode":"natural","beatRate":0.5,"coherence":18.0,"decoherence":0.0,"decay":1.72,"sustain":0.83,"release":3.96,"cutoff":1907.0,"resonance":1.4,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.55,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"presence":13.0}},"atlas_sensualExperience_Soft_Skin_of_Light":{"genre":"Cinematic Soundtrack","designRole":"wide synthetic string ensemble","description":"Wide synthetic string ensemble · Cinematic Soundtrack.","profile":"strings","settings":{"genesisModFx":{"chorus":0.18,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","waveFusion":18.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.44,"oscBDetune":12.0,"voiceSpread":29.0,"genesisMode":"stereo","genesisWidth":82.0,"filterEnvAmount":8.0,"filterEnvAttack":0.85,"filterEnvDecay":1.4,"filterEnvSustain":0.65,"filterEnvRelease":1.8,"filterKeyTrack":35.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmSustain":0.0,"coherence":0.0,"decoherence":0.0,"attack":1.0,"decay":1.65,"sustain":0.87,"release":3.42,"cutoff":1856.0,"resonance":1.1,"lfoRate":0.3,"lfoAmount":90.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":82.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.5,"delayMix":0.09,"delayTime":0.42,"delayFeedback":0.2,"presence":16.0}},"atlas_sensualExperience_Afterglow":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"triangle","waveformB":"sine","origin":"glass","waveFusion":43.0,"dreamMorphMotion":true,"subLevel":0.0,"oscBLevel":0.36,"oscBDetune":7.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.3,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"coherence":18.0,"decoherence":9.0,"attack":0.73,"decay":1.18,"sustain":0.69,"release":3.03,"cutoff":3062.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":false,"reverbMix":0.42,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}}},"leads":{"nightCaller":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"waveformB":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.34,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.12,"decay":0.84,"sustain":0.84,"release":1.65,"cutoff":2346.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":65.0,"deepDreamOrbit":false,"glideEnabled":true,"glideTime":0.09,"reverbMix":0.38,"reverbDecay":4.4,"delayMix":0.29,"delayTime":0.48,"delayFeedback":0.33,"masterVolume":0.15,"presence":0.0}},"veilSiren":{"genre":"Cinematic Soundtrack","designRole":"distant breath-like melodic voice","description":"Distant breath-like melodic voice · Cinematic Soundtrack.","profile":"flute","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"triangle","origin":"dream","waveFusion":20.0,"dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.23,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":48.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"attack":0.19,"decay":0.69,"sustain":0.77,"release":1.57,"filterType":"lowpass","cutoff":2509.0,"resonance":1.4,"lfoRate":4.3,"lfoAmount":2.0,"lfoDestination":"pitch","noiseAmount":7.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"reverbMix":0.41,"reverbDecay":4.8,"delayMix":0.17,"delayTime":0.49,"delayFeedback":0.28,"presence":8.0}},"phantomSignal":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"fmAmount":36.0,"fmRatio":2.9,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"coherence":0.0,"decay":0.52,"sustain":0.66,"release":0.57,"cutoff":5471.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"reverbMix":0.2,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"ritualNeedle":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","waveform":"square","waveformB":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.33,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"attack":0.02,"decay":0.38,"sustain":0.66,"release":0.4,"cutoff":3107.0,"resonance":3.2,"lfoRate":0.6,"lfoAmount":180.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"reverbMix":0.16,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"presence":10.0}},"mirrorWraith":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"waveform":"trapezoid","waveformB":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.34,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"attack":0.12,"decay":0.78,"sustain":0.81,"release":1.33,"filterType":"lowpass","cutoff":2051.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":65.0,"deepDreamOrbit":false,"glideTime":0.09,"reverbMix":0.39,"reverbDecay":4.4,"delayTime":0.48,"delayFeedback":0.33,"presence":0.0}},"hollowBroadcast":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.29,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":36.0,"fmRatio":2.8,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"decoherence":0.0,"attack":0.03,"decay":0.57,"sustain":0.67,"release":0.76,"filterType":"lowpass","cutoff":4970.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"witchlightArpeggio":{"genre":"Trance","designRole":"bright rhythmic pluck","description":"Bright rhythmic pluck · Trance.","profile":"pluck","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.3,"oscBDetune":8.0,"voiceSpread":22.0,"genesisMode":"stereo","genesisWidth":75.0,"filterEnvAmount":24.0,"filterEnvDecay":0.19,"filterEnvSustain":0.06,"filterEnvRelease":0.25,"filterKeyTrack":42.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decay":0.33,"sustain":0.15,"release":0.59,"cutoff":1713.0,"resonance":3.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":75.0,"reverbMix":0.26,"reverbDecay":3.2,"delayMix":0.24,"delayTime":0.33,"presence":14.0}},"obsidianThread":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","waveform":"square","waveformB":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.35,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"decoherence":0.0,"attack":0.04,"decay":0.49,"sustain":0.73,"release":0.71,"cutoff":2516.0,"resonance":3.2,"lfoRate":0.7,"lfoAmount":180.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"glideEnabled":false,"reverbMix":0.17,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"masterVolume":0.15,"presence":10.0}},"blackVeilReference":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.34,"oscBDetune":-9.0,"voiceSpread":24.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"attack":0.1,"decay":0.97,"sustain":0.84,"release":2.8,"cutoff":4100.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","noiseType":"white","drift":0.0,"stereoWidth":65.0,"deepDreamOrbit":false,"glideEnabled":true,"glideTime":0.09,"reverbMix":0.38,"reverbDecay":4.4,"delayMix":0.31,"delayTime":0.48,"delayFeedback":0.33,"masterVolume":0.15,"presence":0.0}},"blackVeilFocused":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":35.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","waveform":"square","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.35,"oscBDetune":5.0,"voiceSpread":5.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"attack":0.06,"decay":0.71,"sustain":0.74,"release":0.65,"cutoff":2500.0,"resonance":3.2,"lfoRate":0.7,"lfoAmount":180.0,"noiseType":"white","drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.17,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"masterVolume":0.15,"presence":10.0}},"atlas_lucidStates_Familiar_Stranger":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":36.0,"fmRatio":2.7,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.06,"decay":0.61,"sustain":0.71,"release":0.95,"cutoff":5061.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"atlas_cityscapes_Rooftop_Transmission":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.35,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.03,"decay":0.49,"sustain":0.72,"release":0.74,"cutoff":2922.0,"resonance":3.2,"lfoRate":0.8,"lfoAmount":180.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"glideEnabled":false,"reverbMix":0.17,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"presence":10.0}},"atlas_houseOfMemories_A_Voice_from_Upstairs":{"genre":"Cinematic Soundtrack","designRole":"distant breath-like melodic voice","description":"Distant breath-like melodic voice · Cinematic Soundtrack.","profile":"flute","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sine","origin":"dream","waveFusion":20.0,"subLevel":0.0,"oscBLevel":0.23,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":48.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.21,"decay":0.67,"sustain":0.77,"release":1.62,"cutoff":2412.0,"resonance":1.4,"lfoRate":4.6,"lfoAmount":2.0,"lfoDestination":"pitch","noiseType":"air","noiseAmount":7.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.39,"reverbDecay":4.8,"delayMix":0.17,"delayTime":0.49,"delayFeedback":0.28,"presence":8.0}},"atlas_neverEndingFields_Distant_Shepherd":{"genre":"Cinematic Soundtrack","designRole":"distant breath-like melodic voice","description":"Distant breath-like melodic voice · Cinematic Soundtrack.","profile":"flute","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","waveFusion":20.0,"subLevel":0.0,"oscBLevel":0.23,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":48.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.21,"decay":0.67,"sustain":0.77,"release":1.53,"cutoff":2351.0,"resonance":1.4,"lfoRate":4.2,"lfoAmount":2.0,"lfoDestination":"pitch","noiseAmount":7.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.39,"reverbDecay":4.8,"delayMix":0.17,"delayTime":0.49,"delayFeedback":0.28,"presence":8.0}},"atlas_castlesAndPonds_Keeper_of_the_Gate":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.34,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.09,"decay":0.74,"sustain":0.82,"release":1.49,"cutoff":2343.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":65.0,"deepDreamOrbit":false,"glideTime":0.09,"reverbMix":0.35,"reverbDecay":4.4,"delayMix":0.29,"delayTime":0.48,"delayFeedback":0.33,"presence":0.0}},"atlas_dreamMountainPeaks_Skyline_Call":{"genre":"Trance","designRole":"bright anthem lead","description":"Bright anthem lead · Trance.","profile":"supersaw","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.46,"oscBDetune":11.0,"voiceSpread":42.0,"genesisMode":"stereo","genesisWidth":83.0,"filterEnvAmount":7.0,"filterEnvAttack":0.035,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterKeyTrack":30.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.1,"decay":0.59,"sustain":0.81,"release":1.19,"cutoff":4132.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":83.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.26,"reverbDecay":3.5,"delayMix":0.28,"delayTime":0.34,"delayFeedback":0.31,"presence":16.0}},"atlas_secretSparkleCaverns_Light_Through_Quartz":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"fmAmount":36.0,"fmRatio":2.5,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"coherence":0.0,"attack":0.04,"decay":0.61,"sustain":0.69,"release":0.88,"cutoff":5234.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"atlas_mirrorWalking_Reverse_Doppelg_nger":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"waveform":"trapezoid","waveformB":"sawtooth","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":0.0,"oscBLevel":0.34,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.09,"decay":0.74,"sustain":0.82,"release":1.38,"cutoff":2538.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":65.0,"deepDreamOrbit":false,"glideTime":0.09,"reverbMix":0.35,"reverbDecay":4.4,"delayMix":0.29,"delayFeedback":0.33,"presence":0.0}},"atlas_cozyDreams_Humming_on_the_Sofa":{"genre":"Cinematic Soundtrack","designRole":"distant breath-like melodic voice","description":"Distant breath-like melodic voice · Cinematic Soundtrack.","profile":"flute","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"dream","waveFusion":20.0,"subLevel":0.0,"oscBLevel":0.23,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":48.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.21,"decay":0.67,"sustain":0.77,"release":1.51,"cutoff":2388.0,"resonance":1.4,"lfoRate":4.5,"lfoAmount":2.0,"lfoDestination":"pitch","drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"reverbMix":0.39,"reverbDecay":4.8,"delayMix":0.17,"delayTime":0.49,"delayFeedback":0.28,"presence":8.0}},"atlas_infiniteCarRide_Radio_in_the_Distance":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","waveformB":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.35,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.04,"decay":0.49,"sustain":0.72,"release":0.73,"cutoff":2261.0,"resonance":3.2,"lfoRate":0.6,"lfoAmount":180.0,"noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"glideEnabled":false,"reverbMix":0.17,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"presence":10.0}},"atlas_fallingInReverse_Reverse_Lift":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"fmAmount":36.0,"fmRatio":2.9,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.08,"decay":0.61,"sustain":0.7,"release":1.1,"cutoff":5394.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"lfoDestination":"filter","noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"atlas_timeSkip_Yesterday_Tomorrow":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":36.0,"fmRatio":2.9,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"attack":0.03,"decay":0.61,"sustain":0.69,"release":0.95,"cutoff":5406.0,"resonance":1.4,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"presence":12.0}},"atlas_sensualExperience_Close_Enough_to_Hear":{"genre":"Cinematic Soundtrack","designRole":"distant breath-like melodic voice","description":"Distant breath-like melodic voice · Cinematic Soundtrack.","profile":"flute","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","waveFusion":20.0,"subLevel":0.0,"oscBLevel":0.23,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":45.0,"filterKeyTrack":48.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.2,"decay":0.67,"sustain":0.77,"release":1.57,"cutoff":2444.0,"resonance":1.4,"lfoRate":4.5,"lfoAmount":2.0,"lfoDestination":"pitch","noiseAmount":7.0,"drift":0.0,"stereoWidth":45.0,"deepDreamOrbit":false,"glideEnabled":false,"glideTime":0.12,"reverbMix":0.39,"reverbDecay":4.8,"delayMix":0.17,"delayTime":0.49,"delayFeedback":0.28,"presence":8.0}}},"bass":{"witchHouseSub":{"genre":"Witch House","designRole":"dark thick detuned low end","description":"Dark thick detuned low end · Witch House.","profile":"witchbass","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":26.0,"dbDriveMix":24.0,"dbDriveTone":1500.0,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.26,"oscBDetune":-8.0,"voiceSpread":5.0,"genesisWidth":17.0,"filterEnvAmount":6.0,"filterEnvAttack":0.08,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterEnvRelease":0.35,"decay":0.46,"resonance":2.1,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":17.0,"reverbMix":0.12,"reverbDecay":2.8,"delayMix":0.11,"delayTime":0.53,"delayFeedback":0.28,"masterVolume":0.15,"presence":0.0}},"pressureSwell172":{"genre":"Drum & Bass","designRole":"detuned reese bass","description":"Detuned reese bass · Drum & Bass.","profile":"reese","settings":{"genesisFx":{"low":-2,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":33.0,"dbDriveMix":31.0,"dbDriveTone":2400.0,"waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBLevel":0.51,"oscBDetune":17.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.55,"filterEnvDecay":0.48,"filterEnvSustain":0.45,"filterEnvRelease":0.3,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatTempo":120.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.38,"decay":0.47,"sustain":0.81,"release":0.85,"cutoff":1104.0,"resonance":2.2,"lfoRate":0.5,"lfoAmount":270.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"reverbMix":0.07,"reverbDecay":1.8,"delayFeedback":0.18,"masterVolume":0.15,"presence":0.0,"arpTempo":172.0}},"graveWobble":{"genre":"Drum & Bass","designRole":"rapid filter-modulated roller","description":"Rapid filter-modulated roller · Drum & Bass.","profile":"roller","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":32.0,"dbDriveMix":30.0,"dbDriveTone":2800.0,"waveform":"sawtooth","waveformB":"square","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":12.0,"filterEnvAmount":14.0,"filterEnvAttack":0.025,"filterEnvDecay":0.26,"filterEnvSustain":0.45,"filterEnvRelease":0.23,"gLfo1Wave":"triangle","beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decay":0.32,"sustain":0.72,"release":0.31,"cutoff":727.0,"resonance":3.0,"lfoRate":2.2,"lfoAmount":540.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":12.0,"reverbMix":0.08,"reverbDecay":1.7,"delayTime":0.17,"delayFeedback":0.18,"masterVolume":0.15,"presence":0.0,"arpTempo":174.0}},"ironFistBass":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":48.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbDriveCharacter":"valve","dbGateBpm":128.0,"dbGateDepth":55.0,"dbGateDuty":58.0,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.26,"oscBDetune":3.0,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmRelease":0.3,"decay":0.23,"sustain":0.62,"release":0.22,"cutoff":1032.0,"resonance":2.6,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":10.0,"reverbMix":0.08,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"masterVolume":0.15,"presence":0.0,"arpTempo":128.0}},"corruptedCircuit":{"genre":"Techno","designRole":"resonant acid bass","description":"Resonant acid bass · Techno.","profile":"acid","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":24.0,"dbDriveMix":26.0,"dbDriveTone":3200.0,"dbSHEnabled":true,"dbSHRate":3.0,"dbSHDepth":12.0,"waveform":"sawtooth","waveformB":"square","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subWaveform":"sine","subLevel":13.0,"oscBLevel":0.18,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":5.0,"filterEnvAmount":28.0,"filterEnvDecay":0.2,"filterEnvSustain":0.05,"filterEnvRelease":0.16,"filterKeyTrack":30.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"decay":0.27,"sustain":0.48,"release":0.23,"cutoff":990.0,"resonance":8.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":5.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.16,"delayTime":0.23,"delayFeedback":0.25,"presence":0.0,"arpTempo":132.0}},"velvetUndertow":{"genre":"Witch House","designRole":"dark thick detuned low end","description":"Dark thick detuned low end · Witch House.","profile":"witchbass","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbDriveAmount":26.0,"dbDriveMix":24.0,"dbDriveTone":1500.0,"waveform":"sine","waveformB":"triangle","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":49.0,"oscBLevel":0.28,"oscBDetune":-8.0,"voiceSpread":5.0,"genesisWidth":17.0,"filterEnvAmount":6.0,"filterEnvAttack":0.08,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterEnvRelease":0.35,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"decay":0.5,"sustain":0.8,"release":0.69,"cutoff":510.0,"resonance":2.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":17.0,"reverbMix":0.12,"reverbDecay":2.8,"delayMix":0.11,"delayTime":0.53,"delayFeedback":0.28,"presence":0.0}},"dreamDataBass":{"genre":"Trance","designRole":"tight offbeat bass","description":"Tight offbeat bass · Trance.","profile":"offbeat","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sawtooth","waveformB":"triangle","origin":"pure","waveFusion":38.0,"waveFusionCurve":"linear","dreamMorphMotion":false,"subLevel":36.0,"oscBLevel":0.12,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":10.0,"filterEnvAmount":14.0,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.16,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.02,"decay":0.33,"sustain":0.44,"release":0.53,"cutoff":1333.0,"resonance":1.7,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":10.0,"reverbMix":0.12,"reverbDecay":1.8,"delayMix":0.06,"delayTime":0.26,"delayFeedback":0.18,"presence":0.0,"arpTempo":138.0}},"nightstepRoller":{"genre":"Drum & Bass","designRole":"rapid filter-modulated roller","description":"Rapid filter-modulated roller · Drum & Bass.","profile":"roller","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":32.0,"dbDriveMix":30.0,"dbDriveTone":2800.0,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBLevel":0.34,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":12.0,"filterEnvAmount":14.0,"filterEnvAttack":0.025,"filterEnvDecay":0.26,"filterEnvSustain":0.45,"filterEnvRelease":0.23,"gLfo1Wave":"triangle","gLfo1Sync":"16","beatTrackingMode":"natural","beatTempo":120.0,"beatDivision":1,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.02,"decay":0.28,"sustain":0.7,"release":0.25,"cutoff":940.0,"resonance":3.0,"lfoRate":2.1,"lfoAmount":310.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":12.0,"reverbMix":0.07,"reverbDecay":1.7,"delayMix":0.08,"delayTime":0.17,"delayFeedback":0.18,"presence":0.0,"arpTempo":174.0}},"atlas_lucidStates_Soft_Lucidity":{"genre":"Hip Hop","designRole":"clean deep rounded sub","description":"Clean deep rounded sub · Hip Hop.","profile":"sub","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"pure","waveFusion":0.0,"subLevel":52.0,"oscBLevel":0.14,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":0.0,"filterKeyTrack":18.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.34,"sustain":0.74,"release":0.32,"cutoff":623.0,"resonance":1.0,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":0.0,"reverbMix":0.04,"reverbDecay":1.2,"delayMix":0.0,"delayTime":0.35,"delayFeedback":0.22,"presence":0.0}},"atlas_cityscapes_Underground_Current":{"genre":"Techno","designRole":"resonant acid bass","description":"Resonant acid bass · Techno.","profile":"acid","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":24.0,"dbDriveMix":26.0,"dbDriveTone":3200.0,"origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":13.0,"oscBLevel":0.15,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":5.0,"filterEnvAmount":28.0,"filterEnvDecay":0.2,"filterEnvSustain":0.05,"filterEnvRelease":0.16,"filterKeyTrack":30.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.01,"decay":0.26,"sustain":0.48,"release":0.23,"cutoff":477.0,"resonance":8.0,"lfoRate":2.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":5.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.16,"delayTime":0.23,"delayFeedback":0.25,"presence":0.0,"arpTempo":132.0}},"atlas_houseOfMemories_Floorboard_Heartbeat":{"genre":"Hip Hop","designRole":"pitch-dropping sustained 808-style bass","description":"Pitch-dropping sustained 808-style bass · Hip Hop.","profile":"808","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":20.0,"dbDriveMix":17.0,"dbDriveTone":1500.0,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12.0,"dbPitchEnvDecay":0.12,"origin":"pure","waveFusion":0.0,"subLevel":42.0,"oscBLevel":0.14,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":0.0,"filterKeyTrack":18.0,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.02,"decay":0.74,"sustain":0.55,"release":0.46,"cutoff":640.0,"resonance":1.1,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":0.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.05,"reverbDecay":1.3,"delayTime":0.35,"delayFeedback":0.22,"presence":0.0}},"atlas_neverEndingFields_Roots_Beneath_Earth":{"genre":"Hip Hop","designRole":"clean deep rounded sub","description":"Clean deep rounded sub · Hip Hop.","profile":"sub","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"pure","waveFusion":0.0,"subLevel":52.0,"oscBLevel":0.14,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":0.0,"filterKeyTrack":18.0,"fmAmount":0.0,"coherence":0.0,"attack":0.02,"decay":0.39,"sustain":0.79,"release":0.39,"cutoff":540.0,"resonance":1.0,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":0.0,"reverbMix":0.04,"reverbDecay":1.2,"delayTime":0.35,"delayFeedback":0.22,"presence":0.0}},"atlas_castlesAndPonds_Moat_Below":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.34,"oscBOctave":-1.0,"oscBDetune":-5.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"fmAmount":0.0,"coherence":0.0,"attack":1.15,"decay":1.58,"sustain":0.8,"release":3.09,"cutoff":745.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.44,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"presence":0.0}},"atlas_dreamMountainPeaks_Bedrock_Resonance":{"genre":"Drum & Bass","designRole":"detuned reese bass","description":"Detuned reese bass · Drum & Bass.","profile":"reese","settings":{"genesisFx":{"low":-2,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":33.0,"dbDriveMix":31.0,"dbDriveTone":2400.0,"waveform":"sawtooth","waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBLevel":0.49,"oscBDetune":17.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.12,"filterEnvDecay":0.48,"filterEnvSustain":0.45,"filterEnvRelease":0.3,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"coherence":0.0,"attack":0.05,"decay":0.48,"release":0.6,"cutoff":924.0,"lfoAmount":270.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.06,"delayTime":0.22,"delayFeedback":0.18,"presence":0.0,"arpTempo":174.0}},"atlas_secretSparkleCaverns_Crystal_Foundation":{"genre":"Trance","designRole":"tight offbeat bass","description":"Tight offbeat bass · Trance.","profile":"offbeat","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":36.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":10.0,"filterEnvAmount":14.0,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.16,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"attack":0.02,"decay":0.31,"sustain":0.45,"release":0.28,"cutoff":960.0,"resonance":1.7,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":1.8,"delayMix":0.06,"delayTime":0.26,"delayFeedback":0.18,"presence":0.0,"arpTempo":138.0}},"atlas_mirrorWalking_Behind_the_Mirror":{"genre":"Witch House","designRole":"dark thick detuned low end","description":"Dark thick detuned low end · Witch House.","profile":"witchbass","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":26.0,"dbDriveMix":24.0,"dbDriveTone":1500.0,"waveform":"triangle","waveformB":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":56.0,"oscBLevel":0.27,"oscBDetune":-8.0,"voiceSpread":5.0,"genesisWidth":17.0,"filterEnvAmount":6.0,"filterEnvAttack":0.08,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterEnvRelease":0.35,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.03,"decay":0.49,"sustain":0.78,"release":0.66,"cutoff":763.0,"resonance":2.1,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":17.0,"reverbMix":0.13,"reverbDecay":2.8,"delayMix":0.11,"delayTime":0.53,"delayFeedback":0.28,"presence":0.0}},"atlas_cozyDreams_Fireside_Low_Note":{"genre":"Hip Hop","designRole":"clean deep rounded sub","description":"Clean deep rounded sub · Hip Hop.","profile":"sub","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"origin":"pure","waveFusion":0.0,"subLevel":52.0,"oscBLevel":0.14,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":0.0,"filterKeyTrack":18.0,"fmAmount":0.0,"coherence":0.0,"attack":0.02,"decay":0.38,"sustain":0.76,"release":0.37,"cutoff":553.0,"resonance":1.0,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":0.0,"reverbMix":0.04,"reverbDecay":1.2,"delayTime":0.35,"delayFeedback":0.22,"presence":0.0}},"atlas_infiniteCarRide_Engine_at_Idle":{"genre":"Drum & Bass","designRole":"rapid filter-modulated roller","description":"Rapid filter-modulated roller · Drum & Bass.","profile":"roller","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":32.0,"dbDriveMix":30.0,"dbDriveTone":2800.0,"waveformB":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBLevel":0.32,"voiceSpread":0.0,"genesisWidth":12.0,"filterEnvAmount":14.0,"filterEnvAttack":0.025,"filterEnvDecay":0.26,"filterEnvSustain":0.45,"filterEnvRelease":0.23,"gLfo1Wave":"triangle","gLfo1Sync":"8","fmAmount":0.0,"coherence":0.0,"attack":0.02,"decay":0.3,"sustain":0.71,"release":0.28,"cutoff":737.0,"resonance":3.0,"lfoRate":2.2,"lfoAmount":440.0,"noiseType":"white","drift":0.0,"stereoWidth":12.0,"reverbMix":0.08,"reverbDecay":1.7,"delayMix":0.08,"delayTime":0.17,"delayFeedback":0.18,"presence":0.0,"arpTempo":174.0}},"atlas_fallingInReverse_Negative_Mass":{"genre":"Drum & Bass","designRole":"detuned reese bass","description":"Detuned reese bass · Drum & Bass.","profile":"reese","settings":{"genesisFx":{"low":-2,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":33.0,"dbDriveMix":31.0,"dbDriveTone":2400.0,"waveform":"sawtooth","waveformB":"sawtooth","origin":"pure","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":40.0,"oscBLevel":0.49,"oscBDetune":17.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.12,"filterEnvDecay":0.48,"filterEnvSustain":0.45,"filterEnvRelease":0.3,"filterKeyTrack":25.0,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.06,"decay":0.46,"sustain":0.81,"release":0.55,"cutoff":821.0,"lfoRate":0.4,"lfoAmount":270.0,"noiseType":"white","drift":0.0,"stereoWidth":35.0,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.06,"delayTime":0.22,"delayFeedback":0.18,"presence":0.0,"arpTempo":174.0}},"atlas_timeSkip_Temporal_Anchor":{"genre":"Techno","designRole":"resonant acid bass","description":"Resonant acid bass · Techno.","profile":"acid","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":24.0,"dbDriveMix":26.0,"dbDriveTone":3200.0,"waveformB":"square","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":13.0,"oscBLevel":0.15,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":5.0,"filterEnvAmount":28.0,"filterEnvDecay":0.2,"filterEnvSustain":0.05,"filterEnvRelease":0.16,"filterKeyTrack":30.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"decay":0.25,"sustain":0.46,"release":0.23,"cutoff":579.0,"resonance":8.0,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":5.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.16,"delayTime":0.23,"delayFeedback":0.25,"presence":0.0,"arpTempo":132.0}},"atlas_sensualExperience_Gentle_Pulse":{"genre":"Hip Hop","designRole":"pitch-dropping sustained 808-style bass","description":"Pitch-dropping sustained 808-style bass · Hip Hop.","profile":"808","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":20.0,"dbDriveMix":17.0,"dbDriveTone":1500.0,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12.0,"dbPitchEnvDecay":0.12,"origin":"pure","waveFusion":0.0,"subLevel":42.0,"oscBLevel":0.14,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":0.0,"filterKeyTrack":18.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.8,"sustain":0.6,"release":0.49,"cutoff":717.0,"resonance":1.1,"lfoRate":2.0,"noiseType":"white","drift":0.0,"stereoWidth":0.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.05,"reverbDecay":1.3,"delayMix":0.0,"delayTime":0.35,"delayFeedback":0.22,"presence":0.0}}},"choir":{"dreamChoir":{"genre":"Cinematic Soundtrack","designRole":"human choir atmosphere","description":"Human choir atmosphere · Cinematic Soundtrack.","profile":"choir","settings":{"deepDreamOrbit":true,"reverbMix":0.39,"reverbDecay":5.6,"delayMix":0.13,"delayTime":0.53,"delayFeedback":0.27,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"}}}},"textures":{"steelDrag":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":170.0,"dbRingDepth":46.0,"dbDriveEnabled":true,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.28,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"attack":0.22,"decay":0.78,"sustain":0.63,"release":0.95,"filterType":"lowpass","cutoff":2084.0,"resonance":2.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseAmount":6.0,"drift":0.0,"stereoWidth":38.0,"deepDreamOrbit":false,"reverbMix":0.28,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"ironKnock":{"genre":"Industrial","designRole":"formant-like machine growl","description":"Formant-like machine growl · Industrial.","profile":"growl","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":47.0,"dbDriveTone":2600.0,"dbDriveCharacter":"fold","waveform":"sawtooth","waveformB":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":25.0,"oscBLevel":0.35,"oscBDetune":5.0,"voiceSpread":0.0,"genesisWidth":30.0,"filterEnvAmount":9.0,"filterEnvAttack":0.17,"filterEnvDecay":0.8,"filterEnvSustain":0.5,"filterEnvRelease":0.35,"gLfo1Wave":"triangle","fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmRelease":0.3,"attack":0.08,"decay":0.61,"sustain":0.58,"release":0.5,"cutoff":1110.0,"resonance":5.3,"lfoRate":1.3,"lfoAmount":350.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":30.0,"reverbMix":0.21,"reverbDecay":2.8,"delayMix":0.1,"delayTime":0.28,"delayFeedback":0.23,"presence":0.0}},"hollowFootfall":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.32,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmRelease":0.3,"attack":1.15,"decay":1.52,"sustain":0.68,"release":2.99,"cutoff":779.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.49,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"presence":0.0}},"wallScratches":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":83.0,"dbRingDepth":25.0,"waveform":"triangle","waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.24,"oscBDetune":-4.0,"voiceSpread":0.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"attack":0.67,"decay":1.33,"sustain":0.59,"release":2.17,"filterType":"lowpass","cutoff":1311.0,"resonance":2.1,"lfoRate":0.3,"lfoAmount":210.0,"noiseType":"machine","noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.34,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"abandonedVent":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveFusion":28.0,"oscBLevel":0.12,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"attack":1.42,"decay":1.71,"sustain":0.62,"release":3.43,"filterType":"lowpass","cutoff":1685.0,"resonance":1.5,"lfoAmount":160.0,"noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.52,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"presence":0.0}},"deadChannel":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbSHEnabled":true,"dbSHRate":4.5,"dbSHDepth":19.0,"dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"waveformB":"sine","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"decoherence":0.0,"attack":0.04,"decay":0.49,"sustain":0.57,"release":0.59,"filterType":"lowpass","cutoff":2600.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseAmount":0.0,"drift":0.0,"stereoWidth":24.0,"reverbMix":0.15,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"factoryCorridor":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":72.0,"dbRingDepth":25.0,"waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":-4.0,"voiceSpread":0.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"beatTrackingMode":"natural","beatRate":0.5,"fmAmount":0.0,"fmRatio":3.5,"fmAttack":0.01,"fmDecay":0.8,"fmSustain":0.0,"fmRelease":0.3,"coherence":0.0,"attack":0.81,"decay":1.43,"sustain":0.66,"release":2.81,"filterType":"lowpass","cutoff":1193.0,"resonance":2.1,"lfoAmount":210.0,"noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"deepDreamOrbit":false,"reverbMix":0.39,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"presence":0.0}},"shatteredMirror":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.17,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmRelease":0.3,"coherence":0.0,"attack":0.74,"decay":1.4,"sustain":0.52,"release":2.74,"filterType":"lowpass","cutoff":3335.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.47,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"atlas_lucidStates_Beyond_the_Window":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"origin":"cosmic","waveFusion":12.0,"oscBLevel":0.13,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.95,"decay":1.52,"sustain":0.66,"release":3.4,"filterType":"lowpass","cutoff":3135.0,"resonance":1.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.46,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"atlas_cityscapes_Ventilation_Shaft":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":75.0,"dbRingDepth":25.0,"waveform":"triangle","waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":-4.0,"voiceSpread":0.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.75,"decay":1.37,"sustain":0.66,"release":2.52,"filterType":"lowpass","cutoff":1183.0,"resonance":2.1,"lfoRate":0.2,"lfoAmount":210.0,"noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"deepDreamOrbit":false,"reverbMix":0.38,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"atlas_houseOfMemories_Wallpaper_Hiss":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","origin":"dream","waveFusion":28.0,"oscBLevel":0.13,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"coherence":0.0,"attack":1.26,"decay":1.67,"sustain":0.58,"release":3.24,"filterType":"lowpass","cutoff":1889.0,"resonance":1.5,"lfoAmount":160.0,"noiseType":"air","noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.51,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"masterVolume":0.12,"presence":0.0}},"atlas_neverEndingFields_Grasswind":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveFusion":28.0,"oscBLevel":0.13,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"coherence":0.0,"attack":1.44,"decay":1.6,"sustain":0.62,"release":3.38,"filterType":"lowpass","cutoff":1744.0,"resonance":1.5,"lfoRate":0.2,"lfoAmount":160.0,"noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.5,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"masterVolume":0.12,"presence":0.0}},"atlas_castlesAndPonds_Stone_Hall_Drips":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":192.0,"dbRingDepth":46.0,"dbDriveEnabled":true,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"waveform":"triangle","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.26,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"coherence":0.0,"attack":0.12,"decay":0.62,"sustain":0.56,"release":1.08,"filterType":"bandpass","cutoff":780.0,"resonance":1.5,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"drift":0.0,"stereoWidth":38.0,"deepDreamOrbit":false,"reverbMix":0.29,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"atlas_dreamMountainPeaks_Glacial_Draft":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveformB":"triangle","origin":"dream","waveFusion":28.0,"oscBLevel":0.13,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"coherence":0.0,"attack":1.42,"decay":1.6,"sustain":0.62,"release":3.43,"filterType":"lowpass","cutoff":1663.0,"resonance":1.5,"lfoRate":0.2,"lfoAmount":160.0,"noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.51,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"masterVolume":0.12,"presence":0.0}},"atlas_secretSparkleCaverns_Selenite_Scratches":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":33.0,"oscBLevel":0.13,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"fmAmount":11.0,"fmRatio":2.8,"fmAttack":0.02,"fmSustain":0.22,"fmRelease":0.45,"coherence":12.0,"attack":0.8,"decay":1.52,"sustain":0.58,"release":2.93,"filterType":"lowpass","cutoff":3692.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"atlas_mirrorWalking_Cracked_Looking_Glass":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbSHEnabled":true,"dbSHRate":4.5,"dbSHDepth":19.0,"dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"waveform":"square","waveformB":"sine","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"attack":0.03,"decay":0.53,"sustain":0.5,"release":0.66,"filterType":"lowpass","cutoff":2378.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":24.0,"deepDreamOrbit":false,"reverbMix":0.18,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"atlas_cozyDreams_Soft_Quilt_Air":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"origin":"dream","waveFusion":28.0,"oscBLevel":0.13,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"coherence":0.0,"attack":1.43,"decay":1.6,"sustain":0.61,"release":3.45,"cutoff":1768.0,"resonance":1.5,"lfoAmount":160.0,"noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.49,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"masterVolume":0.12,"presence":0.0}},"atlas_infiniteCarRide_Road_Noise":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":100.0,"dbRingDepth":25.0,"waveform":"triangle","waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":-4.0,"voiceSpread":0.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"fmAmount":0.0,"coherence":0.0,"attack":0.79,"decay":1.37,"sustain":0.67,"release":2.66,"filterType":"bandpass","cutoff":609.0,"resonance":1.5,"lfoRate":0.3,"lfoAmount":210.0,"noiseType":"machine","noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"deepDreamOrbit":false,"reverbMix":0.35,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"atlas_fallingInReverse_Air_Without_Floor":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","origin":"cosmic","waveFusion":12.0,"oscBLevel":0.13,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":70.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":1.0,"decay":1.52,"sustain":0.68,"release":3.36,"filterType":"lowpass","cutoff":3282.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.46,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"atlas_timeSkip_Tape_Jump":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbSHEnabled":true,"dbSHRate":4.5,"dbSHDepth":19.0,"dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"waveformB":"sine","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"fmAmount":0.0,"fmRatio":3.5,"coherence":0.0,"decoherence":0.0,"decay":0.41,"sustain":0.49,"release":0.34,"filterType":"lowpass","cutoff":2391.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":24.0,"deepDreamOrbit":false,"reverbMix":0.18,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"atlas_sensualExperience_Quiet_Breathing":{"genre":"Atmosphere","designRole":"breathing non-percussive air","description":"Breathing non-percussive air · Atmosphere.","profile":"air","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveFusion":28.0,"oscBLevel":0.13,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":65.0,"fmAmount":0.0,"coherence":0.0,"decoherence":0.0,"attack":1.35,"decay":1.6,"sustain":0.61,"release":3.33,"filterType":"lowpass","cutoff":1535.0,"resonance":1.5,"lfoRate":0.2,"lfoAmount":160.0,"noiseAmount":20.0,"drift":0.0,"stereoWidth":65.0,"reverbMix":0.48,"reverbDecay":5.6,"delayMix":0.14,"delayTime":0.61,"delayFeedback":0.24,"masterVolume":0.12,"presence":0.0}}},"arpeggiator":{"atlas_lucidStates_Dream_Sequence":{"genre":"Trance","designRole":"sixteenth-note luminous sequence","description":"Sixteenth-note luminous sequence · Trance.","profile":"arp_trance","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.31,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":58.0,"filterEnvAmount":21.0,"filterEnvDecay":0.16,"filterEnvSustain":0.12,"filterEnvRelease":0.16,"filterKeyTrack":35.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.01,"decay":0.27,"sustain":0.29,"release":0.29,"cutoff":2275.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":58.0,"deepDreamOrbit":false,"reverbMix":0.24,"reverbDecay":3.2,"delayMix":0.26,"delayFeedback":0.29,"presence":0.0,"arpRate":3.0,"arpGate":0.62,"arpTempo":138.0}},"atlas_cityscapes_Crosswalk_at_Infinity":{"genre":"Techno","designRole":"tight mechanical sequence","description":"Tight mechanical sequence · Techno.","profile":"arp_techno","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":22.0,"dbDriveMix":21.0,"dbDriveTone":2400.0,"waveformB":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.22,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":15.0,"filterEnvAmount":20.0,"filterEnvDecay":0.13,"filterEnvSustain":0.18,"filterEnvRelease":0.12,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"decoherence":0.0,"decay":0.18,"sustain":0.34,"release":0.17,"cutoff":1316.0,"resonance":5.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":15.0,"deepDreamOrbit":false,"reverbMix":0.15,"reverbDecay":2.0,"delayMix":0.17,"delayTime":0.34,"delayFeedback":0.25,"presence":0.0,"arpMode":"up","arpGate":0.56,"arpTempo":132.0}},"atlas_houseOfMemories_Staircase_Repetition":{"genre":"Hip Hop","designRole":"lazy repeating melodic fragments","description":"Lazy repeating melodic fragments · Hip Hop.","profile":"arp_memory","settings":{"genesisModFx":{"chorus":0.09,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":18.0,"oscBLevel":0.29,"oscBDetune":3.0,"voiceSpread":0.0,"genesisWidth":35.0,"filterEnvAmount":8.0,"filterEnvAttack":0.02,"filterEnvSustain":0.1,"filterEnvRelease":0.3,"filterKeyTrack":35.0,"fmRatio":2.5,"fmAttack":0.02,"fmDecay":0.3,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.47,"sustain":0.21,"release":0.52,"cutoff":2211.0,"resonance":1.5,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.25,"reverbDecay":3.3,"delayMix":0.16,"delayTime":0.49,"delayFeedback":0.26,"presence":0.0,"arpRate":2.0,"arpMode":"updown","arpGate":0.78,"arpTempo":92.0}},"atlas_neverEndingFields_Fireflies_by_the_Road":{"genre":"Cinematic Soundtrack","designRole":"sparse glimmering dream pattern","description":"Sparse glimmering dream pattern · Cinematic Soundtrack.","profile":"arp_cinema","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":40.0,"filterKeyTrack":30.0,"fmAmount":17.0,"fmRatio":3.5,"fmAttack":0.02,"fmDecay":0.5,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.57,"sustain":0.12,"release":0.69,"cutoff":4092.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":40.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.8,"delayMix":0.22,"delayTime":0.59,"delayFeedback":0.29,"presence":0.0,"arpMode":"down","arpGate":0.82,"arpTempo":76.0}},"atlas_castlesAndPonds_Court_of_Lanterns":{"genre":"Cinematic Soundtrack","designRole":"sparse glimmering dream pattern","description":"Sparse glimmering dream pattern · Cinematic Soundtrack.","profile":"arp_cinema","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":40.0,"filterKeyTrack":30.0,"fmAmount":17.0,"fmRatio":3.7,"fmAttack":0.02,"fmDecay":0.5,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.59,"sustain":0.12,"release":0.67,"cutoff":4225.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":40.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.8,"delayMix":0.22,"delayTime":0.59,"delayFeedback":0.29,"presence":0.0,"arpMode":"up","arpGate":0.82,"arpTempo":76.0}},"atlas_dreamMountainPeaks_Cloudstep_Ascension":{"genre":"Trance","designRole":"sixteenth-note luminous sequence","description":"Sixteenth-note luminous sequence · Trance.","profile":"arp_trance","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveform":"sawtooth","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.31,"oscBDetune":6.0,"voiceSpread":12.0,"genesisMode":"stereo","genesisWidth":58.0,"filterEnvAmount":21.0,"filterEnvDecay":0.16,"filterEnvSustain":0.12,"filterEnvRelease":0.16,"filterKeyTrack":35.0,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"decay":0.28,"sustain":0.29,"release":0.36,"cutoff":2313.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":58.0,"deepDreamOrbit":false,"reverbMix":0.24,"reverbDecay":3.2,"delayMix":0.26,"delayTime":0.33,"delayFeedback":0.29,"presence":0.0,"arpRate":3.0,"arpMode":"asPlayed","arpGate":0.62,"arpTempo":138.0}},"atlas_secretSparkleCaverns_Crystal_Rain_Sequence":{"genre":"Cinematic Soundtrack","designRole":"sparse glimmering dream pattern","description":"Sparse glimmering dream pattern · Cinematic Soundtrack.","profile":"arp_cinema","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBSemitone":12.0,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":40.0,"filterKeyTrack":30.0,"fmAmount":17.0,"fmRatio":3.3,"fmAttack":0.02,"fmDecay":0.5,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.55,"sustain":0.11,"release":0.63,"cutoff":4117.0,"resonance":1.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":40.0,"deepDreamOrbit":false,"reverbMix":0.4,"reverbDecay":4.8,"delayMix":0.22,"delayTime":0.59,"delayFeedback":0.29,"presence":0.0,"arpRate":2.0,"arpMode":"asPlayed","arpGate":0.82,"arpTempo":76.0}},"atlas_mirrorWalking_Double_Exposure":{"genre":"Witch House","designRole":"shadowy half-time motif","description":"Shadowy half-time motif · Witch House.","profile":"arp_witch","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"square","waveformB":"triangle","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.27,"oscBDetune":-7.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":48.0,"filterEnvAmount":9.0,"filterEnvAttack":0.045,"filterEnvRelease":0.3,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.42,"sustain":0.35,"release":0.55,"cutoff":1801.0,"resonance":2.8,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":48.0,"deepDreamOrbit":false,"reverbMix":0.33,"reverbDecay":4.0,"delayMix":0.23,"delayTime":0.54,"delayFeedback":0.34,"presence":0.0,"arpRate":2.0,"arpMode":"updown","arpGate":0.74,"arpTempo":84.0}},"atlas_cozyDreams_Nightlight_Carousel":{"genre":"Hip Hop","designRole":"lazy repeating melodic fragments","description":"Lazy repeating melodic fragments · Hip Hop.","profile":"arp_memory","settings":{"genesisModFx":{"chorus":0.09,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveformB":"sine","waveFusion":18.0,"oscBLevel":0.29,"voiceSpread":0.0,"genesisWidth":35.0,"filterEnvAmount":8.0,"filterEnvAttack":0.02,"filterEnvSustain":0.1,"filterEnvRelease":0.3,"filterKeyTrack":35.0,"fmAmount":12.0,"fmRatio":2.6,"fmAttack":0.02,"fmDecay":0.3,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"attack":0.02,"decay":0.49,"sustain":0.22,"release":0.49,"cutoff":2449.0,"resonance":1.5,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":35.0,"deepDreamOrbit":false,"reverbMix":0.25,"reverbDecay":3.3,"delayMix":0.16,"delayTime":0.49,"delayFeedback":0.26,"presence":0.0,"arpRate":2.0,"arpGate":0.78,"arpTempo":92.0}},"atlas_infiniteCarRide_Lane_Markers_Forever":{"genre":"Techno","designRole":"tight mechanical sequence","description":"Tight mechanical sequence · Techno.","profile":"arp_techno","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbDriveEnabled":true,"dbDriveAmount":22.0,"dbDriveMix":21.0,"dbDriveTone":2400.0,"waveform":"square","waveformB":"sawtooth","origin":"pure","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.22,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":15.0,"filterEnvAmount":20.0,"filterEnvDecay":0.13,"filterEnvSustain":0.18,"filterEnvRelease":0.12,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"attack":0.01,"decay":0.19,"sustain":0.36,"release":0.17,"cutoff":1224.0,"resonance":5.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":15.0,"deepDreamOrbit":false,"reverbMix":0.16,"reverbDecay":2.0,"delayMix":0.17,"delayTime":0.34,"delayFeedback":0.25,"presence":0.0,"arpRate":3.0,"arpMode":"down","arpTempo":132.0}},"atlas_fallingInReverse_Inverse_Cascade":{"genre":"Drum & Bass","designRole":"fast broken electronic pattern","description":"Fast broken electronic pattern · Drum & Bass.","profile":"arp_dnb","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.22,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":28.0,"filterEnvAmount":12.0,"filterEnvAttack":0.012,"filterEnvDecay":0.12,"filterEnvSustain":0.1,"filterEnvRelease":0.1,"fmAmount":9.0,"fmRatio":1.8,"fmAttack":0.02,"fmDecay":0.14,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"decay":0.18,"sustain":0.27,"release":0.2,"cutoff":2172.0,"resonance":2.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":28.0,"deepDreamOrbit":false,"reverbMix":0.15,"reverbDecay":2.0,"delayMix":0.16,"delayTime":0.26,"delayFeedback":0.21,"presence":0.0,"arpGate":0.5,"arpTempo":174.0}},"atlas_timeSkip_Lost_Frame_Loop":{"genre":"Drum & Bass","designRole":"fast broken electronic pattern","description":"Fast broken electronic pattern · Drum & Bass.","profile":"arp_dnb","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"waveform":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.22,"oscBDetune":2.0,"voiceSpread":0.0,"genesisWidth":28.0,"filterEnvAmount":12.0,"filterEnvAttack":0.012,"filterEnvDecay":0.12,"filterEnvSustain":0.1,"filterEnvRelease":0.1,"fmAmount":9.0,"fmRatio":2.1,"fmAttack":0.02,"fmDecay":0.14,"fmSustain":0.0,"fmRelease":0.45,"coherence":0.0,"decoherence":0.0,"decay":0.16,"sustain":0.28,"release":0.16,"cutoff":2669.0,"resonance":2.1,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":28.0,"deepDreamOrbit":false,"reverbMix":0.15,"reverbDecay":2.0,"delayMix":0.16,"delayTime":0.26,"delayFeedback":0.21,"presence":0.0,"arpRate":3.0,"arpGate":0.5,"arpTempo":174.0}},"atlas_sensualExperience_Slow_Circles":{"genre":"Witch House","designRole":"shadowy half-time motif","description":"Shadowy half-time motif · Witch House.","profile":"arp_witch","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"waveform":"square","origin":"hollow","waveFusionCurve":"linear","oscBLevel":0.27,"oscBDetune":-7.0,"voiceSpread":10.0,"genesisMode":"stereo","genesisWidth":48.0,"filterEnvAmount":9.0,"filterEnvAttack":0.045,"filterEnvRelease":0.3,"fmAmount":0.0,"fmRatio":3.5,"fmDecay":0.8,"fmSustain":0.0,"coherence":0.0,"decoherence":0.0,"attack":0.02,"decay":0.46,"sustain":0.37,"release":0.56,"cutoff":1362.0,"resonance":2.8,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":48.0,"deepDreamOrbit":false,"reverbMix":0.33,"reverbDecay":4.0,"delayMix":0.23,"delayTime":0.54,"delayFeedback":0.34,"presence":0.0,"arpMode":"asPlayed","arpGate":0.74,"arpTempo":84.0}}},"industrial":{"industrialIronPulse":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":43.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbGateDivision":"8","dbGateDepth":76.0,"dbGateDuty":43.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.22,"cutoff":762.0,"resonance":2.6,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialConcreteHeartbeat":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":43.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbDriveCharacter":"soft","dbGateDivision":"4","dbGateDepth":80.0,"dbGateDuty":45.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":48.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.22,"cutoff":827.0,"resonance":2.6,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialBlackCircuit":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingDepth":22.0,"dbDriveAmount":43.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbGateEnabled":true,"dbGateDivision":"8","dbGateDepth":78.0,"dbGateDuty":58.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.23,"cutoff":889.0,"resonance":2.6,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialFactorySub":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":43.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbGateEnabled":true,"dbGateBpm":128.0,"dbGateDivision":"8","dbGateDepth":55.0,"dbGateDuty":58.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.24,"cutoff":709.0,"resonance":2.6,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialVoltageStomp":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":54.0,"dbDriveMix":28.0,"dbDriveTone":2600.0,"dbGateBpm":128.0,"dbGateDivision":"16","dbGateDepth":55.0,"dbGateDuty":58.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.24,"cutoff":982.0,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialRustline":{"genre":"Techno","designRole":"resonant acid bass","description":"Resonant acid bass · Techno.","profile":"acid","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":128.0,"dbRingDepth":28.0,"dbDriveAmount":24.0,"dbDriveMix":26.0,"dbDriveTone":3200.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDepth":0.0,"dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":13.0,"oscBLevel":0.16,"oscBDetune":0.0,"genesisWidth":5.0,"filterEnvAmount":28.0,"filterEnvDecay":0.2,"filterEnvSustain":0.05,"filterEnvRelease":0.16,"filterKeyTrack":30.0,"attack":0.02,"decay":0.26,"sustain":0.46,"release":0.22,"cutoff":495.0,"resonance":8.0,"lfoRate":2.0,"stereoWidth":5.0,"glideEnabled":true,"glideTime":0.07,"reverbMix":0.08,"reverbDecay":1.8,"delayMix":0.16,"delayTime":0.23,"delayFeedback":0.25,"presence":0.0,"arpTempo":132.0}},"industrialPressureValve":{"genre":"Industrial","designRole":"punchy EBM machine bass","description":"Punchy ebm machine bass · Industrial.","profile":"ebm","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":43.0,"dbDriveMix":36.0,"dbDriveTone":2600.0,"dbDriveCharacter":"soft","dbGateBpm":140.0,"dbGateDivision":"8t","dbGateDepth":78.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":38.0,"oscBLevel":0.28,"genesisWidth":10.0,"filterEnvAmount":17.0,"filterEnvAttack":0.012,"filterEnvDecay":0.21,"filterEnvSustain":0.2,"filterEnvRelease":0.18,"attack":0.02,"decay":0.26,"sustain":0.66,"release":0.25,"cutoff":935.0,"resonance":2.6,"lfoRate":2.0,"stereoWidth":10.0,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.07,"delayTime":0.28,"delayFeedback":0.18,"presence":0.0,"arpTempo":128.0}},"industrialMidnightAssembly":{"genre":"Witch House","designRole":"dark thick detuned low end","description":"Dark thick detuned low end · Witch House.","profile":"witchbass","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":26.0,"dbDriveMix":24.0,"dbDriveTone":1500.0,"dbGateEnabled":false,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDepth":0.0,"dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":56.0,"oscBLevel":0.28,"oscBDetune":-8.0,"voiceSpread":5.0,"genesisWidth":17.0,"filterEnvAmount":6.0,"filterEnvAttack":0.08,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterEnvRelease":0.35,"attack":0.03,"decay":0.46,"sustain":0.77,"release":0.6,"cutoff":664.0,"resonance":2.1,"lfoRate":2.0,"stereoWidth":17.0,"reverbMix":0.12,"reverbDecay":2.8,"delayMix":0.11,"delayTime":0.53,"delayFeedback":0.28,"presence":0.0}},"industrialIonDischarge":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":36.0,"dbPitchEnvDecay":0.16,"waveform":"sine","waveformB":"square","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBDetune":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":13.0,"fmRatio":2.9,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"decay":0.17,"sustain":0.02,"release":0.2,"cutoff":6050.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.18,"delayTime":0.23,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0}},"industrialPhotonRicochet":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAttack":0.0,"dbPitchEnvDecay":0.2,"waveform":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.21,"oscBDetune":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":13.0,"fmRatio":3.1,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"sustain":0.03,"release":0.22,"cutoff":6129.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.32,"delayTime":0.17,"delayFeedback":0.42,"masterVolume":0.1,"presence":0.0}},"industrialArcFlash":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-30.0,"dbPitchEnvDecay":0.07,"waveform":"sine","waveformB":"square","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.22,"oscBDetune":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":13.0,"fmRatio":3.0,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"decay":0.09,"sustain":0.02,"cutoff":6828.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.18,"delayTime":0.23,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0}},"industrialSatellitePing":{"genre":"Electronic","designRole":"narrow retro digital keys","description":"Narrow retro digital keys · Electronic.","profile":"chiptune","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-24.0,"dbPitchEnvAttack":0.0,"dbPitchEnvDecay":0.25,"waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.23,"oscBSemitone":12.0,"oscBDetune":0.0,"genesisWidth":15.0,"filterEnvAmount":9.0,"filterEnvAttack":0.012,"filterEnvDecay":0.18,"filterEnvSustain":0.3,"filterEnvRelease":0.1,"filterKeyTrack":30.0,"attack":0.01,"decay":0.23,"sustain":0.26,"release":0.32,"cutoff":4181.0,"resonance":1.6,"lfoRate":2.0,"stereoWidth":15.0,"reverbMix":0.11,"reverbDecay":1.6,"delayMix":0.3,"delayTime":0.19,"delayFeedback":0.22,"masterVolume":0.1,"presence":8.0}},"industrialPlasmaNeedle":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":48.0,"dbPitchEnvAttack":0.0,"dbPitchEnvDecay":0.42,"waveform":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":13.0,"fmRatio":2.8,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"decay":0.22,"sustain":0.04,"release":0.25,"filterType":"bandpass","cutoff":5100.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.18,"delayTime":0.23,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0}},"industrialRetroTerminal":{"genre":"Electronic","designRole":"narrow retro digital keys","description":"Narrow retro digital keys · Electronic.","profile":"chiptune","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-12.0,"dbPitchEnvAttack":0.0,"dbPitchEnvDecay":0.09,"waveform":"square","waveformB":"triangle","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.24,"oscBSemitone":12.0,"oscBDetune":0.0,"genesisWidth":15.0,"filterEnvAmount":9.0,"filterEnvAttack":0.012,"filterEnvDecay":0.18,"filterEnvSustain":0.3,"filterEnvRelease":0.1,"filterKeyTrack":30.0,"attack":0.01,"decay":0.11,"sustain":0.12,"release":0.18,"cutoff":4439.0,"resonance":1.6,"lfoRate":2.0,"stereoWidth":15.0,"reverbMix":0.11,"reverbDecay":1.6,"delayMix":0.13,"delayTime":0.19,"delayFeedback":0.22,"masterVolume":0.1,"presence":8.0}},"industrialQuantumBurst":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":19.0,"dbPitchEnvDecay":0.09,"waveform":"sine","waveformB":"square","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":22.0,"fmRatio":5.3,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"decay":0.18,"sustain":0.03,"release":0.21,"cutoff":7011.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.18,"delayTime":0.23,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0}},"industrialAlienTransponder":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":true,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbDriveCharacter":"soft","dbSHEnabled":true,"dbSHRate":6.5,"dbSHDepth":11.0,"dbSHDestination":"pitch","dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"8t","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvEnabled":false,"dbPitchEnvAmount":-24.0,"dbPitchEnvAttack":0.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.25,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.02,"decay":0.43,"sustain":0.46,"release":0.34,"cutoff":2600.0,"resonance":3.2,"lfoRate":2.0,"stereoWidth":24.0,"reverbMix":0.13,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0,"arpTempo":136.0}},"industrialHydraulicBeast":{"genre":"Industrial","designRole":"formant-like machine growl","description":"Formant-like machine growl · Industrial.","profile":"growl","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":47.0,"dbDriveMix":40.0,"dbDriveTone":2600.0,"dbDriveCharacter":"valve","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":25.0,"oscBLevel":0.33,"oscBDetune":5.0,"genesisWidth":30.0,"filterEnvAmount":9.0,"filterEnvAttack":0.17,"filterEnvDecay":0.8,"filterEnvSustain":0.5,"filterEnvRelease":0.35,"gLfo1Wave":"triangle","attack":0.1,"decay":0.72,"sustain":0.7,"release":0.68,"filterType":"bandpass","cutoff":580.0,"resonance":5.3,"lfoRate":0.9,"lfoAmount":350.0,"noiseAmount":0.0,"stereoWidth":30.0,"reverbMix":0.14,"reverbDecay":2.8,"delayMix":0.1,"delayTime":0.28,"delayFeedback":0.23,"presence":0.0}},"industrialServoPredator":{"genre":"Industrial","designRole":"formant-like machine growl","description":"Formant-like machine growl · Industrial.","profile":"growl","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":95.0,"dbRingDepth":18.0,"dbDriveAmount":47.0,"dbDriveMix":40.0,"dbDriveTone":2600.0,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"square","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":25.0,"oscBLevel":0.33,"oscBDetune":5.0,"genesisWidth":30.0,"filterEnvAmount":9.0,"filterEnvAttack":0.17,"filterEnvDecay":0.8,"filterEnvSustain":0.5,"filterEnvRelease":0.35,"gLfo1Wave":"triangle","attack":0.11,"decay":0.76,"sustain":0.7,"release":0.73,"filterType":"bandpass","cutoff":1650.0,"resonance":5.3,"lfoRate":2.2,"lfoAmount":350.0,"noiseAmount":0.0,"stereoWidth":30.0,"reverbMix":0.14,"reverbDecay":2.8,"delayMix":0.1,"delayTime":0.28,"delayFeedback":0.23,"presence":0.0}},"industrialGrindingTitan":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":53.0,"dbRingDepth":61.0,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"attack":0.16,"decay":0.82,"sustain":0.67,"release":1.03,"cutoff":2099.0,"resonance":2.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"stereoWidth":38.0,"reverbMix":0.24,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"industrialPistonWraith":{"genre":"Industrial","designRole":"formant-like machine growl","description":"Formant-like machine growl · Industrial.","profile":"growl","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":47.0,"dbDriveMix":40.0,"dbDriveTone":2600.0,"dbDriveCharacter":"fold","dbSHEnabled":false,"dbSHDepth":0.0,"dbGateEnabled":true,"dbGateBpm":125.0,"dbGateDivision":"8","dbGateDepth":60.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":25.0,"oscBLevel":0.33,"oscBDetune":5.0,"genesisWidth":30.0,"filterEnvAmount":9.0,"filterEnvAttack":0.17,"filterEnvDecay":0.8,"filterEnvSustain":0.5,"filterEnvRelease":0.35,"gLfo1Wave":"triangle","attack":0.13,"decay":0.83,"sustain":0.7,"release":0.85,"filterType":"bandpass","cutoff":1068.0,"resonance":5.3,"lfoRate":1.4,"lfoAmount":350.0,"noiseAmount":0.0,"stereoWidth":30.0,"reverbMix":0.14,"reverbDecay":2.8,"delayMix":0.1,"delayTime":0.28,"delayFeedback":0.23,"presence":0.0}},"industrialSteelLeviathan":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":25.0,"dbDriveTone":1600.0,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":31.0,"oscBLevel":0.35,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.21,"decay":1.79,"sustain":0.8,"release":3.4,"cutoff":540.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"stereoWidth":50.0,"reverbMix":0.43,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"masterVolume":0.12,"presence":0.0}},"industrialCorruptMemory":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbDriveCharacter":"soft","dbSHRate":4.5,"dbSHDepth":19.0,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.02,"decay":0.36,"sustain":0.47,"release":0.28,"cutoff":2259.0,"resonance":3.2,"lfoRate":2.0,"stereoWidth":24.0,"reverbMix":0.13,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"industrialBrokenProtocol":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbDriveCharacter":"soft","dbSHRate":4.5,"dbSHDepth":19.0,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.02,"decay":0.38,"sustain":0.47,"release":0.29,"cutoff":2867.0,"resonance":3.2,"lfoRate":2.0,"stereoWidth":24.0,"reverbMix":0.13,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"industrialBitstorm":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbDriveCharacter":"soft","dbSHRate":4.5,"dbSHDepth":19.0,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.02,"decay":0.4,"sustain":0.47,"release":0.31,"cutoff":2704.0,"resonance":3.2,"lfoRate":2.0,"stereoWidth":24.0,"reverbMix":0.13,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"industrialGhostInTheRelay":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbDriveCharacter":"soft","dbSHDepth":19.0,"dbSHDestination":"filter","dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.02,"decay":0.41,"sustain":0.47,"release":0.33,"cutoff":3097.0,"resonance":3.2,"lfoRate":2.0,"stereoWidth":24.0,"reverbMix":0.13,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"presence":0.0,"arpTempo":136.0}},"industrialNocturnalSignal":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"trapezoid","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"attack":0.07,"decay":0.66,"sustain":0.8,"release":0.95,"cutoff":2354.0,"resonance":2.2,"lfoRate":0.7,"lfoAmount":3.0,"lfoDestination":"pitch","stereoWidth":65.0,"glideEnabled":true,"glideTime":0.09,"reverbMix":0.32,"reverbDecay":4.4,"delayMix":0.29,"delayTime":0.48,"delayFeedback":0.33,"masterVolume":0.12,"presence":0.0}},"industrialObsidianSiren":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.36,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"attack":0.02,"decay":0.43,"sustain":0.7,"release":0.44,"cutoff":3108.0,"resonance":3.2,"lfoRate":0.7,"lfoAmount":180.0,"reverbMix":0.15,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"masterVolume":0.12,"presence":10.0}},"industrialNeonFuneral":{"genre":"Witch House","designRole":"haunted glide lead","description":"Haunted glide lead · Witch House.","profile":"siren","settings":{"genesisFx":{"low":0,"mid":0,"high":-2,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":21.0,"dbDriveMix":18.0,"dbDriveTone":3000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"trapezoid","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.36,"oscBDetune":-9.0,"voiceSpread":19.0,"genesisMode":"stereo","genesisWidth":65.0,"filterEnvAmount":7.0,"filterEnvAttack":0.17,"filterEnvDecay":0.75,"filterEnvSustain":0.45,"filterEnvRelease":0.7,"filterKeyTrack":20.0,"attack":0.08,"decay":0.71,"sustain":0.8,"release":1.02,"cutoff":2113.0,"resonance":2.2,"lfoRate":0.6,"lfoAmount":3.0,"lfoDestination":"pitch","stereoWidth":65.0,"glideEnabled":true,"glideTime":0.09,"reverbMix":0.33,"reverbDecay":4.4,"delayMix":0.29,"delayTime":0.48,"delayFeedback":0.33,"masterVolume":0.12,"presence":0.0}},"industrialViralTransmission":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.37,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"attack":0.02,"decay":0.48,"sustain":0.7,"release":0.51,"cutoff":3623.0,"resonance":3.2,"lfoRate":0.8,"lfoAmount":180.0,"reverbMix":0.16,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"masterVolume":0.12,"presence":10.0}},"industrialCathedralCircuit":{"genre":"Electronic","designRole":"metallic singing FM lead","description":"Metallic singing fm lead · Electronic.","profile":"fmlead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"sine","waveformB":"triangle","origin":"glass","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.31,"genesisWidth":45.0,"filterKeyTrack":25.0,"fmAmount":36.0,"fmRatio":2.7,"fmAttack":0.02,"fmDecay":0.45,"fmSustain":0.45,"fmRelease":0.45,"attack":0.06,"decay":0.63,"sustain":0.67,"release":0.69,"cutoff":4894.0,"resonance":1.4,"lfoRate":2.0,"stereoWidth":45.0,"reverbMix":0.21,"reverbDecay":2.8,"delayMix":0.22,"delayTime":0.26,"delayFeedback":0.27,"masterVolume":0.12,"presence":12.0}},"industrialShadowVoltage":{"genre":"Industrial","designRole":"sharp saturated electro lead","description":"Sharp saturated electro lead · Industrial.","profile":"electrolead","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":41.0,"dbDriveMix":35.0,"dbDriveTone":4200.0,"dbDriveCharacter":"valve","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"square","waveformB":"sawtooth","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.39,"oscBDetune":5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":35.0,"filterEnvAmount":12.0,"filterEnvAttack":0.025,"filterEnvDecay":0.35,"filterEnvSustain":0.35,"filterEnvRelease":0.25,"filterKeyTrack":23.0,"attack":0.03,"decay":0.54,"sustain":0.7,"release":0.58,"cutoff":2697.0,"resonance":3.2,"lfoRate":0.6,"lfoAmount":180.0,"reverbMix":0.17,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.29,"delayFeedback":0.26,"masterVolume":0.12,"presence":10.0}},"industrialAbandonedFoundry":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":94.5,"dbRingDepth":25.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.21,"oscBDetune":-4.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"decay":1.41,"sustain":0.64,"release":2.45,"cutoff":1389.0,"resonance":2.1,"lfoRate":0.3,"lfoAmount":210.0,"noiseType":"machine","noiseAmount":16.0,"drift":0.0,"deepDreamOrbit":false,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"industrialTransformerHum":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.33,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.33,"decay":1.76,"sustain":0.8,"release":3.41,"cutoff":693.0,"resonance":2.8,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.46,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"masterVolume":0.12,"presence":0.0}},"industrialMetalRain":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":181.0,"dbRingDepth":46.0,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.27,"oscBDetune":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"attack":0.35,"decay":0.89,"sustain":0.67,"release":1.22,"filterType":"bandpass","cutoff":780.0,"resonance":1.5,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"drift":0.0,"stereoWidth":38.0,"deepDreamOrbit":false,"reverbMix":0.28,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"industrialStaticCorridor":{"genre":"Electronic","designRole":"stepped electronic signals","description":"Stepped electronic signals · Electronic.","profile":"glitch","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":true,"dbDriveAmount":25.0,"dbDriveMix":22.0,"dbDriveTone":3600.0,"dbSHRate":4.5,"dbSHDepth":19.0,"dbGateEnabled":true,"dbGateBpm":136.0,"dbGateDivision":"16","dbGateDepth":45.0,"dbGateDuty":62.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sine","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":0.0,"genesisWidth":24.0,"filterEnvAmount":6.0,"filterEnvAttack":0.025,"filterEnvSustain":0.2,"filterEnvRelease":0.2,"attack":0.28,"decay":0.67,"sustain":0.54,"release":0.83,"cutoff":2459.0,"resonance":3.2,"lfoRate":2.0,"lfoAmount":0.0,"noiseAmount":0.0,"drift":0.0,"stereoWidth":24.0,"reverbMix":0.17,"reverbDecay":2.4,"delayMix":0.16,"delayTime":0.24,"delayFeedback":0.25,"masterVolume":0.1,"presence":0.0,"arpTempo":136.0}},"industrialCoolingReactor":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":120.0,"dbRingDepth":25.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12.0,"dbPitchEnvDecay":1.5,"waveform":"triangle","waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.23,"oscBDetune":-4.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"attack":0.96,"decay":1.54,"sustain":0.64,"release":2.7,"cutoff":1312.0,"resonance":2.1,"lfoRate":0.2,"lfoAmount":210.0,"noiseType":"machine","noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"deepDreamOrbit":false,"reverbMix":0.36,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"industrialConveyorGhost":{"genre":"Industrial","designRole":"factory air and machine hum","description":"Factory air and machine hum · Industrial.","profile":"industrialair","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":72.0,"dbRingDepth":25.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"square","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.24,"oscBDetune":-4.0,"genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":0.8,"filterEnvDecay":1.4,"filterEnvSustain":0.35,"filterEnvRelease":1.3,"attack":1.0,"decay":1.58,"sustain":0.64,"release":2.76,"cutoff":1352.0,"resonance":2.1,"lfoRate":0.2,"lfoAmount":210.0,"noiseAmount":16.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.36,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.39,"delayFeedback":0.25,"masterVolume":0.12,"presence":0.0}},"industrialMagneticStorm":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":175.0,"dbRingDepth":35.0,"dbDriveEnabled":true,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"dbSHRate":3.5,"dbSHDepth":12.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.3,"oscBDetune":0.0,"genesisWidth":38.0,"filterKeyTrack":12.0,"attack":0.5,"decay":1.02,"sustain":0.67,"release":1.47,"cutoff":2201.0,"resonance":2.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"drift":0.0,"stereoWidth":38.0,"deepDreamOrbit":false,"reverbMix":0.29,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"industrialVacuumChamber":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.37,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.57,"decay":1.95,"sustain":0.8,"release":3.79,"cutoff":743.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseAmount":8.0,"drift":0.0,"stereoWidth":50.0,"reverbMix":0.48,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"masterVolume":0.12,"presence":0.0}},"industrialFracturedAntenna":{"genre":"Atmosphere","designRole":"inharmonic moving particles","description":"Inharmonic moving particles · Atmosphere.","profile":"spectraltex","settings":{"spectralEnabled":true,"spectralLevel":36.0,"spectralMorph":68.0,"spectralTilt":-12.0,"spectralStretch":21.0,"spectralDispersion":35.0,"spectralMotion":36.0,"spectralFocus":40.0,"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingEnabled":false,"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbSHEnabled":false,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"sine","waveformB":"triangle","origin":"cosmic","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.18,"oscBDetune":3.0,"genesisWidth":70.0,"attack":1.2,"decay":1.83,"sustain":0.64,"release":3.52,"cutoff":3615.0,"resonance":1.3,"lfoRate":0.3,"lfoAmount":130.0,"noiseType":"cosmic","noiseAmount":7.0,"drift":0.0,"stereoWidth":70.0,"deepDreamOrbit":false,"reverbMix":0.44,"reverbDecay":5.1,"delayMix":0.22,"delayTime":0.41,"delayFeedback":0.28,"masterVolume":0.12,"presence":0.0}},"industrialLastMachineAwake":{"genre":"Cinematic Soundtrack","designRole":"deep slowly shifting drone","description":"Deep slowly shifting drone · Cinematic Soundtrack.","profile":"drone","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingFrequency":48.0,"dbRingDepth":21.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sine","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":22.0,"oscBLevel":0.38,"oscBOctave":-1.0,"oscBDetune":-5.0,"voiceSpread":8.0,"genesisMode":"stereo","genesisWidth":50.0,"filterEnvAmount":7.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.4,"filterEnvRelease":2.0,"attack":1.65,"decay":2.0,"sustain":0.8,"release":3.91,"cutoff":796.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","drift":0.0,"stereoWidth":50.0,"deepDreamOrbit":true,"reverbMix":0.48,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.57,"delayFeedback":0.29,"masterVolume":0.12,"presence":0.0}},"genesisShowcase1":{"genre":"Cinematic Soundtrack","designRole":"dark subterranean swell","description":"Dark subterranean swell · Cinematic Soundtrack.","profile":"abyss","settings":{"genesisFx":{"low":-1,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDepth":0.0,"dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sawtooth","origin":"hollow","waveFusion":22.0,"subLevel":24.0,"oscBLevel":0.32,"oscBDetune":-7.0,"voiceSpread":24.0,"genesisWidth":43.0,"filterEnvAmount":8.0,"filterEnvAttack":1.4,"filterEnvDecay":1.5,"filterEnvSustain":0.3,"filterEnvRelease":2.8,"attack":1.15,"decay":1.55,"sustain":0.66,"release":4.16,"cutoff":575.0,"resonance":2.8,"lfoRate":0.2,"lfoAmount":140.0,"noiseType":"dark","noiseAmount":5.0,"stereoWidth":43.0,"deepDreamOrbit":true,"reverbMix":0.46,"reverbDecay":6.4,"delayMix":0.23,"delayTime":0.58,"delayFeedback":0.32,"masterVolume":0.12,"presence":0.0}},"genesisShowcase2":{"genre":"Witch House","designRole":"dark thick detuned low end","description":"Dark thick detuned low end · Witch House.","profile":"witchbass","settings":{"genesisFx":{"low":0,"mid":0,"high":-3,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":26.0,"dbDriveMix":24.0,"dbDriveTone":1500.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDepth":0.0,"dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","origin":"hollow","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":56.0,"oscBLevel":0.28,"oscBDetune":-8.0,"voiceSpread":13.0,"genesisWidth":17.0,"filterEnvAmount":6.0,"filterEnvAttack":0.08,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterEnvRelease":0.35,"filterKeyTrack":0.0,"attack":0.03,"decay":0.46,"sustain":0.77,"release":0.56,"cutoff":624.0,"resonance":2.1,"lfoRate":2.0,"stereoWidth":17.0,"reverbMix":0.12,"reverbDecay":2.8,"delayMix":0.11,"delayTime":0.53,"delayFeedback":0.28,"presence":0.0}},"genesisShowcase3":{"genre":"Trance","designRole":"bright anthem lead","description":"Bright anthem lead · Trance.","profile":"supersaw","settings":{"genesisFx":{"low":-3,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDepth":0.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveformB":"sawtooth","waveFusion":51.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.45,"oscBSemitone":0.0,"oscBDetune":11.0,"voiceSpread":34.0,"genesisWidth":83.0,"filterEnvAmount":7.0,"filterEnvAttack":0.035,"filterEnvDecay":0.4,"filterEnvSustain":0.35,"filterKeyTrack":30.0,"attack":0.03,"decay":0.49,"sustain":0.79,"release":0.56,"cutoff":4033.0,"resonance":1.4,"lfoRate":2.0,"stereoWidth":83.0,"reverbMix":0.22,"reverbDecay":3.5,"delayMix":0.28,"delayTime":0.34,"delayFeedback":0.31,"presence":16.0}},"genesisShowcase4":{"genre":"Electronic","designRole":"glassy suspended chord","description":"Glassy suspended chord · Electronic.","profile":"glasspad","settings":{"genesisModFx":{"chorus":0.08,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"glass","waveFusion":36.0,"subLevel":0.0,"oscBLevel":0.35,"oscBDetune":7.0,"voiceSpread":16.0,"genesisWidth":68.0,"filterEnvAmount":9.0,"filterEnvAttack":0.55,"filterEnvDecay":1.1,"filterEnvRelease":1.5,"filterKeyTrack":38.0,"fmAmount":12.0,"fmRatio":2.5,"fmAttack":0.02,"fmDecay":0.7,"fmSustain":0.12,"fmRelease":0.45,"attack":0.69,"decay":1.2,"sustain":0.66,"release":2.72,"cutoff":3504.0,"resonance":2.2,"lfoRate":2.0,"lfoAmount":0.0,"drift":0.0,"stereoWidth":68.0,"reverbMix":0.39,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.36,"delayFeedback":0.27,"presence":18.0}},"genesisShowcase5":{"genre":"Industrial","designRole":"metallic resonant interference","description":"Metallic resonant interference · Industrial.","profile":"ringmetal","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":143.0,"dbRingDepth":46.0,"dbDriveEnabled":true,"dbDriveAmount":27.0,"dbDriveMix":23.0,"dbDriveTone":3900.0,"dbDriveCharacter":"soft","dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"triangle","origin":"ancient","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBOctave":0.0,"voiceSpread":12.0,"genesisWidth":38.0,"filterEnvAmount":0.0,"filterKeyTrack":12.0,"attack":0.43,"decay":0.96,"sustain":0.67,"release":1.35,"filterType":"lowpass","cutoff":1787.0,"resonance":2.0,"lfoRate":2.0,"lfoAmount":0.0,"noiseType":"machine","noiseAmount":6.0,"drift":0.0,"stereoWidth":38.0,"deepDreamOrbit":false,"reverbMix":0.27,"reverbDecay":3.6,"delayMix":0.14,"delayTime":0.35,"delayFeedback":0.27,"masterVolume":0.12,"presence":0.0}},"genesisShowcase6":{"genre":"Techno","designRole":"tempo-locked moving chord","description":"Tempo-locked moving chord · Techno.","profile":"pulsepad","settings":{"genesisModFx":{"chorus":0,"phaser":0.1,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveEnabled":false,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":132.0,"dbGateDivision":"8","dbGateDepth":48.0,"dbGateDuty":65.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"origin":"vintage","waveFusion":35.0,"waveFusionCurve":"linear","subLevel":0.0,"oscBLevel":0.28,"oscBDetune":5.0,"voiceSpread":13.0,"genesisWidth":55.0,"filterEnvAmount":8.0,"filterEnvAttack":0.15,"filterEnvDecay":0.45,"filterEnvSustain":0.3,"filterEnvRelease":0.7,"filterKeyTrack":0.0,"gLfo1Wave":"triangle","gLfo1Sync":"8","attack":0.21,"decay":0.69,"sustain":0.71,"release":0.98,"cutoff":1341.0,"resonance":3.5,"lfoRate":1.0,"lfoAmount":240.0,"stereoWidth":55.0,"reverbMix":0.21,"reverbDecay":2.7,"delayMix":0.13,"delayTime":0.31,"delayFeedback":0.24,"presence":12.0,"arpTempo":132.0}},"genesisShowcase7":{"genre":"Electronic","designRole":"short pitch-swept electronic hit","description":"Short pitch-swept electronic hit · Electronic.","profile":"laser","settings":{"genesisFx":{"low":0,"mid":0,"high":0,"spread":0,"space":"bright"},"dbRingFrequency":110.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbDriveCharacter":"soft","dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":30.0,"dbPitchEnvDecay":0.2,"waveform":"sine","waveformB":"square","waveFusion":35.0,"waveFusionCurve":"linear","oscBLevel":0.2,"oscBSemitone":0.0,"oscBDetune":0.0,"voiceSpread":0.0,"genesisWidth":20.0,"filterEnvAmount":-6.0,"filterEnvAttack":0.015,"filterEnvDecay":0.17,"filterEnvSustain":0.1,"filterEnvRelease":0.12,"fmAmount":13.0,"fmRatio":3.2,"fmAttack":0.02,"fmDecay":0.13,"fmRelease":0.45,"attack":0.01,"decay":0.17,"sustain":0.02,"release":0.28,"cutoff":6841.0,"resonance":1.5,"lfoRate":2.0,"stereoWidth":20.0,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.18,"delayTime":0.23,"delayFeedback":0.25,"presence":0.0}},"genesisShowcase8":{"genre":"Atmosphere","designRole":"slow luminous halo","description":"Slow luminous halo · Atmosphere.","profile":"halo","settings":{"genesisModFx":{"chorus":0.13,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0,"spread":0.12,"space":"warm"},"dbRingFrequency":110.0,"dbRingDepth":0.0,"dbDriveAmount":30.0,"dbDriveMix":40.0,"dbDriveTone":6000.0,"dbSHRate":8.0,"dbSHDepth":0.0,"dbGateBpm":120.0,"dbGateDivision":"8","dbGateDuty":50.0,"dbPitchEnvAmount":-24.0,"dbPitchEnvDecay":0.25,"waveform":"sine","origin":"dream","waveFusion":26.0,"subLevel":0.0,"oscBLevel":0.31,"oscBDetune":5.0,"voiceSpread":22.0,"genesisWidth":68.0,"filterEnvAmount":5.0,"filterEnvAttack":1.6,"filterEnvDecay":1.8,"filterEnvSustain":0.45,"filterEnvRelease":2.0,"gLfo2Rate":0.3,"gLfo2Amount":45.0,"coherence":18.0,"attack":1.77,"decay":1.94,"sustain":0.79,"release":4.08,"cutoff":2316.0,"resonance":1.4,"lfoRate":0.3,"lfoAmount":115.0,"noiseType":"white","noiseAmount":0.0,"drift":0.0,"stereoWidth":68.0,"deepDreamOrbit":true,"reverbMix":0.52,"reverbDecay":5.8,"delayMix":0.18,"delayTime":0.48,"delayFeedback":0.34,"masterVolume":0.12,"presence":13.0}}}};
for (const [bank, items] of Object.entries(dbDreamCycleVoicings)) {
  for (const [id, design] of Object.entries(items)) {
    const patch = presetBanks[bank]?.[id];
    if (!patch) throw new Error('Dream Cycle preset missing: '+bank+':'+id);
    // Retain original realm description and append the new musical direction.
    patch.description = [patch.description, design.description].filter(Boolean).join(' · ');
    patch.genre = design.genre;
    patch.dbFactoryBank=bank;patch.dbFactoryId=bank+':'+id;
    patch.designRole = design.designRole;
    patch.settings = {...patch.settings, ...design.settings};
  }
}
// Release 08 — Dream Imprints. Factory-only authored scene voicings.
// Atlas entries share bank objects; Binding/Evolution inherit these settings.
const dbDreamImprintVoicings = {"signature":{"dreamPad":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":2000,"reverbMix":0.58,"reverbDecay":6.5,"delayMix":0.22,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":30,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.0,"spread":0.12,"space":"warm"},"attack":1.4,"release":3.9,"waveFusion":32},"scene":"Soft breathing light"},"theWell":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":50,"dbTextureDepth":67,"dbTextureSmooth":82,"cutoff":560,"reverbMix":0.61,"reverbDecay":7.0,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.17,"gLfo2Amount":115,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-1.7,"spread":0,"space":"warm"},"waveform":"triangle","oscBOctave":-1,"filterEnvAmount":9,"filterEnvAttack":1.6},"scene":"Deep slow pressure"},"abyss":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":420,"reverbMix":0.55,"reverbDecay":6.9,"delayMix":0.25,"delayTime":0.63,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.0,"spread":0,"space":"warm"},"oscBOctave":-1,"coherence":0,"decoherence":24},"scene":"Dark sub-surface pressure"},"resonantDoorway":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":4227,"reverbMix":0.32,"reverbDecay":4.0,"delayMix":0.21,"delayTime":0.33,"waveFusionCurve":"bright","presence":0,"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0,"space":"bright"},"polynomialRingEnabled":true,"polynomialRingAmount":34,"polynomialRingDegree":4,"krullDimension":2,"polynomialRingCharacter":"hybrid","spectralEnabled":false,"spectralLevel":29,"spectralMorph":64,"spectralQuality":"eco"},"scene":"Luminous fractured partials"},"falling":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":3246,"reverbMix":0.55,"reverbDecay":6.4,"delayMix":0.19,"delayTime":0.63,"gLfo2Wave":"sine","gLfo2Rate":0.19,"gLfo2Amount":13,"gLfo2Dest":"pitch","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-13,"spectralMotion":47,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0.12,"space":"bright"},"voiceSpread":0,"spectralEnabled":true,"spectralShift":-22,"spectralStretch":26,"spectralDispersion":34,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12,"dbPitchEnvDecay":1.5},"scene":"Unstable weightless motion"},"voidGate":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":360,"reverbMix":0.65,"reverbDecay":7.8,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-0.7,"spread":0,"space":"warm"},"filterType":"lowpass","attack":1.8,"decoherence":36,"polynomialRingEnabled":true,"polynomialRingAmount":23,"polynomialRingDegree":3,"krullDimension":1},"scene":"Dark sub-surface pressure"},"astralPiano":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":34,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":7288,"reverbMix":0.42,"reverbDecay":4.5,"delayMix":0.17,"delayTime":0.56,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"portalKey":{"settings":{"origin":"pure","dbTextureMode":"filter","noiseType":"machine","noiseAmount":28,"dbTextureDepth":55,"dbTextureSmooth":60,"cutoff":1404,"reverbMix":0.23,"reverbDecay":2.6,"delayMix":0.2,"delayTime":0.27,"genesisFx":{"low":-3,"mid":0,"high":0.8,"spread":0,"space":"bright"}},"scene":"Pulsing electrical tone"},"cathedral":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":1725,"reverbMix":0.66,"reverbDecay":8.0,"delayMix":0.11,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":11,"genesisModFx":{"chorus":0,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"ancientMachine":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":2180,"reverbMix":0.28,"reverbDecay":3.4,"delayMix":0.13,"delayTime":0.33,"lfoRate":0.7,"lfoAmount":180,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":0.0,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"}},"keys":{"crystalMemory":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":34,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":8311,"reverbMix":0.38,"reverbDecay":4.5,"delayMix":0.17,"delayTime":0.56,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"astralKeys":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":5145,"reverbMix":0.45,"reverbDecay":4.7,"delayMix":0.25,"delayTime":0.4,"waveFusionCurve":"bright","presence":26,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"bright"}},"scene":"Luminous fractured partials"},"midnightKeys":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":35,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":2285,"reverbMix":0.15,"reverbDecay":2.0,"delayMix":0.1,"delayTime":0.34,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"afterHours":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1963,"reverbMix":0.13,"reverbDecay":1.8,"delayMix":0.08,"delayTime":0.32,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"lateNightCabaret":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":23,"dbTextureDepth":62,"dbTextureSmooth":65,"cutoff":3147,"reverbMix":0.14,"reverbDecay":1.7,"delayMix":0.08,"delayTime":0.2,"genesisFx":{"low":0,"mid":0,"high":-0.7,"spread":0,"space":"warm"}},"scene":"Soft grain and struck wood"},"neonPulse":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":2348,"reverbMix":0.18,"reverbDecay":2.6,"delayMix":0.2,"delayTime":0.27,"genesisFx":{"low":-3,"mid":0,"high":1.3,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"forgottenIvory":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":35,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":1848,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.13,"delayTime":0.46,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.5,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"etherealGlass":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":5997,"reverbMix":0.27,"reverbDecay":3.7,"delayMix":0.2,"delayTime":0.3,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":2.5,"spread":0,"space":"bright"}},"scene":"Luminous fractured partials"},"liquidMemory":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":34,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":3259,"reverbMix":0.45,"reverbDecay":4.8,"delayMix":0.25,"delayTime":0.41,"genesisModFx":{"chorus":0.05,"phaser":0.07,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"bright"}},"scene":"Rippling watery movement"},"musicBoxToyPiano":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":34,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":3296,"reverbMix":0.22,"reverbDecay":2.8,"delayMix":0.06,"delayTime":0.32,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"fmRatio":4.8,"fmAmount":24,"oscBSemitone":12,"decay":0.73,"release":1.15},"scene":"Sparkling mineral transients"},"antiqueWoodenToyPiano":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":23,"dbTextureDepth":62,"dbTextureSmooth":65,"cutoff":2200,"reverbMix":0.18,"reverbDecay":2.5,"delayMix":0.05,"delayTime":0.32,"genesisFx":{"low":0,"mid":0,"high":-2.0,"spread":0,"space":"warm"},"waveform":"triangle","fmRatio":2.1,"fmAmount":12,"oscBSemitone":0,"decay":0.54},"scene":"Soft grain and struck wood"},"weepingLullaby":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":53,"dbTextureDepth":70,"dbTextureSmooth":67,"cutoff":2583,"reverbMix":0.37,"reverbDecay":4.6,"delayMix":0.1,"delayTime":0.5,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.9,"spread":0,"space":"warm"},"fmRatio":3.7,"oscBDetune":-7,"attack":0.06,"release":2.3},"scene":"Worn memory and tape drift"},"grandPiano":{"settings":{"presence":13,"reverbMix":0.13,"reverbDecay":2.2,"delayMix":0.02,"masterVolume":0.4},"scene":"Natural unprocessed acoustic memory"},"dreamGrand":{"settings":{"presence":28,"reverbMix":0.43,"reverbDecay":5.6,"delayMix":0.2,"delayTime":0.53,"delayFeedback":0.31,"masterVolume":0.4},"scene":"Soft breathing light"},"reunited":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":3137,"reverbMix":0.2,"reverbDecay":2.6,"delayMix":0.13,"delayTime":0.44,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_lucidStates_The_Memory_Returns":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":35,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":2769,"reverbMix":0.22,"reverbDecay":2.4,"delayMix":0.12,"delayTime":0.4,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_cityscapes_Rain_on_Glass":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":34,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":2677,"reverbMix":0.29,"reverbDecay":3.5,"delayMix":0.26,"delayTime":0.36,"genesisFx":{"low":-3,"mid":0,"high":1.4,"spread":0,"space":"bright"}},"scene":"Rippling watery movement"},"atlas_houseOfMemories_Music_Box_on_the_Shelf":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":23,"dbTextureDepth":62,"dbTextureSmooth":65,"cutoff":3270,"reverbMix":0.23,"reverbDecay":2.8,"delayMix":0.06,"delayTime":0.32,"genesisFx":{"low":0,"mid":0,"high":-0.5,"spread":0,"space":"warm"},"fmRatio":4.5,"fmAmount":20,"oscBSemitone":12,"decay":0.8},"scene":"Soft grain and struck wood"},"atlas_houseOfMemories_Photograph_in_Rain":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":35,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":1688,"reverbMix":0.26,"reverbDecay":2.9,"delayMix":0.14,"delayTime":0.49,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.1,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_neverEndingFields_Dew_on_the_Grass":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":23,"dbTextureDepth":62,"dbTextureSmooth":65,"cutoff":3965,"reverbMix":0.18,"reverbDecay":2.0,"delayMix":0.09,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0,"space":"warm"}},"scene":"Soft grain and struck wood"},"atlas_castlesAndPonds_Silver_Fountain":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":34,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":7879,"reverbMix":0.41,"reverbDecay":4.8,"delayMix":0.18,"delayTime":0.59,"genesisFx":{"low":0,"mid":0,"high":2.1,"spread":0,"space":"bright"}},"scene":"Rippling watery movement"},"atlas_dreamMountainPeaks_Ice_Crystal_Sunlight":{"settings":{"origin":"glass","dbTextureMode":"layer","noiseType":"air","noiseAmount":32,"dbTextureDepth":75,"dbTextureSmooth":65,"cutoff":9552,"reverbMix":0.44,"reverbDecay":5.2,"delayMix":0.19,"delayTime":0.64,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":2.8,"spread":0,"space":"bright"}},"scene":"Thin icy air and bright reflections"},"atlas_secretSparkleCaverns_Prism_Drops":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":5053,"reverbMix":0.25,"reverbDecay":3.1,"delayMix":0.16,"delayTime":0.25,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0,"space":"bright"},"polynomialRingEnabled":true,"polynomialRingCharacter":"odd","polynomialRingDegree":3,"polynomialRingAmount":42,"krullDimension":3},"scene":"Luminous fractured partials"},"atlas_secretSparkleCaverns_Geode_Opening":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":34,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":5231,"reverbMix":0.39,"reverbDecay":4.5,"delayMix":0.17,"delayTime":0.56,"waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":-0.7,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"atlas_mirrorWalking_Silver_Fingertips":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":4820,"reverbMix":0.32,"reverbDecay":4.2,"delayMix":0.22,"delayTime":0.34,"drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":1.1,"spread":0,"space":"bright"},"polynomialRingEnabled":true,"polynomialRingCharacter":"even","polynomialRingDegree":4,"polynomialRingAmount":37,"krullDimension":2},"scene":"Offset reflection and unstable tuning"},"atlas_cozyDreams_Sleepy_Lantern_Keys":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1672,"reverbMix":0.14,"reverbDecay":1.7,"delayMix":0.08,"delayTime":0.32,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Passing_Lamp_Keys":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":3334,"reverbMix":0.19,"reverbDecay":2.1,"delayMix":0.1,"delayTime":0.36,"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"atlas_fallingInReverse_Upside_Down_Piano":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":34,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":5442,"reverbMix":0.46,"reverbDecay":5.4,"delayMix":0.19,"delayTime":0.64,"genesisFx":{"low":0,"mid":0,"high":-0.7,"spread":0,"space":"bright"},"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-9,"dbPitchEnvDecay":0.65,"oscBSemitone":-12},"scene":"Unstable weightless motion"},"atlas_timeSkip_Clock_Without_Hands":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":45,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":4703,"reverbMix":0.1,"reverbDecay":1.0,"delayMix":0.08,"delayTime":0.38,"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"bright"},"dbSHEnabled":true,"dbSHRate":3.3,"dbSHDestination":"pitch","dbSHDepth":16},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Warmth_Remembered":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":2311,"reverbMix":0.27,"reverbDecay":3.0,"delayMix":0.14,"delayTime":0.5,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"}},"pads":{"voidSanctuary":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":478,"reverbMix":0.64,"reverbDecay":8.0,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.6,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"unstableHorizon":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":2997,"reverbMix":0.52,"reverbDecay":6.4,"delayMix":0.19,"delayTime":0.63,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"spectralQuality":"eco","spectralTilt":-18,"spectralMotion":32,"spectralStereo":63,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":0.2,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Offset reflection and unstable tuning"},"blackCathedral":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":995,"reverbMix":0.56,"reverbDecay":6.2,"delayMix":0.31,"delayTime":0.62,"gLfo2Wave":"sine","gLfo2Rate":0.22,"gLfo2Amount":12,"gLfo2Dest":"pitch","genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"distantLantern":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":2322,"reverbMix":0.7,"reverbDecay":7.1,"delayMix":0.22,"delayTime":0.58,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0.12,"space":"warm"}},"scene":"Soft breathing light"},"eclipseBloom":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":1812,"reverbMix":0.45,"reverbDecay":5.0,"delayMix":0.1,"delayTime":0.46,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":1.1,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"fracturedSleep":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":4095,"reverbMix":0.48,"reverbDecay":5.5,"delayMix":0.24,"delayTime":0.44,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-7,"spectralMotion":41,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"bright"},"voiceSpread":0},"scene":"Fractured electronic fragments"},"starlessSea":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":50,"dbTextureDepth":67,"dbTextureSmooth":82,"cutoff":522,"reverbMix":0.69,"reverbDecay":8.0,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.17,"gLfo2Amount":115,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Deep slow pressure"},"glassRemnants":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":43,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":3504,"reverbMix":0.42,"reverbDecay":4.1,"delayMix":0.22,"delayTime":0.35,"gLfo2Wave":"sine","gLfo2Rate":0.35,"gLfo2Amount":60,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":26,"genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"dreamVeil":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2171,"reverbMix":0.65,"reverbDecay":6.7,"delayMix":0.21,"delayTime":0.56,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0.12,"space":"warm"}},"scene":"Breathing atmosphere"},"astralChoir":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":2231,"reverbMix":0.47,"reverbDecay":5.0,"delayMix":0.1,"delayTime":0.47,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"warm"}},"scene":"Soft breathing light"},"frozenHorizon":{"settings":{"origin":"glass","dbTextureMode":"layer","noiseType":"air","noiseAmount":40,"dbTextureDepth":75,"dbTextureSmooth":65,"cutoff":3805,"reverbMix":0.62,"reverbDecay":7.4,"delayMix":0.22,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.21,"gLfo2Amount":65,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":18,"genesisModFx":{"chorus":0.05,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":2.0,"spread":0.12,"space":"bright"}},"scene":"Thin icy air and bright reflections"},"celestialMist":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2251,"reverbMix":0.53,"reverbDecay":5.7,"delayMix":0.11,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":0.9,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"starlightPassage":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":3342,"reverbMix":0.42,"reverbDecay":4.5,"delayMix":0.24,"delayTime":0.35,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":1.4,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"heavensGate":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":3154,"reverbMix":0.72,"reverbDecay":7.2,"delayMix":0.22,"delayTime":0.58,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0.12,"space":"warm"}},"scene":"Soft breathing light"},"auroraResonance":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":3918,"reverbMix":0.58,"reverbDecay":6.8,"delayMix":0.2,"delayTime":0.67,"gLfo2Wave":"sine","gLfo2Rate":0.31,"gLfo2Amount":80,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"spectralQuality":"eco","spectralTilt":-5,"spectralMotion":24,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":1.6,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Luminous fractured partials"},"endlessSleep":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":423,"reverbMix":0.63,"reverbDecay":7.6,"delayMix":0.27,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.9,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"silentCathedral":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":887,"reverbMix":0.61,"reverbDecay":6.6,"delayMix":0.32,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"shadowSanctum":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":834,"reverbMix":0.53,"reverbDecay":5.7,"delayMix":0.29,"delayTime":0.57,"gLfo2Wave":"sine","gLfo2Rate":0.22,"gLfo2Amount":12,"gLfo2Dest":"pitch","genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"forgottenCrypt":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":50,"dbTextureDepth":67,"dbTextureSmooth":82,"cutoff":484,"reverbMix":0.59,"reverbDecay":6.6,"delayMix":0.21,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.17,"gLfo2Amount":115,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-2.1,"spread":0,"space":"warm"}},"scene":"Deep slow pressure"},"desolateMemory":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":480,"reverbMix":0.63,"reverbDecay":7.6,"delayMix":0.27,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":-1,"mid":0,"high":-2.5,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"hypnagogia":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":1786,"reverbMix":0.6,"reverbDecay":6.0,"delayMix":0.19,"delayTime":0.49,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-1.4,"spread":0.12,"space":"warm"}},"scene":"Soft breathing light"},"dreamRecall":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":3289,"reverbMix":0.42,"reverbDecay":4.0,"delayMix":0.21,"delayTime":0.35,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"floatingMind":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":3405,"reverbMix":0.67,"reverbDecay":7.8,"delayMix":0.22,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.19,"gLfo2Amount":13,"gLfo2Dest":"pitch","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-13,"spectralMotion":32,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Unstable weightless motion"},"consciousDrift":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2282,"reverbMix":0.62,"reverbDecay":6.3,"delayMix":0.2,"delayTime":0.52,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-0.5,"spread":0.12,"space":"warm"}},"scene":"Breathing atmosphere"},"lucidGateway":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":2790,"reverbMix":0.4,"reverbDecay":4.3,"delayMix":0.23,"delayTime":0.33,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":1.1,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"falseAwakening":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":1192,"reverbMix":0.56,"reverbDecay":6.0,"delayMix":0.3,"delayTime":0.6,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"forgottenTemple":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":727,"reverbMix":0.66,"reverbDecay":7.3,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"ancientMachinePad":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":65,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":1272,"reverbMix":0.42,"reverbDecay":4.6,"delayMix":0.18,"delayTime":0.41,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"stoneGiants":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":630,"reverbMix":0.62,"reverbDecay":7.0,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"sunkenKingdom":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":43,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":562,"reverbMix":0.71,"reverbDecay":8.0,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"flanger":0,"phaser":0.07},"genesisFx":{"low":-1,"mid":0,"high":-2.0,"spread":0,"space":"warm"}},"scene":"Rippling watery movement"},"templeOfEchoes":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":2417,"reverbMix":0.75,"reverbDecay":7.5,"delayMix":0.22,"delayTime":0.58,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":8,"genesisModFx":{"chorus":0,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.1,"spread":0.12,"space":"warm"}},"scene":"Resonant stone and distant space"},"forgottenKingdom":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1465,"reverbMix":0.49,"reverbDecay":5.1,"delayMix":0.1,"delayTime":0.48,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"hollowMonastery":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":821,"reverbMix":0.66,"reverbDecay":7.0,"delayMix":0.32,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.22,"gLfo2Amount":12,"gLfo2Dest":"pitch","genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"abandonedThrone":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":458,"reverbMix":0.58,"reverbDecay":7.0,"delayMix":0.25,"delayTime":0.64,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-1.5,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"lastShrine":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":3561,"reverbMix":0.61,"reverbDecay":6.5,"delayMix":0.26,"delayTime":0.49,"gLfo2Wave":"sine","gLfo2Rate":0.31,"gLfo2Amount":80,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"spectralQuality":"eco","spectralTilt":0,"spectralMotion":31,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"voiceSpread":0},"scene":"Luminous fractured partials"},"echoingRuins":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":706,"reverbMix":0.7,"reverbDecay":7.8,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-0.5,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"forgottenEmpire":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":1940,"reverbMix":0.51,"reverbDecay":5.4,"delayMix":0.11,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"atlas_lucidStates_Conscious_Awakening":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":3248,"reverbMix":0.51,"reverbDecay":5.3,"delayMix":0.17,"delayTime":0.44,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0.12,"space":"warm"}},"scene":"Soft breathing light"},"atlas_lucidStates_Weightless_Geometry":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":3915,"reverbMix":0.54,"reverbDecay":6.6,"delayMix":0.19,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.31,"gLfo2Amount":80,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"spectralQuality":"eco","spectralTilt":-6,"spectralMotion":24,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":1.5,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Luminous fractured partials"},"atlas_lucidStates_Between_Two_Sleeps":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":2254,"reverbMix":0.38,"reverbDecay":4.5,"delayMix":0.24,"delayTime":0.35,"gLfo2Wave":"sine","gLfo2Rate":0.19,"gLfo2Amount":13,"gLfo2Dest":"pitch","decoherence":17,"waveFusionCurve":"smooth","genesisFx":{"low":-3,"mid":0,"high":-0.3,"spread":0,"space":"bright"}},"scene":"Unstable weightless motion"},"atlas_cityscapes_Neon_Afterimage":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":2787,"reverbMix":0.33,"reverbDecay":3.9,"delayMix":0.21,"delayTime":0.3,"gLfo2Wave":"sine","gLfo2Rate":0.45,"gLfo2Amount":180,"gLfo2Dest":"filter","genesisModFx":{"chorus":0,"phaser":0,"flanger":0.09},"genesisFx":{"low":-3,"mid":0,"high":1.3,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"atlas_cityscapes_Empty_Boulevard":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":49,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1048,"reverbMix":0.24,"reverbDecay":2.4,"delayMix":0.12,"delayTime":0.28,"gLfo2Wave":"sine","gLfo2Rate":1.2,"gLfo2Amount":210,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.4,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"atlas_cityscapes_Skyline_Receding":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":1156,"reverbMix":0.58,"reverbDecay":6.7,"delayMix":0.32,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.1,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_houseOfMemories_Sunlit_Hallway":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":2121,"reverbMix":0.34,"reverbDecay":3.9,"delayMix":0.08,"delayTime":0.36,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_houseOfMemories_The_Unopened_Room":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":74,"dbTextureSmooth":67,"cutoff":1050,"reverbMix":0.28,"reverbDecay":2.9,"delayMix":0.14,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0,"space":"warm"},"attack":0.36,"sustain":0.64,"release":2.7},"scene":"Worn memory and tape drift"},"atlas_neverEndingFields_Golden_Distance":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":2546,"reverbMix":0.63,"reverbDecay":6.6,"delayMix":0.21,"delayTime":0.55,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0.12,"space":"bright"}},"scene":"Expansive bright rising light"},"atlas_neverEndingFields_Blue_Hour_Prairie":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":1572,"reverbMix":0.46,"reverbDecay":5.1,"delayMix":0.1,"delayTime":0.48,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"atlas_neverEndingFields_After_the_Rain":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":43,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":3786,"reverbMix":0.52,"reverbDecay":5.0,"delayMix":0.26,"delayTime":0.42,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"phaser":0.07,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"bright"}},"scene":"Rippling watery movement"},"atlas_castlesAndPonds_Castle_Beneath_Clouds":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":1814,"reverbMix":0.53,"reverbDecay":5.6,"delayMix":0.11,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":11,"genesisModFx":{"chorus":0,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"atlas_castlesAndPonds_Stillwater_Garden":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":43,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":1859,"reverbMix":0.63,"reverbDecay":6.6,"delayMix":0.21,"delayTime":0.55,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"phaser":0.07,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0.12,"space":"warm"}},"scene":"Rippling watery movement"},"atlas_castlesAndPonds_Moon_on_the_Water":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":3308,"reverbMix":0.6,"reverbDecay":7.4,"delayMix":0.22,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"spectralQuality":"eco","spectralTilt":-13,"spectralMotion":32,"spectralStereo":63,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Offset reflection and unstable tuning"},"atlas_dreamMountainPeaks_Above_the_Cloud_Sea":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2271,"reverbMix":0.5,"reverbDecay":5.6,"delayMix":0.11,"delayTime":0.5,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":1.2,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"atlas_dreamMountainPeaks_The_Summit_is_Silent":{"settings":{"origin":"glass","dbTextureMode":"layer","noiseType":"air","noiseAmount":40,"dbTextureDepth":75,"dbTextureSmooth":65,"cutoff":4077,"reverbMix":0.69,"reverbDecay":8.0,"delayMix":0.22,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.21,"gLfo2Amount":65,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"spectralQuality":"eco","spectralTilt":0,"spectralMotion":24,"spectralStereo":63,"genesisModFx":{"chorus":0.05,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":2.1,"spread":0.12,"space":"bright"},"voiceSpread":0},"scene":"Thin icy air and bright reflections"},"atlas_dreamMountainPeaks_Solar_Halo":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":3554,"reverbMix":0.41,"reverbDecay":4.8,"delayMix":0.26,"delayTime":0.37,"gLfo2Wave":"sine","gLfo2Rate":0.3,"gLfo2Amount":120,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":-3,"mid":0,"high":2.3,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"atlas_secretSparkleCaverns_Blue_Crystal_Cathedral":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":43,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":4261,"reverbMix":0.65,"reverbDecay":8.0,"delayMix":0.22,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.35,"gLfo2Amount":60,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"spectralQuality":"eco","spectralTilt":7,"spectralMotion":24,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":1.4,"spread":0.12,"space":"bright"},"voiceSpread":0,"spectralLevel":50,"spectralMorph":74,"spectralStretch":24,"spectralDensity":70,"spectralFocus":74},"scene":"Sparkling mineral transients"},"atlas_secretSparkleCaverns_Cave_of_Sleeping_Stars":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":2966,"reverbMix":0.55,"reverbDecay":5.2,"delayMix":0.26,"delayTime":0.43,"gLfo2Wave":"sine","gLfo2Rate":0.31,"gLfo2Amount":80,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":26,"genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"bright"}},"scene":"Luminous fractured partials"},"atlas_mirrorWalking_The_Other_Side":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":1134,"reverbMix":0.54,"reverbDecay":6.2,"delayMix":0.31,"delayTime":0.62,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"atlas_mirrorWalking_Reflections_Misalign":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":4235,"reverbMix":0.43,"reverbDecay":4.9,"delayMix":0.21,"delayTime":0.4,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":48,"waveFusionCurve":"smooth","drift":11,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"spectralEnabled":true,"spectralLevel":42,"spectralShift":21,"spectralDispersion":48,"spectralBlur":28,"spectralQuality":"eco"},"scene":"Offset reflection and unstable tuning"},"atlas_mirrorWalking_Hall_of_Doubles":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":1834,"reverbMix":0.25,"reverbDecay":2.4,"delayMix":0.12,"delayTime":0.28,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"atlas_cozyDreams_Blanket_Fort":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1535,"reverbMix":0.35,"reverbDecay":3.7,"delayMix":0.12,"delayTime":0.36,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0.12,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_cozyDreams_Window_Rain_at_Dawn":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":43,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":2148,"reverbMix":0.23,"reverbDecay":2.4,"delayMix":0.11,"delayTime":0.4,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"phaser":0.07,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Rippling watery movement"},"atlas_cozyDreams_Safe_Harbor":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1388,"reverbMix":0.42,"reverbDecay":4.7,"delayMix":0.09,"delayTime":0.44,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Midnight_Motorway":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":49,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1551,"reverbMix":0.23,"reverbDecay":2.3,"delayMix":0.11,"delayTime":0.27,"gLfo2Wave":"sine","gLfo2Rate":1.2,"gLfo2Amount":210,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"atlas_infiniteCarRide_Rearview_Stars":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":2590,"reverbMix":0.41,"reverbDecay":4.7,"delayMix":0.25,"delayTime":0.36,"gLfo2Wave":"sine","gLfo2Rate":0.45,"gLfo2Amount":180,"gLfo2Dest":"filter","genesisModFx":{"chorus":0,"phaser":0,"flanger":0.09},"genesisFx":{"low":-3,"mid":0,"high":1.0,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"atlas_infiniteCarRide_No_Final_Exit":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":507,"reverbMix":0.61,"reverbDecay":7.9,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.3,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"atlas_fallingInReverse_Gravity_Unlearned":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":2956,"reverbMix":0.59,"reverbDecay":7.3,"delayMix":0.21,"delayTime":0.72,"gLfo2Wave":"sine","gLfo2Rate":0.19,"gLfo2Amount":13,"gLfo2Dest":"pitch","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-18,"spectralMotion":50,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.2,"spread":0.12,"space":"bright"},"voiceSpread":0,"spectralEnabled":true,"spectralLevel":38,"spectralShift":36,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":-19,"dbPitchEnvDecay":1.7},"scene":"Unstable weightless motion"},"atlas_fallingInReverse_Ceiling_Beneath_You":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":798,"reverbMix":0.56,"reverbDecay":7.2,"delayMix":0.26,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":-1,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"atlas_fallingInReverse_Without_a_Ground":{"settings":{"origin":"pure","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":55,"dbTextureSmooth":60,"cutoff":963,"reverbMix":0.32,"reverbDecay":2.9,"delayMix":0.14,"delayTime":0.34,"gLfo2Wave":"sine","gLfo2Rate":0.6,"gLfo2Amount":140,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Pulsing electrical tone"},"atlas_timeSkip_Displaced_Seconds":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":2662,"reverbMix":0.39,"reverbDecay":3.9,"delayMix":0.21,"delayTime":0.34,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.5,"spread":0,"space":"bright"}},"scene":"Fractured electronic fragments"},"atlas_timeSkip_Forgotten_Minute":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":889,"reverbMix":0.53,"reverbDecay":6.1,"delayMix":0.31,"delayTime":0.61,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.9,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_timeSkip_Unfinished_Hour":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":3617,"reverbMix":0.53,"reverbDecay":6.1,"delayMix":0.26,"delayTime":0.49,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-4,"spectralMotion":41,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.9,"spread":0,"space":"bright"},"voiceSpread":0,"spectralFreeze":true,"spectralEnabled":true,"spectralLevel":43,"spectralShift":-12,"spectralChaos":25,"dbGateEnabled":true,"dbGateDivision":"4","dbGateDepth":30},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Velvet_Gravity":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1278,"reverbMix":0.45,"reverbDecay":4.8,"delayMix":0.15,"delayTime":0.39,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-2.3,"spread":0.12,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_sensualExperience_Soft_Skin_of_Light":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":2079,"reverbMix":0.39,"reverbDecay":4.4,"delayMix":0.09,"delayTime":0.41,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"warm"}},"scene":"Soft breathing light"},"atlas_sensualExperience_Afterglow":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":43,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":2725,"reverbMix":0.49,"reverbDecay":4.9,"delayMix":0.26,"delayTime":0.42,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"phaser":0.07,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"bright"}},"scene":"Rippling watery movement"}},"leads":{"nightCaller":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":2018,"reverbMix":0.4,"reverbDecay":4.7,"delayMix":0.31,"delayTime":0.51,"genesisFx":{"low":0,"mid":0,"high":-1.0,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"veilSiren":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2559,"reverbMix":0.51,"reverbDecay":6.0,"delayMix":0.2,"delayTime":0.59,"genesisFx":{"low":0,"mid":0,"high":0.1,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"phantomSignal":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":6128,"reverbMix":0.2,"reverbDecay":2.7,"delayMix":0.22,"delayTime":0.25,"lfoRate":1.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"bright"}},"scene":"Unstable transmitted signal"},"ritualNeedle":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":3666,"reverbMix":0.12,"reverbDecay":2.0,"delayMix":0.14,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"mirrorWraith":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":1846,"reverbMix":0.45,"reverbDecay":5.1,"delayMix":0.34,"delayTime":0.56,"drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.7,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"hollowBroadcast":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":3777,"reverbMix":0.27,"reverbDecay":3.4,"delayMix":0.26,"delayTime":0.31,"lfoRate":1.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":-1.7,"spread":0,"space":"bright"}},"scene":"Unstable transmitted signal"},"witchlightArpeggio":{"settings":{"origin":"pure","dbTextureMode":"filter","noiseType":"machine","noiseAmount":28,"dbTextureDepth":55,"dbTextureSmooth":60,"cutoff":2141,"reverbMix":0.21,"reverbDecay":2.6,"delayMix":0.19,"delayTime":0.26,"genesisFx":{"low":-3,"mid":0,"high":1.8,"spread":0,"space":"bright"}},"scene":"Pulsing electrical tone"},"obsidianThread":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":2365,"reverbMix":0.12,"reverbDecay":1.9,"delayMix":0.13,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"blackVeilReference":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":2952,"reverbMix":0.41,"reverbDecay":4.7,"delayMix":0.33,"delayTime":0.51,"genesisFx":{"low":0,"mid":0,"high":-2.0,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"blackVeilFocused":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":3200,"reverbMix":0.11,"reverbDecay":1.7,"delayMix":0.12,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":2.0,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"atlas_lucidStates_Familiar_Stranger":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":4909,"reverbMix":0.23,"reverbDecay":2.9,"delayMix":0.23,"delayTime":0.27,"lfoRate":0.32,"lfoAmount":17,"lfoDestination":"pitch","drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.2,"spread":0,"space":"bright"}},"scene":"Offset reflection and unstable tuning"},"atlas_cityscapes_Rooftop_Transmission":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":3331,"reverbMix":0.15,"reverbDecay":2.3,"delayMix":0.16,"delayTime":0.26,"genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"warm"}},"scene":"Unstable transmitted signal"},"atlas_houseOfMemories_A_Voice_from_Upstairs":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":1881,"reverbMix":0.51,"reverbDecay":6.2,"delayMix":0.2,"delayTime":0.59,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.5,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_neverEndingFields_Distant_Shepherd":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":29,"dbTextureDepth":65,"dbTextureSmooth":65,"cutoff":2116,"reverbMix":0.51,"reverbDecay":6.3,"delayMix":0.2,"delayTime":0.59,"genesisFx":{"low":0,"mid":0,"high":-0.7,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"atlas_castlesAndPonds_Keeper_of_the_Gate":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":2038,"reverbMix":0.42,"reverbDecay":5.3,"delayMix":0.35,"delayTime":0.58,"waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-0.9,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"atlas_dreamMountainPeaks_Skyline_Call":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":5041,"reverbMix":0.28,"reverbDecay":3.8,"delayMix":0.3,"delayTime":0.37,"lfoRate":0.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":-3,"mid":0,"high":1.5,"spread":0,"space":"bright"}},"scene":"Expansive bright rising light"},"atlas_secretSparkleCaverns_Light_Through_Quartz":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":43,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":6804,"reverbMix":0.22,"reverbDecay":2.7,"delayMix":0.22,"delayTime":0.25,"lfoRate":0.35,"lfoAmount":60,"lfoDestination":"filter","waveFusionCurve":"bright","presence":20,"genesisFx":{"low":0,"mid":0,"high":2.1,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"atlas_mirrorWalking_Reverse_Doppelg_nger":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":54,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":2843,"reverbMix":0.41,"reverbDecay":5.1,"delayMix":0.34,"delayTime":0.56,"drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"atlas_cozyDreams_Humming_on_the_Sofa":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1719,"reverbMix":0.3,"reverbDecay":3.6,"delayMix":0.13,"delayTime":0.37,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.0,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Radio_in_the_Distance":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":1537,"reverbMix":0.19,"reverbDecay":2.9,"delayMix":0.2,"delayTime":0.32,"genesisFx":{"low":0,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Unstable transmitted signal"},"atlas_fallingInReverse_Reverse_Lift":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":6203,"reverbMix":0.26,"reverbDecay":3.4,"delayMix":0.26,"delayTime":0.31,"lfoRate":0.19,"lfoAmount":13,"lfoDestination":"pitch","genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"bright"}},"scene":"Unstable weightless motion"},"atlas_timeSkip_Yesterday_Tomorrow":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":5947,"reverbMix":0.2,"reverbDecay":2.6,"delayMix":0.2,"delayTime":0.24,"lfoRate":2.3,"lfoAmount":200,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"bright"}},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Close_Enough_to_Hear":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":28,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":2004,"reverbMix":0.3,"reverbDecay":3.7,"delayMix":0.13,"delayTime":0.38,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"}},"bass":{"witchHouseSub":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":40,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":495,"reverbMix":0.09,"reverbDecay":2.0,"delayMix":0.08,"delayTime":0.4,"genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"pressureSwell172":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1192,"reverbMix":0.05,"reverbDecay":1.3,"delayMix":0.04,"delayTime":0.17,"genesisFx":{"low":-2,"mid":0,"high":0.6,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"graveWobble":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":47,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":763,"reverbMix":0.06,"reverbDecay":1.3,"delayMix":0.06,"delayTime":0.13,"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"ironFistBass":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":37,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":1166,"reverbMix":0.05,"reverbDecay":1.2,"delayMix":0.04,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":0.9,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"corruptedCircuit":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":40,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":1079,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.13,"delayTime":0.18,"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"velvetUndertow":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":20,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":480,"reverbMix":0.08,"reverbDecay":2.0,"delayMix":0.08,"delayTime":0.4,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.0,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"dreamDataBass":{"settings":{"origin":"pure","dbTextureMode":"filter","noiseType":"machine","noiseAmount":25,"dbTextureDepth":55,"dbTextureSmooth":60,"cutoff":1493,"reverbMix":0.09,"reverbDecay":1.3,"delayMix":0.04,"delayTime":0.2,"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"warm"}},"scene":"Pulsing electrical tone"},"nightstepRoller":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":855,"reverbMix":0.05,"reverbDecay":1.1,"delayMix":0.05,"delayTime":0.13,"genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"atlas_lucidStates_Soft_Lucidity":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":20,"dbTextureDepth":43,"dbTextureSmooth":80,"cutoff":498,"reverbMix":0.03,"reverbDecay":0.9,"delayMix":0.0,"delayTime":0.26,"voiceSpread":0,"stereoWidth":0,"genesisWidth":0,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.4,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_cityscapes_Underground_Current":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":563,"reverbMix":0.07,"reverbDecay":1.5,"delayMix":0.13,"delayTime":0.19,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"atlas_houseOfMemories_Floorboard_Heartbeat":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":21,"dbTextureDepth":43,"dbTextureSmooth":80,"cutoff":480,"reverbMix":0.03,"reverbDecay":0.9,"delayMix":0.0,"delayTime":0.26,"voiceSpread":0,"stereoWidth":0,"genesisWidth":0,"genesisFx":{"low":0,"mid":0,"high":-2.0,"spread":0,"space":"warm"}},"scene":"Soft grain and struck wood"},"atlas_neverEndingFields_Roots_Beneath_Earth":{"settings":{"origin":"ancient","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":23,"dbTextureDepth":43,"dbTextureSmooth":80,"cutoff":630,"reverbMix":0.03,"reverbDecay":0.9,"delayMix":0.0,"delayTime":0.27,"voiceSpread":0,"stereoWidth":0,"genesisWidth":0,"genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"atlas_castlesAndPonds_Moat_Below":{"settings":{"origin":"dream","dbTextureMode":"filter","noiseType":"air","noiseAmount":31,"dbTextureDepth":63,"dbTextureSmooth":65,"cutoff":544,"reverbMix":0.48,"reverbDecay":6.4,"delayMix":0.2,"delayTime":0.63,"genesisFx":{"low":0,"mid":0,"high":-1.9,"spread":0,"space":"warm"}},"scene":"Rippling watery movement"},"atlas_dreamMountainPeaks_Bedrock_Resonance":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":30,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":979,"reverbMix":0.07,"reverbDecay":1.5,"delayMix":0.05,"delayTime":0.18,"genesisFx":{"low":-2,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"atlas_secretSparkleCaverns_Crystal_Foundation":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":31,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":1075,"reverbMix":0.07,"reverbDecay":1.4,"delayMix":0.05,"delayTime":0.2,"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"atlas_mirrorWalking_Behind_the_Mirror":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":39,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":702,"reverbMix":0.11,"reverbDecay":2.3,"delayMix":0.09,"delayTime":0.43,"drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"}},"scene":"Offset reflection and unstable tuning"},"atlas_cozyDreams_Fireside_Low_Note":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":20,"dbTextureDepth":43,"dbTextureSmooth":80,"cutoff":480,"reverbMix":0.03,"reverbDecay":0.8,"delayMix":0.0,"delayTime":0.26,"voiceSpread":0,"stereoWidth":0,"genesisWidth":0,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.5,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Engine_at_Idle":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"machine","noiseAmount":63,"dbTextureDepth":77,"dbTextureSmooth":50,"cutoff":619,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.06,"delayTime":0.14,"genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"},"lfoRate":3.1,"lfoAmount":165},"scene":"Rhythmic motor pressure"},"atlas_fallingInReverse_Negative_Mass":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":31,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":854,"reverbMix":0.07,"reverbDecay":1.7,"delayMix":0.06,"delayTime":0.2,"genesisFx":{"low":-2,"mid":0,"high":0.3,"spread":0,"space":"warm"}},"scene":"Unstable weightless motion"},"atlas_timeSkip_Temporal_Anchor":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":40,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":672,"reverbMix":0.06,"reverbDecay":1.3,"delayMix":0.12,"delayTime":0.17,"genesisFx":{"low":0,"mid":0,"high":1.1,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Gentle_Pulse":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":20,"dbTextureDepth":43,"dbTextureSmooth":80,"cutoff":495,"reverbMix":0.03,"reverbDecay":0.8,"delayMix":0.0,"delayTime":0.26,"voiceSpread":0,"stereoWidth":0,"genesisWidth":0,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"}},"choir":{"dreamChoir":{"settings":{"attack":0.58,"release":2.6,"reverbMix":0.43,"reverbDecay":6.1,"delayMix":0.14,"masterVolume":0.65},"scene":"Soft breathing light"}},"textures":{"steelDrag":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":57,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":2292,"reverbMix":0.29,"reverbDecay":3.7,"delayMix":0.14,"delayTime":0.36,"gLfo2Wave":"sine","gLfo2Rate":0.7,"gLfo2Amount":180,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"ironKnock":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":72,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":932,"reverbMix":0.17,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.22,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"hollowFootfall":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":46,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":630,"reverbMix":0.56,"reverbDecay":6.7,"delayMix":0.21,"delayTime":0.66,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"wallScratches":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":48,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":1547,"reverbMix":0.31,"reverbDecay":4.0,"delayMix":0.15,"delayTime":0.35,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"abandonedVent":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":52,"dbTextureDepth":76,"dbTextureSmooth":65,"cutoff":1483,"reverbMix":0.64,"reverbDecay":6.9,"delayMix":0.17,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"deadChannel":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":2860,"reverbMix":0.13,"reverbDecay":2.0,"delayMix":0.14,"delayTime":0.2,"gLfo2Wave":"sine","gLfo2Rate":1.3,"gLfo2Amount":120,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"warm"}},"scene":"Unstable transmitted signal"},"factoryCorridor":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":72,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":1121,"reverbMix":0.49,"reverbDecay":5.5,"delayMix":0.2,"delayTime":0.47,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"shatteredMirror":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":59,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":4169,"reverbMix":0.52,"reverbDecay":5.6,"delayMix":0.24,"delayTime":0.45,"gLfo2Wave":"sine","gLfo2Rate":0.32,"gLfo2Amount":17,"gLfo2Dest":"pitch","decoherence":25,"waveFusionCurve":"smooth","drift":11,"spectralQuality":"eco","spectralTilt":4,"spectralMotion":41,"spectralStereo":63,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0.14},"genesisFx":{"low":0,"mid":0,"high":1.8,"spread":0,"space":"bright"},"voiceSpread":0},"scene":"Offset reflection and unstable tuning"},"atlas_lucidStates_Beyond_the_Window":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":52,"dbTextureDepth":76,"dbTextureSmooth":65,"cutoff":3260,"reverbMix":0.54,"reverbDecay":6.0,"delayMix":0.26,"delayTime":0.48,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"spectralQuality":"eco","spectralTilt":-9,"spectralMotion":31,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.3,"spread":0,"space":"bright"},"voiceSpread":0},"scene":"Breathing atmosphere"},"atlas_cityscapes_Ventilation_Shaft":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":72,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":923,"reverbMix":0.39,"reverbDecay":4.5,"delayMix":0.17,"delayTime":0.4,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.5,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"atlas_houseOfMemories_Wallpaper_Hiss":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":76,"dbTextureDepth":90,"dbTextureSmooth":67,"cutoff":1643,"reverbMix":0.45,"reverbDecay":4.9,"delayMix":0.12,"delayTime":0.54,"gLfo2Wave":"sine","gLfo2Rate":0.43,"gLfo2Amount":11,"gLfo2Dest":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.9,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"atlas_neverEndingFields_Grasswind":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":80,"dbTextureDepth":84,"dbTextureSmooth":65,"cutoff":2100,"reverbMix":0.57,"reverbDecay":6.4,"delayMix":0.16,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-0.1,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"},"atlas_castlesAndPonds_Stone_Hall_Drips":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"dust","noiseAmount":53,"dbTextureDepth":84,"dbTextureSmooth":65,"cutoff":1014,"reverbMix":0.37,"reverbDecay":4.6,"delayMix":0.17,"delayTime":0.54,"gLfo2Wave":"sine","gLfo2Rate":0.28,"gLfo2Amount":110,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.05,"flanger":0,"phaser":0.07},"genesisFx":{"low":0,"mid":0,"high":2.1,"spread":0,"space":"warm"},"dbRingMode":"track","delayFeedback":0.42},"scene":"Rippling watery movement"},"atlas_dreamMountainPeaks_Glacial_Draft":{"settings":{"origin":"glass","dbTextureMode":"layer","noiseType":"air","noiseAmount":44,"dbTextureDepth":75,"dbTextureSmooth":65,"cutoff":2029,"reverbMix":0.64,"reverbDecay":7.1,"delayMix":0.17,"delayTime":0.73,"gLfo2Wave":"sine","gLfo2Rate":0.21,"gLfo2Amount":65,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"genesisModFx":{"chorus":0.05,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":1.5,"spread":0,"space":"bright"}},"scene":"Thin icy air and bright reflections"},"atlas_secretSparkleCaverns_Selenite_Scratches":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":47,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":4615,"reverbMix":0.51,"reverbDecay":5.9,"delayMix":0.25,"delayTime":0.47,"gLfo2Wave":"sine","gLfo2Rate":0.35,"gLfo2Amount":60,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":8,"genesisFx":{"low":0,"mid":0,"high":1.8,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"atlas_mirrorWalking_Cracked_Looking_Glass":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":62,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":2758,"reverbMix":0.17,"reverbDecay":2.3,"delayMix":0.15,"delayTime":0.23,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":1.1,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"atlas_cozyDreams_Soft_Quilt_Air":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":31,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1220,"reverbMix":0.36,"reverbDecay":4.1,"delayMix":0.1,"delayTime":0.46,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":55,"gLfo2Dest":"filter","drift":4,"waveFusionCurve":"smooth","genesisModFx":{"chorus":0.12,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Road_Noise":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"machine","noiseAmount":75,"dbTextureDepth":86,"dbTextureSmooth":50,"cutoff":1450,"reverbMix":0.28,"reverbDecay":3.5,"delayMix":0.14,"delayTime":0.31,"gLfo2Wave":"sine","gLfo2Rate":1.2,"gLfo2Amount":210,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.0,"spread":0,"space":"warm"},"filterType":"lowpass"},"scene":"Rhythmic motor pressure"},"atlas_fallingInReverse_Air_Without_Floor":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":3610,"reverbMix":0.58,"reverbDecay":6.4,"delayMix":0.26,"delayTime":0.49,"gLfo2Wave":"sine","gLfo2Rate":0.19,"gLfo2Amount":13,"gLfo2Dest":"pitch","decoherence":17,"waveFusionCurve":"smooth","spectralQuality":"eco","spectralTilt":-5,"spectralMotion":41,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"bright"},"voiceSpread":0},"scene":"Unstable weightless motion"},"atlas_timeSkip_Tape_Jump":{"settings":{"origin":"pure","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":62,"dbTextureDepth":82,"dbTextureSmooth":28,"cutoff":2582,"reverbMix":0.17,"reverbDecay":2.2,"delayMix":0.15,"delayTime":0.22,"gLfo2Wave":"sine","gLfo2Rate":2.3,"gLfo2Amount":200,"gLfo2Dest":"filter","decoherence":17,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":9,"dbSHDepth":51,"dbSHDestination":"pitch"},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Quiet_Breathing":{"settings":{"origin":"dream","dbTextureMode":"layer","noiseType":"air","noiseAmount":52,"dbTextureDepth":76,"dbTextureSmooth":65,"cutoff":1074,"reverbMix":0.36,"reverbDecay":4.3,"delayMix":0.11,"delayTime":0.46,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":75,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":false,"deepDreamOrbit":true,"genesisFx":{"low":0,"mid":0,"high":-2.1,"spread":0,"space":"warm"}},"scene":"Breathing atmosphere"}},"arpeggiator":{"atlas_lucidStates_Dream_Sequence":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":62,"dbTextureSmooth":53,"cutoff":2548,"reverbMix":0.25,"reverbDecay":3.4,"delayMix":0.28,"delayTime":0.35,"waveFusionCurve":"bright","presence":8,"genesisFx":{"low":0,"mid":0,"high":0.8,"spread":0,"space":"bright"},"arpEnabled":true,"arpMode":"up","arpRate":3,"arpGate":0.62,"arpTempo":138,"arpLatch":false},"scene":"Luminous fractured partials"},"atlas_cityscapes_Crosswalk_at_Infinity":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":35,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":1553,"reverbMix":0.12,"reverbDecay":1.6,"delayMix":0.14,"delayTime":0.27,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"arpEnabled":true,"arpMode":"updown","arpRate":3,"arpGate":0.43,"arpTempo":128,"arpLatch":false},"scene":"Electric light and reflected motion"},"atlas_houseOfMemories_Staircase_Repetition":{"settings":{"origin":"vintage","dbTextureMode":"layer","noiseType":"dust","noiseAmount":23,"dbTextureDepth":62,"dbTextureSmooth":65,"cutoff":1813,"reverbMix":0.23,"reverbDecay":3.0,"delayMix":0.14,"delayTime":0.44,"genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"up","arpRate":1,"arpGate":0.72,"arpTempo":82,"arpLatch":false},"scene":"Soft grain and struck wood"},"atlas_neverEndingFields_Fireflies_by_the_Road":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":29,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":4829,"reverbMix":0.46,"reverbDecay":5.6,"delayMix":0.26,"delayTime":0.68,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"arpEnabled":true,"arpMode":"random","arpRate":2,"arpGate":0.58,"arpTempo":88,"arpLatch":false},"scene":"Soft breathing light"},"atlas_castlesAndPonds_Court_of_Lanterns":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":34,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":4014,"reverbMix":0.45,"reverbDecay":5.4,"delayMix":0.25,"delayTime":0.67,"waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"down","arpRate":2,"arpGate":0.7,"arpTempo":94,"arpLatch":false},"scene":"Resonant stone and distant space"},"atlas_dreamMountainPeaks_Cloudstep_Ascension":{"settings":{"origin":"cosmic","dbTextureMode":"harmonic","noiseType":"cosmic","noiseAmount":28,"dbTextureDepth":58,"dbTextureSmooth":65,"cutoff":2868,"reverbMix":0.25,"reverbDecay":3.4,"delayMix":0.27,"delayTime":0.35,"genesisFx":{"low":0,"mid":0,"high":1.7,"spread":0,"space":"bright"},"arpEnabled":true,"arpMode":"up","arpRate":1,"arpGate":0.74,"arpTempo":132,"arpLatch":false},"scene":"Expansive bright rising light"},"atlas_secretSparkleCaverns_Crystal_Rain_Sequence":{"settings":{"origin":"glass","dbTextureMode":"layer","noiseType":"dust","noiseAmount":16,"dbTextureDepth":45,"dbTextureSmooth":40,"cutoff":5558,"reverbMix":0.47,"reverbDecay":5.6,"delayMix":0.26,"delayTime":0.69,"waveFusionCurve":"bright","presence":0,"genesisFx":{"low":0,"mid":0,"high":2.5,"spread":0,"space":"bright"},"arpEnabled":true,"arpMode":"updown","arpRate":4,"arpGate":0.6,"arpTempo":108,"arpLatch":false,"attack":0.01,"decay":0.12,"release":0.08,"fmAmount":13,"fmDecay":0.12,"fmRelease":0.07,"filterEnvRelease":0.08},"scene":"Sparkling mineral transients"},"atlas_mirrorWalking_Double_Exposure":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":43,"dbTextureDepth":72,"dbTextureSmooth":58,"cutoff":1603,"reverbMix":0.34,"reverbDecay":4.2,"delayMix":0.24,"delayTime":0.56,"drift":11,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"asPlayed","arpRate":3,"arpGate":0.58,"arpTempo":76,"arpLatch":false},"scene":"Offset reflection and unstable tuning"},"atlas_cozyDreams_Nightlight_Carousel":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1837,"reverbMix":0.17,"reverbDecay":2.3,"delayMix":0.11,"delayTime":0.37,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"updown","arpRate":1,"arpGate":0.79,"arpTempo":74,"arpLatch":false},"scene":"Rounded intimate warmth"},"atlas_infiniteCarRide_Lane_Markers_Forever":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":39,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1200,"reverbMix":0.13,"reverbDecay":1.7,"delayMix":0.14,"delayTime":0.28,"genesisFx":{"low":0,"mid":0,"high":-0.1,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"up","arpRate":2,"arpGate":0.55,"arpTempo":124,"arpLatch":false},"scene":"Rhythmic motor pressure"},"atlas_fallingInReverse_Inverse_Cascade":{"settings":{"origin":"cosmic","dbTextureMode":"pitch","noiseType":"cosmic","noiseAmount":34,"dbTextureDepth":61,"dbTextureSmooth":72,"cutoff":2389,"reverbMix":0.15,"reverbDecay":2.1,"delayMix":0.16,"delayTime":0.27,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"up","arpRate":3,"arpGate":0.48,"arpTempo":172,"arpLatch":false},"scene":"Unstable weightless motion"},"atlas_timeSkip_Lost_Frame_Loop":{"settings":{"origin":"pure","dbTextureMode":"layer","noiseType":"dust","noiseAmount":18,"dbTextureDepth":45,"dbTextureSmooth":55,"cutoff":3149,"reverbMix":0.12,"reverbDecay":1.5,"delayMix":0.12,"delayTime":0.2,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"asPlayed","arpRate":4,"arpGate":0.58,"arpTempo":174,"arpLatch":false,"release":0.04,"filterEnvRelease":0.04,"fmRelease":0.06,"fmAmount":6,"deepDreamOrbit":false,"presence":0,"voiceSpread":0},"scene":"Fractured electronic fragments"},"atlas_sensualExperience_Slow_Circles":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":1144,"reverbMix":0.29,"reverbDecay":3.5,"delayMix":0.2,"delayTime":0.48,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"},"arpEnabled":true,"arpMode":"updown","arpRate":2,"arpGate":0.79,"arpTempo":72,"arpLatch":false},"scene":"Rounded intimate warmth"}},"industrial":{"industrialIronPulse":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":37,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":808,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.05,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"},"dbGateBpm":128,"dbGateDivision":"8","dbGateDepth":65,"dbGateDuty":42},"scene":"Metallic friction and instability"},"industrialConcreteHeartbeat":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":629,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.05,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":-1.7,"spread":0,"space":"warm"},"dbGateBpm":110,"dbGateDivision":"4","dbGateDepth":78,"dbGateDuty":32,"dbPitchEnvEnabled":true,"dbPitchEnvAmount":12,"dbPitchEnvDecay":0.12},"scene":"Rhythmic motor pressure"},"industrialBlackCircuit":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":40,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":1049,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.05,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":11,"dbSHDepth":22,"dbSHDestination":"filter","dbDriveCharacter":"fold"},"scene":"Fractured electronic fragments"},"industrialFactorySub":{"settings":{"origin":"hollow","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":22,"dbTextureDepth":45,"dbTextureSmooth":78,"cutoff":400,"reverbMix":0.06,"reverbDecay":1.3,"delayMix":0.05,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":-2.4,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","subLevel":45,"oscBLevel":0.17,"dbGateEnabled":false},"scene":"Dark sub-surface pressure"},"industrialVoltageStomp":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":37,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":1277,"reverbMix":0.05,"reverbDecay":1.2,"delayMix":0.04,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":2.1,"spread":0,"space":"warm"},"dbGateBpm":138,"dbGateDivision":"16","dbGateDepth":72,"dbDriveCharacter":"hard","dbDriveMix":48},"scene":"Metallic friction and instability"},"industrialRustline":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":67,"dbTextureDepth":79,"dbTextureSmooth":42,"cutoff":630,"reverbMix":0.06,"reverbDecay":1.4,"delayMix":0.13,"delayTime":0.18,"genesisFx":{"low":0,"mid":0,"high":0.6,"spread":0,"space":"warm"},"resonance":7.8,"dbDriveCharacter":"fold","dbDriveAmount":32,"dbDriveMix":30,"dbRingEnabled":true,"dbRingDepth":24},"scene":"Organic machine movement"},"industrialPressureValve":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":35,"dbTextureDepth":67,"dbTextureSmooth":67,"cutoff":879,"reverbMix":0.07,"reverbDecay":1.5,"delayMix":0.05,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"},"dbGateBpm":126,"dbGateDivision":"8","dbGateDuty":70,"filterEnvAmount":31},"scene":"Rhythmic motor pressure"},"industrialMidnightAssembly":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":27,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":498,"reverbMix":0.1,"reverbDecay":2.4,"delayMix":0.09,"delayTime":0.46,"genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"industrialIonDischarge":{"settings":{"origin":"pure","dbTextureMode":"pitch","noiseType":"machine","noiseAmount":30,"dbTextureDepth":57,"dbTextureSmooth":27,"cutoff":7139,"reverbMix":0.09,"reverbDecay":1.4,"delayMix":0.14,"delayTime":0.17,"genesisFx":{"low":0,"mid":0,"high":1.3,"spread":0,"space":"bright"},"dbPitchEnvAmount":36,"dbPitchEnvDecay":0.15,"dbPitchEnvCurve":"exponential"},"scene":"Short electronic energy discharge"},"industrialPhotonRicochet":{"settings":{"origin":"pure","dbTextureMode":"pitch","noiseType":"machine","noiseAmount":30,"dbTextureDepth":57,"dbTextureSmooth":27,"cutoff":7845,"reverbMix":0.13,"reverbDecay":2.1,"delayMix":0.38,"delayTime":0.18,"genesisFx":{"low":0,"mid":0,"high":2.0,"spread":0,"space":"bright"},"dbPitchEnvAmount":-24,"dbPitchEnvDecay":0.23,"delayFeedback":0.43},"scene":"Short electronic energy discharge"},"industrialArcFlash":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":42,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":9013,"reverbMix":0.07,"reverbDecay":1.2,"delayMix":0.11,"delayTime":0.17,"genesisFx":{"low":0,"mid":0,"high":2.2,"spread":0,"space":"bright"},"dbPitchEnvAmount":48,"dbPitchEnvDecay":0.065,"dbDriveEnabled":true,"dbDriveCharacter":"hard","dbDriveMix":29},"scene":"Metallic friction and instability"},"industrialSatellitePing":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":38,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":5101,"reverbMix":0.1,"reverbDecay":1.5,"delayMix":0.28,"delayTime":0.18,"genesisFx":{"low":0,"mid":0,"high":1.5,"spread":0,"space":"bright"}},"scene":"Unstable transmitted signal"},"industrialPlasmaNeedle":{"settings":{"origin":"pure","dbTextureMode":"pitch","noiseType":"machine","noiseAmount":30,"dbTextureDepth":57,"dbTextureSmooth":27,"cutoff":2200,"reverbMix":0.08,"reverbDecay":1.3,"delayMix":0.12,"delayTime":0.17,"genesisFx":{"low":0,"mid":0,"high":2.7,"spread":0,"space":"bright"},"dbPitchEnvAmount":-24,"dbPitchEnvDecay":0.18,"filterType":"bandpass","resonance":2.2,"fmAmount":18},"scene":"Short electronic energy discharge"},"industrialRetroTerminal":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":35,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":3729,"reverbMix":0.07,"reverbDecay":1.1,"delayMix":0.09,"delayTime":0.14,"drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.1,"spread":0,"space":"warm"}},"scene":"Worn memory and tape drift"},"industrialQuantumBurst":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":45,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":8203,"reverbMix":0.1,"reverbDecay":1.6,"delayMix":0.15,"delayTime":0.19,"genesisFx":{"low":0,"mid":0,"high":1.2,"spread":0,"space":"bright"},"dbPitchEnvAmount":21,"dbPitchEnvDecay":0.18,"dbSHEnabled":true,"dbSHRate":23,"dbSHDepth":36,"dbSHDestination":"pitch"},"scene":"Fractured electronic fragments"},"industrialAlienTransponder":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":2470,"reverbMix":0.14,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.26,"lfoRate":1.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":-0.4,"spread":0,"space":"warm"}},"scene":"Unstable transmitted signal"},"industrialHydraulicBeast":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"machine","noiseAmount":78,"dbTextureDepth":82,"dbTextureSmooth":66,"cutoff":630,"reverbMix":0.12,"reverbDecay":2.4,"delayMix":0.09,"delayTime":0.24,"genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"},"filterEnvAmount":25},"scene":"Organic machine movement"},"industrialServoPredator":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":1815,"reverbMix":0.11,"reverbDecay":2.1,"delayMix":0.08,"delayTime":0.21,"genesisFx":{"low":0,"mid":0,"high":0.7,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":5.5,"dbSHDepth":24,"dbSHDestination":"filter","fmRatio":2.3},"scene":"Unstable transmitted signal"},"industrialGrindingTitan":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":2183,"reverbMix":0.26,"reverbDecay":3.9,"delayMix":0.15,"delayTime":0.38,"lfoRate":0.7,"lfoAmount":180,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":0.3,"spread":0,"space":"warm"},"dbRingMode":"fixed","dbRingFrequency":81,"dbRingDepth":52,"dbDriveCharacter":"fold"},"scene":"Metallic friction and instability"},"industrialPistonWraith":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":49,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":951,"reverbMix":0.11,"reverbDecay":2.2,"delayMix":0.08,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":-0.8,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateBpm":117,"dbGateDivision":"8","dbGateDuty":32,"dbGateDepth":62},"scene":"Rhythmic motor pressure"},"industrialSteelLeviathan":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":630,"reverbMix":0.53,"reverbDecay":7.2,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.16,"gLfo2Amount":100,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisModFx":{"chorus":0,"flanger":0,"phaser":0},"genesisFx":{"low":0,"mid":0,"high":-1.7,"spread":0,"space":"warm"},"spectralEnabled":true,"spectralLevel":27,"spectralMorph":52,"spectralTilt":-48,"spectralMotion":22,"spectralStretch":18,"spectralQuality":"eco"},"scene":"Resonant stone and distant space"},"industrialCorruptMemory":{"settings":{"origin":"vintage","dbTextureMode":"pitch","noiseType":"dust","noiseAmount":44,"dbTextureDepth":61,"dbTextureSmooth":67,"cutoff":2078,"reverbMix":0.11,"reverbDecay":2.0,"delayMix":0.13,"delayTime":0.2,"lfoRate":0.43,"lfoAmount":11,"lfoDestination":"pitch","drift":8,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":4.5,"dbSHDepth":44,"dbSHDestination":"pitch"},"scene":"Worn memory and tape drift"},"industrialBrokenProtocol":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":3297,"reverbMix":0.1,"reverbDecay":1.8,"delayMix":0.12,"delayTime":0.18,"lfoRate":2.3,"lfoAmount":200,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":13,"dbSHDepth":58,"dbSHDestination":"pitch"},"scene":"Fractured electronic fragments"},"industrialBitstorm":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":3569,"reverbMix":0.09,"reverbDecay":1.6,"delayMix":0.11,"delayTime":0.18,"lfoRate":2.3,"lfoAmount":200,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":2.2,"spread":0,"space":"warm"},"dbSHEnabled":true,"dbSHRate":28,"dbSHDepth":40,"dbSHDestination":"filter","dbGateEnabled":true,"dbGateDivision":"16t","dbGateDepth":75},"scene":"Fractured electronic fragments"},"industrialGhostInTheRelay":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":2478,"reverbMix":0.15,"reverbDecay":2.7,"delayMix":0.32,"delayTime":0.27,"lfoRate":1.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":-1.4,"spread":0,"space":"warm"},"dbGateEnabled":true,"dbGateDivision":"4","dbGateDepth":83,"dbGateDuty":22,"delayFeedback":0.36},"scene":"Unstable transmitted signal"},"industrialNocturnalSignal":{"settings":{"origin":"hollow","dbTextureMode":"pitch","noiseType":"dark","noiseAmount":37,"dbTextureDepth":60,"dbTextureSmooth":76,"cutoff":1836,"reverbMix":0.36,"reverbDecay":5.0,"delayMix":0.33,"delayTime":0.55,"genesisFx":{"low":0,"mid":0,"high":-1.5,"spread":0,"space":"warm"}},"scene":"Uneasy detuned shadow"},"industrialObsidianSiren":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":3978,"reverbMix":0.13,"reverbDecay":2.2,"delayMix":0.15,"delayTime":0.25,"genesisFx":{"low":0,"mid":0,"high":2.0,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"industrialNeonFuneral":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":1754,"reverbMix":0.38,"reverbDecay":5.1,"delayMix":0.34,"delayTime":0.56,"genesisFx":{"low":0,"mid":0,"high":-1.2,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"industrialViralTransmission":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":4456,"reverbMix":0.13,"reverbDecay":2.1,"delayMix":0.15,"delayTime":0.23,"genesisFx":{"low":0,"mid":0,"high":1.6,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"industrialCathedralCircuit":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":5139,"reverbMix":0.25,"reverbDecay":3.4,"delayMix":0.26,"delayTime":0.31,"lfoRate":0.16,"lfoAmount":100,"lfoDestination":"filter","waveFusionCurve":"deep","presence":7,"genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"industrialShadowVoltage":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":52,"dbTextureDepth":68,"dbTextureSmooth":39,"cutoff":3102,"reverbMix":0.13,"reverbDecay":1.9,"delayMix":0.13,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"warm"}},"scene":"Metallic friction and instability"},"industrialAbandonedFoundry":{"settings":{"origin":"ancient","dbTextureMode":"fusion","noiseType":"machine","noiseAmount":65,"dbTextureDepth":76,"dbTextureSmooth":44,"cutoff":1139,"reverbMix":0.43,"reverbDecay":5.5,"delayMix":0.2,"delayTime":0.47,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Organic machine movement"},"industrialTransformerHum":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"machine","noiseAmount":57,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":485,"reverbMix":0.52,"reverbDecay":6.6,"delayMix":0.2,"delayTime":0.64,"gLfo2Wave":"sine","gLfo2Rate":1.2,"gLfo2Amount":210,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-2.1,"spread":0,"space":"warm"},"waveform":"sine","waveformB":"triangle","oscBDetune":2,"dbRingEnabled":true,"dbRingFrequency":60,"dbRingDepth":38},"scene":"Rhythmic motor pressure"},"industrialMetalRain":{"settings":{"origin":"ancient","dbTextureMode":"layer","noiseType":"dust","noiseAmount":75,"dbTextureDepth":87,"dbTextureSmooth":39,"cutoff":991,"reverbMix":0.34,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.42,"lfoRate":0.7,"lfoAmount":180,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":1.9,"spread":0,"space":"warm"},"dbRingEnabled":true,"dbRingMode":"track","dbRingDepth":53},"scene":"Metallic friction and instability"},"industrialStaticCorridor":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":2607,"reverbMix":0.19,"reverbDecay":2.6,"delayMix":0.18,"delayTime":0.26,"lfoRate":1.3,"lfoAmount":120,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":0.4,"spread":0,"space":"warm"}},"scene":"Unstable transmitted signal"},"industrialCoolingReactor":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"machine","noiseAmount":74,"dbTextureDepth":85,"dbTextureSmooth":75,"cutoff":971,"reverbMix":0.42,"reverbDecay":5.2,"delayMix":0.2,"delayTime":0.46,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.8,"spread":0,"space":"warm"},"filterEnvAmount":-18,"filterEnvAttack":1.1,"filterEnvDecay":1.8},"scene":"Organic machine movement"},"industrialConveyorGhost":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":49,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1257,"reverbMix":0.39,"reverbDecay":4.8,"delayMix":0.19,"delayTime":0.43,"gLfo2Wave":"sine","gLfo2Rate":1.2,"gLfo2Amount":210,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-0.5,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"industrialMagneticStorm":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"dust","noiseAmount":56,"dbTextureDepth":72,"dbTextureSmooth":28,"cutoff":2531,"reverbMix":0.36,"reverbDecay":4.5,"delayMix":0.17,"delayTime":0.42,"lfoRate":2.3,"lfoAmount":200,"lfoDestination":"filter","genesisFx":{"low":0,"mid":0,"high":1.0,"spread":0,"space":"warm"}},"scene":"Fractured electronic fragments"},"industrialVacuumChamber":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":90,"cutoff":360,"reverbMix":0.55,"reverbDecay":6.6,"delayMix":0.21,"delayTime":0.65,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-2.3,"spread":0,"space":"warm"},"filterType":"lowpass","coherence":34},"scene":"Dark sub-surface pressure"},"industrialFracturedAntenna":{"settings":{"origin":"pure","dbTextureMode":"fusion","noiseType":"cosmic","noiseAmount":47,"dbTextureDepth":68,"dbTextureSmooth":38,"cutoff":4483,"reverbMix":0.51,"reverbDecay":5.9,"delayMix":0.26,"delayTime":0.48,"gLfo2Wave":"sine","gLfo2Rate":1.3,"gLfo2Amount":120,"gLfo2Dest":"filter","spectralQuality":"eco","spectralTilt":4,"spectralMotion":31,"spectralStereo":63,"genesisFx":{"low":0,"mid":0,"high":1.7,"spread":0,"space":"bright"},"voiceSpread":0,"spectralEnabled":true,"spectralLevel":34,"spectralChaos":38,"spectralDispersion":42},"scene":"Unstable transmitted signal"},"industrialLastMachineAwake":{"settings":{"origin":"ancient","dbTextureMode":"harmonic","noiseType":"machine","noiseAmount":78,"dbTextureDepth":77,"dbTextureSmooth":44,"cutoff":630,"reverbMix":0.63,"reverbDecay":7.6,"delayMix":0.22,"delayTime":0.68,"gLfo2Wave":"sine","gLfo2Rate":0.65,"gLfo2Amount":220,"gLfo2Dest":"filter","genesisFx":{"low":0,"mid":0,"high":-1.6,"spread":0,"space":"warm"},"lfoRate":0.14,"lfoAmount":190,"deepDreamOrbit":true},"scene":"Organic machine movement"},"genesisShowcase1":{"settings":{"origin":"hollow","dbTextureMode":"filter","noiseType":"dark","noiseAmount":55,"dbTextureDepth":72,"dbTextureSmooth":78,"cutoff":391,"reverbMix":0.57,"reverbDecay":7.9,"delayMix":0.28,"delayTime":0.7,"gLfo2Wave":"sine","gLfo2Rate":0.2,"gLfo2Amount":145,"gLfo2Dest":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":-1,"mid":0,"high":-2.2,"spread":0,"space":"warm"}},"scene":"Dark sub-surface pressure"},"genesisShowcase2":{"settings":{"origin":"vintage","dbTextureMode":"harmonic","noiseType":"dark","noiseAmount":20,"dbTextureDepth":52,"dbTextureSmooth":82,"cutoff":512,"reverbMix":0.1,"reverbDecay":2.3,"delayMix":0.09,"delayTime":0.44,"drift":4,"waveFusionCurve":"smooth","genesisFx":{"low":0,"mid":0,"high":-1.3,"spread":0,"space":"warm"}},"scene":"Rounded intimate warmth"},"genesisShowcase3":{"settings":{"origin":"glass","dbTextureMode":"filter","noiseType":"cosmic","noiseAmount":44,"dbTextureDepth":58,"dbTextureSmooth":53,"cutoff":4678,"reverbMix":0.2,"reverbDecay":3.1,"delayMix":0.25,"delayTime":0.31,"lfoRate":0.45,"lfoAmount":180,"lfoDestination":"filter","genesisFx":{"low":-3,"mid":0,"high":1.1,"spread":0,"space":"bright"}},"scene":"Electric light and reflected motion"},"genesisShowcase4":{"settings":{"origin":"glass","dbTextureMode":"harmonic","noiseType":"dust","noiseAmount":43,"dbTextureDepth":57,"dbTextureSmooth":40,"cutoff":4065,"reverbMix":0.46,"reverbDecay":5.0,"delayMix":0.26,"delayTime":0.42,"gLfo2Wave":"sine","gLfo2Rate":0.35,"gLfo2Amount":60,"gLfo2Dest":"filter","waveFusionCurve":"bright","presence":26,"genesisFx":{"low":0,"mid":0,"high":1.1,"spread":0,"space":"bright"}},"scene":"Sparkling mineral transients"},"genesisShowcase5":{"settings":{"origin":"ancient","dbTextureMode":"filter","noiseType":"dark","noiseAmount":42,"dbTextureDepth":62,"dbTextureSmooth":76,"cutoff":1644,"reverbMix":0.33,"reverbDecay":4.4,"delayMix":0.17,"delayTime":0.42,"lfoRate":0.16,"lfoAmount":100,"lfoDestination":"filter","waveFusionCurve":"deep","presence":0,"genesisFx":{"low":0,"mid":0,"high":-0.6,"spread":0,"space":"warm"}},"scene":"Resonant stone and distant space"},"genesisShowcase6":{"settings":{"origin":"vintage","dbTextureMode":"filter","noiseType":"machine","noiseAmount":49,"dbTextureDepth":67,"dbTextureSmooth":50,"cutoff":1395,"reverbMix":0.18,"reverbDecay":2.3,"delayMix":0.11,"delayTime":0.27,"genesisFx":{"low":0,"mid":0,"high":0.3,"spread":0,"space":"warm"}},"scene":"Rhythmic motor pressure"},"genesisShowcase7":{"settings":{"origin":"pure","dbTextureMode":"pitch","noiseType":"machine","noiseAmount":30,"dbTextureDepth":57,"dbTextureSmooth":27,"cutoff":8278,"reverbMix":0.12,"reverbDecay":1.8,"delayMix":0.17,"delayTime":0.22,"genesisFx":{"low":0,"mid":0,"high":1.5,"spread":0,"space":"bright"}},"scene":"Short electronic energy discharge"},"genesisShowcase8":{"settings":{"origin":"dream","dbTextureMode":"harmonic","noiseType":"air","noiseAmount":36,"dbTextureDepth":55,"dbTextureSmooth":76,"cutoff":2617,"reverbMix":0.63,"reverbDecay":7.0,"delayMix":0.22,"delayTime":0.58,"gLfo2Wave":"sine","gLfo2Rate":0.24,"gLfo2Amount":95,"gLfo2Dest":"filter","coherence":22,"dreamMorphMotion":true,"deepDreamOrbit":true,"genesisModFx":{"chorus":0.12,"phaser":0,"flanger":0},"genesisFx":{"low":0,"mid":0,"high":0.9,"spread":0.12,"space":"warm"}},"scene":"Soft breathing light"}}};
for (const [bank, entries] of Object.entries(dbDreamImprintVoicings)) {
 for (const [id, design] of Object.entries(entries)) {
  const patch=presetBanks[bank]?.[id];
  if (!patch) throw Error('Dream Imprint missing: '+bank+':'+id);
  patch.settings={...patch.settings,...design.settings};
  patch.description=[patch.description,design.scene].filter(Boolean).join(' · ');
 }
}

// Analog Genesis showcase — authored lightweight voices, not hardware sample copies.
const agShowcase=[
 ['analogMemories','Analog Memories','Atmosphere','Soft, slow luminous analog pad',{waveform:'triangle',waveformB:'sine',waveFusion:38,oscBLevel:.48,oscBSemitone:0,oscBDetune:10,subLevel:0,attack:.82,decay:1.45,sustain:.82,release:1.10,cutoff:1900,resonance:.6,agFilter:'velvet',agDrift:35,agVariation:30,agSaturation:16,stereoWidth:48,lfoRate:.3,lfoAmount:130,lfoDestination:'filter',reverbMix:.30,reverbDecay:3.8,delayMix:.05,genesisModFx:{chorus:.22,phaser:0,flanger:0}}],
 ['tangerineHorizon','Tangerine Horizon','Electronic','Bright syncopation-ready pulse pluck with octave glints',{waveform:'square',waveformB:'triangle',waveFusion:22,oscBLevel:.38,oscBOctave:1,oscBDetune:2,subLevel:0,agPulseWidth:26,agPwmDepth:35,agPwmRate:.8,agFilter:'classic',agDrift:14,agSaturation:12,cutoff:1550,resonance:2.6,attack:.01,decay:.23,sustain:.12,release:.14,filterEnvAmount:23,filterEnvAttack:.004,filterEnvDecay:.17,filterEnvSustain:0,filterEnvRelease:.12,filterKeyTrack:40,delayMix:.21,delayTime:.30,delayFeedback:.23,reverbMix:.12,masterVolume:.24}],
 ['velvetStrings','Velvet Strings','Cinematic Soundtrack','Bright, sweeping PWM ensemble strings',{waveform:'square',waveformB:'sawtooth',waveFusion:43,oscBLevel:.57,oscBOctave:1,oscBDetune:12,subLevel:0,agPulseWidth:47,agPwmDepth:80,agPwmRate:.24,agDrift:41,agVariation:40,agFilter:'classic',agSaturation:10,filterType:'highpass',cutoff:240,resonance:.65,filterKeyTrack:24,attack:.32,decay:1.1,sustain:.90,release:.70,stereoWidth:65,genesisModFx:{chorus:.34,phaser:.08,flanger:0},reverbMix:.23,reverbDecay:3.4,delayMix:0,masterVolume:.12}],
 ['midnightCircuit','Midnight Circuit','Industrial','Deep dry resonant analog bass with a snapping filter',{waveform:'sawtooth',waveformB:'square',waveFusion:24,oscBLevel:.50,oscAOctave:-1,oscBOctave:-1,subLevel:35,oscBDetune:1,agDrift:8,agVariation:12,agFilter:'ladder',agSaturation:56,cutoff:390,resonance:5.2,filterEnvAmount:31,filterEnvAttack:.003,filterEnvDecay:.20,filterEnvSustain:.10,filterEnvRelease:.08,filterKeyTrack:12,attack:.01,decay:.25,sustain:.66,release:.09,stereoWidth:0,reverbMix:.02,delayMix:0,masterVolume:.15}],
 ['filmReelKeys','Film Reel Keys','Hip Hop','Percussive electric keys with a decaying bell-like tine',{waveform:'sine',waveformB:'triangle',waveFusion:29,oscBLevel:.40,oscBOctave:1,oscBDetune:-3,subLevel:0,agDrift:23,agVariation:28,agFilter:'velvet',agSaturation:8,cutoff:4200,resonance:.5,attack:.01,decay:.46,sustain:.10,release:.24,filterEnvAmount:4,filterEnvDecay:.22,filterEnvSustain:0,fmAmount:26,fmRatio:3,fmAttack:.01,fmDecay:.18,fmSustain:0,fmRelease:.10,lfoRate:4.2,lfoAmount:620,lfoDestination:'volume',genesisModFx:{chorus:.12,phaser:0,flanger:0},reverbMix:.14,delayMix:0,masterVolume:.23}],
 ['amberTransmission','Amber Transmission','Trance','Focused nasal pulse lead with expressive vibrato and pitch scoop',{waveform:'square',waveformB:'sine',waveFusion:12,oscBLevel:.22,oscBDetune:0,subLevel:0,agPulseWidth:20,agPwmDepth:14,agPwmRate:1.15,agDrift:10,agVariation:15,agFilter:'classic',agSaturation:29,filterType:'bandpass',cutoff:1250,resonance:2.5,filterKeyTrack:70,attack:.045,decay:.35,sustain:.83,release:.19,dbPitchEnvEnabled:true,dbPitchEnvAmount:-2,dbPitchEnvAttack:0,dbPitchEnvDecay:.09,dbPitchEnvCurve:'exponential',lfoRate:5.1,lfoAmount:2,lfoDestination:'pitch',delayMix:.26,delayTime:.29,delayFeedback:.26,reverbMix:.10,masterVolume:.20}],
 ['clockworkSun','Clockwork Sun','Techno','Tight resonant saw sequence with quick filter clicks',{waveform:'sawtooth',waveformB:'sine',waveFusion:10,oscBLevel:.18,oscBDetune:0,subLevel:0,agPwmDepth:0,agDrift:0,agVariation:12,agFilter:'ladder',agSaturation:27,cutoff:690,resonance:4.1,filterEnvAmount:28,filterEnvAttack:.003,filterEnvDecay:.065,filterEnvSustain:.05,filterEnvRelease:.035,attack:.01,decay:.075,sustain:.12,release:.035,arpEnabled:true,arpRate:3,arpTempo:116,arpGate:.64,arpMode:'updown',stereoWidth:0,reverbMix:.08,delayMix:.17,delayTime:.26,delayFeedback:.22,masterVolume:.23}],
 ['dreamsOnTape','Dreams on Tape','Witch House','Unstable dark detuned fifth drone with slow tape-like tremolo',{waveform:'triangle',waveformB:'sawtooth',waveFusion:65,oscBLevel:.50,oscBOctave:-1,oscBSemitone:7,oscBDetune:-17,subLevel:12,agDrift:85,agVariation:65,agFilter:'velvet',agSaturation:38,filterType:'lowpass',cutoff:760,resonance:1.1,filterKeyTrack:0,attack:.22,decay:1.45,sustain:.73,release:.85,lfoRate:.6,lfoAmount:3,lfoDestination:'pitch',gLfo2Rate:1.3,gLfo2Amount:1100,gLfo2Dest:'volume',noiseType:'dark',noiseAmount:18,dbTextureMode:'layer',dbTextureDepth:55,stereoWidth:55,genesisModFx:{chorus:.19,phaser:.14,flanger:0},reverbMix:.32,reverbDecay:4.2,delayMix:.19,delayTime:.53,delayFeedback:.27,masterVolume:.15}]
];
presetBanks.analog={};
for(const [id,name,genre,role,settings] of agShowcase){presetBanks.analog[id]={key:id,name,engine:'synth',category:'analog',collection:'Analog Genesis · Organic Circuit Character',genre,designRole:role,description:role,dbFactoryBank:'analog',dbFactoryId:'analog:'+id,recommendedOctave:0,settings:dbReleaseCompletePatch({agEnabled:true,agDrift:25,agVariation:30,agSaturation:18,origin:'pure',waveFusion:45,oscBLevel:.55,oscBDetune:6,voiceSpread:0,presence:0,genesisMode:'legacy',stereoWidth:35,subLevel:8,masterVolume:.17,cutoff:2500,resonance:.85,attack:.05,decay:.5,sustain:.7,release:.35,reverbMix:.17,reverbDecay:2.8,delayMix:.13,delayTime:.38,delayFeedback:.21,filterKeyTrack:28,...settings},'synth')};}

function dbGenrePresets(genre) {
  return Object.entries(presetBanks).flatMap(([bank,items])=>Object.entries(items)
    .filter(([,p])=>genre==='all'||p.genre===genre)
    .map(([id,p])=>({...p,collection:`${bank[0].toUpperCase()+bank.slice(1)} · ${p.genre}`,dbFactoryId:`${bank}:${id}`})));
}

// ========================================
// Choir Ah Sample Loader
// ========================================

async function loadChoirAhC3Sample() {
    const ctx = getAudioContext();

    if (choirAhC3Buffer) {
        return choirAhC3Buffer;
    }

    try {
        const response = await fetch(
            "./samples/C3 Ah.m4a"
        );

        if (!response.ok) {
            throw new Error(
                `Failed to load C3 Ah sample: ${response.status}`
            );
        }

        const arrayBuffer =
            await response.arrayBuffer();

        choirAhC3Buffer =
            await ctx.decodeAudioData(arrayBuffer);

        console.log(
            "Choir C3 Ah sample loaded:",
            choirAhC3Buffer.duration,
            "seconds"
        );

        return choirAhC3Buffer;

    } catch (error) {
        console.error(
            "Unable to load Choir C3 Ah sample:",
            error
        );

        return null;
    }
}

// ========================================
// Choir Engine
// ========================================

function stealOldestChoirVoice() {
    if (activeChoirNodes.length >= MAX_CHOIR_VOICES) {
        const oldestVoice = activeChoirNodes.shift();

        if (oldestVoice && oldestVoice.steal) {
            oldestVoice.steal();
        }
    }
}

function createChoirNote(frequency, dbVoiceKey = "single") {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const dbVoiceRelease = dbVoiceKey === "single" ? null : getValue(releaseSlider,3.8);

    // ========================================
    // Main Choir voice output
    // ========================================

    const choirVoiceOut = ctx.createGain();

    const choirSources = [];
    const choirProcessingNodes = [];

const choirWaveFusionAmount =
    getValue(waveFusionSlider, 50) / 100;

const choirWaveFusionCurve =
    waveFusionCurveSelect?.value || "linear";

const choirWaveFusionShaped =
    shapeWaveFusion(
        choirWaveFusionAmount,
        choirWaveFusionCurve
    );

const choirHumanAhFusionGain =
    ctx.createGain();

const choirHumanAhFusionLevel =
    1.60 - (choirWaveFusionShaped * 1.20);

choirHumanAhFusionGain.gain.setValueAtTime(
    choirHumanAhFusionLevel,
    now
);

choirHumanAhFusionGain.connect(choirVoiceOut);
    
    let choirSampleLoopActive = true;
    let choirSampleLoopTimer = null;

    const activeChoirSampleSegments = [];
// ========================================
// Clean repeated-note retrigger
// ========================================

const repeatedChoirVoice =
    [...activeChoirNodes]
        .reverse()
        .find(
            (voice) =>
                Math.abs(
                    voice.frequency - frequency
                ) < 0.01 &&
                voice.dbVoiceKey === dbVoiceKey && !voice.released
        );

if (repeatedChoirVoice?.steal) {
    repeatedChoirVoice.steal();
}

// Free an old choir voice before constructing
// or scheduling the new one.
stealOldestChoirVoice();

if (choirAhC3Buffer) {
 
    const c3Frequency = 130.8128;

    const samplePlaybackRate =
    frequency / c3Frequency;
   
const sampleStartOffset = 3.18;
const sampleEndOffset = 7.70;
const sampleCrossfadeTime = 0.38;
const sampleRegionDuration =
    sampleEndOffset - sampleStartOffset;

const sampleSegmentDuration =
    sampleRegionDuration / samplePlaybackRate;


// ========================================
// Continuous Ah sample sustain
// ========================================

function scheduleChoirSampleSegment(
    segmentStartTime
) {
    if (!choirSampleLoopActive) {
        return;
    }

    const segmentSource =
        ctx.createBufferSource();

    const segmentGain =
        ctx.createGain();

    segmentSource.buffer =
        choirAhC3Buffer;

    segmentSource.playbackRate.setValueAtTime(
        samplePlaybackRate,
        segmentStartTime
    );

    segmentSource.connect(
        segmentGain
    );

segmentGain.connect(choirHumanAhFusionGain);

    // ----------------------------
    // Crossfade in
    // ----------------------------

    segmentGain.gain.setValueAtTime(
        0.0001,
        segmentStartTime
    );

    segmentGain.gain.linearRampToValueAtTime(
    0.75,
    segmentStartTime +
    sampleCrossfadeTime
);


    // ----------------------------
    // Crossfade out
    // ----------------------------

    const segmentEndTime =
        segmentStartTime +
        sampleSegmentDuration;

    const fadeOutStartTime =
        segmentEndTime -
        sampleCrossfadeTime;

    segmentGain.gain.setValueAtTime(
        0.75,
        fadeOutStartTime
    );

    segmentGain.gain.linearRampToValueAtTime(
    0.0001,
    segmentEndTime
);

    // ----------------------------
    // Play only clean Ah region
    // ----------------------------

    segmentSource.start(
        segmentStartTime,
        sampleStartOffset,
        sampleRegionDuration
    );

    try {
        segmentSource.stop(
            segmentEndTime + 0.02
        );
    } catch (error) {
        // Source may already have a stop time.
    }


    choirSources.push(
        segmentSource
    );

    choirProcessingNodes.push(
        segmentGain
    );

    activeChoirSampleSegments.push({
    source: segmentSource,
    gain: segmentGain
});

segmentSource.addEventListener(
    "ended",
    () => {
        const segmentIndex =
            activeChoirSampleSegments.findIndex(
                (segment) =>
                    segment.source === segmentSource
            );

        if (segmentIndex !== -1) {
            activeChoirSampleSegments.splice(
                segmentIndex,
                1
            );
        }

        try {
            segmentSource.disconnect();
        } catch (error) {
            // Source may already be disconnected.
        }

        try {
            segmentGain.disconnect();
        } catch (error) {
            // Gain may already be disconnected.
        }
    }
);
    
    // ----------------------------
    // Schedule next overlapping Ah
    // ----------------------------

    const nextSegmentTime =
        segmentEndTime -
        sampleCrossfadeTime;

    const schedulingLeadTime = 0.30;

    const timerDelay =
        Math.max(
            0,
            (
                nextSegmentTime -
                ctx.currentTime -
                schedulingLeadTime
            ) * 1000
        );

    choirSampleLoopTimer = setTimeout(
        () => {
            if (
                choirSampleLoopActive
            ) {
                scheduleChoirSampleSegment(
                    nextSegmentTime
                );
            }
        },
        timerDelay
    );
}


// Begin sustained Ah
scheduleChoirSampleSegment(now);
        
        
    console.log(
        "Human Ah sample playing at:",
        frequency
    );
}
    
    
    // ========================================
    // Main Choir voice output
    // ========================================


    const choirAttack = Math.min(
        4.0,
        Math.max(
            0.08,
            getValue(attackSlider, 0.12)
        )
    );

    const choirSustain = Math.min(
        0.95,
        Math.max(
            0.15,
            getValue(sustainSlider, 0.78)
        )
    );

    const choirPeak = 1.5;

    choirVoiceOut.gain.setValueAtTime(
        0.0001,
        now
    );

    choirVoiceOut.gain.linearRampToValueAtTime(
        choirPeak,
        now + choirAttack
    );

    choirVoiceOut.gain.exponentialRampToValueAtTime(
        Math.max(
            0.001,
            choirPeak * choirSustain
        ),
        now + choirAttack + 1.4
    );

const choirPresenceGain =
    ctx.createGain();

const choirPresenceAmount =
    getValue(presenceSlider, 0) / 100;

const choirPresenceLevel =
    1.0 + (choirPresenceAmount * 0.35);

choirPresenceGain.gain.setValueAtTime(
    choirPresenceLevel,
    now
);

const choirPresenceFilter =
    ctx.createBiquadFilter();

choirPresenceFilter.type = "highshelf";

choirPresenceFilter.frequency.setValueAtTime(
    3000,
    now
);

choirPresenceFilter.gain.setValueAtTime(
    choirPresenceAmount * 3.0,
    now
);
    
const choirOrbitPanner =
    ctx.createStereoPanner();

choirOrbitPanner.pan.setValueAtTime(
    0,
    now
);

const choirOrbitLFO =
    ctx.createOscillator();

const choirOrbitGain =
    ctx.createGain();

choirOrbitLFO.type = "sine";

choirOrbitLFO.frequency.setValueAtTime(
    0.08,
    now
);

choirOrbitGain.gain.setValueAtTime(
    deepDreamOrbitCheckbox?.checked
        ? 0.40
        : 0,
    now
);

choirOrbitLFO.connect(
    choirOrbitGain
);

choirOrbitGain.connect(
    choirOrbitPanner.pan
);

choirOrbitLFO.start(now);

choirSources.push(
    choirOrbitLFO
);

choirProcessingNodes.push(
    choirOrbitGain
);

choirVoiceOut.connect(choirPresenceGain);
choirPresenceGain.connect(choirPresenceFilter);
choirPresenceFilter.connect(choirOrbitPanner);

choirOrbitPanner.connect(dryGain);
choirOrbitPanner.connect(reverbNode);
choirOrbitPanner.connect(delayDryGain);
choirOrbitPanner.connect(delayNode);

// ========================================
// Choir Living Texture Layer
// ========================================

let choirTextureSource =
    ctx.createBufferSource();

const choirTextureFilter =
    ctx.createBiquadFilter();

const choirTextureGain =
    ctx.createGain();

// Smooth switching between Choir Living Textures
const choirTextureCrossfadeGain = ctx.createGain();

choirTextureCrossfadeGain.gain.setValueAtTime(
    1.0,
    now
);
    
const choirTextureType =
    noiseTypeSelect?.value || "white";

const choirTextureAmount =
    getValue(noiseAmountSlider, 0) / 100;

// Generate atmospheric texture

choirTextureSource.buffer =
    createNoiseBuffer(
        ctx,
        choirTextureType
    );

choirTextureSource.loop = true;

// Gentle atmospheric filtering

choirTextureFilter.type = "lowpass";

choirTextureFilter.frequency.setValueAtTime(
    4500,
    now
);

choirTextureFilter.Q.setValueAtTime(
    0.6,
    now
);

// Independent texture volume
// Balance atmospheric texture loudness

const choirTextureLevels = {
    white: 0.035,
    air: 0.10,
    dust: 0.14,
    cosmic: 0.12,
    machine: 0.12,
    dark: 0.16
};

const choirTextureLevel =
    choirTextureLevels[choirTextureType] ?? 0.035;

choirTextureGain.gain.setValueAtTime(
    choirTextureAmount * choirTextureLevel,
    now
);

// Texture signal routing

choirTextureSource.connect(choirTextureCrossfadeGain);
choirTextureCrossfadeGain.connect(choirTextureFilter);
choirTextureFilter.connect(choirTextureGain);
choirTextureGain.connect(choirVoiceOut);

// Begin texture playback

choirTextureSource.start(now, Math.random()*choirTextureSource.buffer.duration);

// Register source for lifecycle cleanup

choirSources.push(
    choirTextureSource
);

choirProcessingNodes.push(
    choirTextureCrossfadeGain,
    choirTextureFilter,
    choirTextureGain
);
    
    // ========================================
    // Virtual singer configuration
    // ========================================

    const singerConfigurations = [
    {
        detune: -11,
        pan: -0.34,
        level: 0.8125,
        formantScale: 0.975,
        vibratoRate: 4.55,
        vibratoDepth: 4.2,

        vocalLevel: 0.96,
        bodyLevel: 1.08,
        harmonicLevel: 0.86
    },
    {
        detune: -3,
        pan: -0.11,
        level: 0.764,
        formantScale: 1.0,
        vibratoRate: 4.83,
        vibratoDepth: 3.5,

        vocalLevel: 1.03,
        bodyLevel: 0.97,
        harmonicLevel: 1.04
    },
    {
        detune: 5,
        pan: 0.13,
        level: 0.764,
        formantScale: 1.025,
        vibratoRate: 5.07,
        vibratoDepth: 3.8,

        vocalLevel: 1.0,
        bodyLevel: 1.04,
        harmonicLevel: 0.92
    },
    {
        detune: 12,
        pan: 0.36,
        level: 0.715,
        formantScale: 1.05,
        vibratoRate: 5.31,
        vibratoDepth: 4.4,

        vocalLevel: 1.06,
        bodyLevel: 0.94,
        harmonicLevel: 1.08
    }
];

    // ========================================
// Shared white-noise buffer
// ========================================

if (!choirNoiseBuffer) {
    const noiseBufferLength = Math.max(
        1,
        Math.floor(ctx.sampleRate * 0.5)
    );

    choirNoiseBuffer = ctx.createBuffer(
        1,
        noiseBufferLength,
        ctx.sampleRate
    );

    const noiseData =
        choirNoiseBuffer.getChannelData(0);

    for (
        let sampleIndex = 0;
        sampleIndex < noiseBufferLength;
        sampleIndex += 1
    ) {
        noiseData[sampleIndex] =
            Math.random() * 2 - 1;
    }
}

    if (!choirGlottalWave) {
    const glottalReal = new Float32Array([
        0,
        1.00,
        0.72,
        0.58,
        0.48,
        0.40,
        0.34,
        0.29,
        0.25,
        0.22,
        0.19,
        0.17,
        0.15,
        0.135,
        0.12,
        0.108,
        0.097,
        0.087,
        0.078,
        0.070,
        0.063,
        0.057,
        0.051,
        0.046,
        0.041,
        0.037,
        0.033,
        0.030,
        0.027,
        0.024,
        0.022,
        0.020
    ]);

    const glottalImag = new Float32Array(
        glottalReal.length
    );

    choirGlottalWave = ctx.createPeriodicWave(
        glottalReal,
        glottalImag,
        {
            disableNormalization: false
        }
    );
}
    
    // ========================================
    // Build one virtual singer
    // ========================================

    function createVirtualSinger(configuration, singerIndex) {
        const singerInput = ctx.createGain();
        const singerOutput = ctx.createGain();
        const singerPan = ctx.createStereoPanner();

        const vocalOscillator = ctx.createOscillator();
        const vocalHarmonicOscillator = ctx.createOscillator();

        const vocalOscillatorGain = ctx.createGain();
const vocalHarmonicGain = ctx.createGain();
const vocalHarmonicFilter = ctx.createBiquadFilter();

        const vocalTractShape = ctx.createBiquadFilter();
        const vocalSpectralTilt = ctx.createBiquadFilter();
        const glottalLifeOscillator = ctx.createOscillator();
        const glottalLifeDepth = ctx.createGain();


const vowelResonatorOne = ctx.createBiquadFilter();
const vowelResonatorTwo = ctx.createBiquadFilter();
const vowelResonatorThree = ctx.createBiquadFilter();
        
        
        const vibratoOscillator = ctx.createOscillator();
        const vibratoDepth = ctx.createGain();

        const vocalDriftOscillator = ctx.createOscillator();
        const vocalDriftDepth = ctx.createGain();

        const vocalPulseOscillator = ctx.createOscillator();
        const vocalPulseDepth = ctx.createGain();
        
        const breathSource = ctx.createBufferSource();
        const breathFilter = ctx.createBiquadFilter();
        const breathGain = ctx.createGain();

        const randomDetune =
            (Math.random() * 1.6) - 0.8;

        const singerEntranceDelay =
            0.008 + Math.random() * 0.024;
        
        const randomFormantScale =
            1 + ((Math.random() * 0.012) - 0.006);

        const singerFormantScale =
            configuration.formantScale *
            randomFormantScale;


// ========================================
// Advanced Ah vocal resonator
// ========================================

// Open-mouth body
vowelResonatorOne.type = "peaking";

vowelResonatorOne.frequency.setValueAtTime(
    760 * singerFormantScale,
    now
);

vowelResonatorOne.Q.setValueAtTime(
    4.5,
    now
);

vowelResonatorOne.gain.setValueAtTime(
    12,
    now
);


// Ah vowel identity
vowelResonatorTwo.type = "peaking";

vowelResonatorTwo.frequency.setValueAtTime(
    1100 * singerFormantScale,
    now
);

vowelResonatorTwo.Q.setValueAtTime(
    7.0,
    now
);

vowelResonatorTwo.gain.setValueAtTime(
    10,
    now
);


// Upper vocal presence
vowelResonatorThree.type = "peaking";

vowelResonatorThree.frequency.setValueAtTime(
    2350 * singerFormantScale,
    now
);

vowelResonatorThree.Q.setValueAtTime(
    7.5,
    now
);

vowelResonatorThree.gain.setValueAtTime(
    5,
    now
);

    
        // ========================================
        // Vocal-cord excitation
        // ========================================

vocalOscillator.type = "triangle";

vocalOscillator.frequency.setValueAtTime(
    frequency,
    now
);

vocalOscillator.detune.setValueAtTime(
    configuration.detune + randomDetune,
    now
);

vocalOscillatorGain.gain.setValueAtTime(
    0.12 * configuration.vocalLevel,
    now
);

vocalOscillator.connect(
    vocalOscillatorGain
);

vocalOscillatorGain.connect(
    singerInput
);
     

vocalHarmonicOscillator.connect(
    vocalHarmonicFilter
);

vocalHarmonicFilter.connect(
    vocalHarmonicGain
);

vocalHarmonicGain.connect(
    singerInput
);

// Subtle harmonic excitation

vocalHarmonicOscillator.setPeriodicWave(
    choirGlottalWave
);

vocalHarmonicOscillator.frequency.setValueAtTime(
    frequency,
    now
);

vocalHarmonicOscillator.detune.setValueAtTime(
    configuration.detune +
    randomDetune * 0.25,
    now
);

vocalHarmonicGain.gain.setValueAtTime(
    0.10 * configuration.harmonicLevel,
    now
);

        vocalHarmonicFilter.type = "lowpass";

vocalHarmonicFilter.frequency.setValueAtTime(
    3600 + singerIndex * 90,
    now
);

vocalHarmonicFilter.Q.setValueAtTime(
    0.55,
    now
);


// ========================================
// Vocal spectral tilt
// ========================================

vocalSpectralTilt.type = "lowpass";

vocalSpectralTilt.frequency.setValueAtTime(
    2500,
    now
);

vocalSpectralTilt.Q.setValueAtTime(
    0.45,
    now
);


// ========================================
// Living glottal motion
// ========================================

glottalLifeOscillator.type = "sine";

glottalLifeOscillator.frequency.setValueAtTime(
    0.045 + Math.random() * 0.03,
    now
);

glottalLifeDepth.gain.setValueAtTime(
    140,
    now
);

glottalLifeOscillator.connect(
    glottalLifeDepth
);

glottalLifeDepth.connect(
    vocalSpectralTilt.frequency
);

        
// ========================================
// Shared vocal tract shaping
// ========================================

vocalTractShape.type = "peaking";

vocalTractShape.frequency.setValueAtTime(
    900,
    now
);

vocalTractShape.Q.setValueAtTime(
    0.55,
    now
);

vocalTractShape.gain.setValueAtTime(
    3.5,
    now
);

        
        // ========================================
        // True "Ah" vowel resonances
        // ========================================

    
        
        singerInput.connect(vocalSpectralTilt);
vocalSpectralTilt.connect(vocalTractShape);

vocalTractShape.connect(vowelResonatorOne);

vowelResonatorOne.connect(vowelResonatorTwo);
vowelResonatorTwo.connect(vowelResonatorThree);

vowelResonatorThree.connect(singerOutput);

    


        
// ========================================

        
        // ========================================
        // Natural singer vibrato
        // ========================================

        vibratoOscillator.type = "sine";

        vibratoOscillator.frequency.setValueAtTime(
            configuration.vibratoRate +
            ((Math.random() * 0.12) - 0.06),
            now
        );

        vibratoDepth.gain.setValueAtTime(
            0,
            now
        );

        vibratoDepth.gain.linearRampToValueAtTime(
            configuration.vibratoDepth,
            now + choirAttack + 0.95
        );

        vibratoOscillator.connect(vibratoDepth);

vibratoDepth.connect(
    vocalOscillator.detune
);

        vibratoDepth.connect(
    vocalHarmonicOscillator.detune
);

        
// ========================================
// Micro vocal drift
// ========================================

vocalDriftOscillator.type = "sine";

vocalDriftOscillator.frequency.setValueAtTime(
    0.8 + Math.random() * 1.4,
    now
);

vocalDriftDepth.gain.setValueAtTime(
    0.18,
    now
);

vocalDriftOscillator.connect(vocalDriftDepth);

vocalDriftDepth.connect(
    vocalOscillator.detune
);
        
vocalDriftDepth.connect(
    vocalHarmonicOscillator.detune
);



// ========================================
// Micro vocal pulse
// ========================================

vocalPulseOscillator.type = "sine";

vocalPulseOscillator.frequency.setValueAtTime(
    0.35 + Math.random() * 0.55,
    now
);

vocalPulseDepth.gain.setValueAtTime(
    0.008 + Math.random() * 0.008,
    now
);

vocalPulseOscillator.connect(
    vocalPulseDepth
);

vocalPulseDepth.connect(
    singerOutput.gain
);

        
        // ========================================
        // Slow vowel movement
        // ========================================

        

        // ========================================
        // Breath and aspiration
        // ========================================
        
breathSource.buffer = choirNoiseBuffer;
breathSource.loop = true;

breathFilter.type = "bandpass";

breathFilter.frequency.setValueAtTime(
    1500 + singerIndex * 60,
    now
);

breathFilter.Q.setValueAtTime(
    0.8,
    now
);

breathGain.gain.setValueAtTime(
    0,
    now
);

breathGain.gain.linearRampToValueAtTime(
    0.005,
    now + Math.min(0.4, choirAttack)
);

breathGain.gain.linearRampToValueAtTime(
    0.002,
    now + choirAttack + 0.65
);
// Route aspiration through the same vocal tract
// as the pitched excitation so both components
// share one unified vowel character.
breathSource.connect(breathFilter);
breathFilter.connect(breathGain);
breathGain.connect(singerInput);
        
        // ========================================
        // Singer level and stereo position
        // ========================================

        singerOutput.gain.setValueAtTime(
    0.0001,
    now
);

singerOutput.gain.linearRampToValueAtTime(
    configuration.level,
    now + singerEntranceDelay + 0.035
);

        singerPan.pan.setValueAtTime(
            configuration.pan +
            ((Math.random() * 0.04) - 0.02),
            now
        );

        singerOutput.connect(singerPan);
        singerPan.connect(choirVoiceOut);

        
        vocalOscillator.start(now);
        vocalHarmonicOscillator.start(now);
        vibratoOscillator.start(now);
        vocalDriftOscillator.start(now);
        vocalPulseOscillator.start(now);
        glottalLifeOscillator.start(now);
        breathSource.start(now);

        choirSources.push(
        
        vocalOscillator,
        vocalHarmonicOscillator,
        vibratoOscillator,
        vocalDriftOscillator,
        vocalPulseOscillator,
        glottalLifeOscillator,
        breathSource
        );

        choirProcessingNodes.push(
            singerInput,
            singerOutput,
            singerPan,
            
            vocalOscillatorGain,
            vocalHarmonicGain,
            vocalHarmonicFilter,
            vocalSpectralTilt,
            vocalTractShape,
            vowelResonatorOne,
            vowelResonatorTwo,
            vowelResonatorThree,
            glottalLifeDepth,
            vibratoDepth,
            vocalDriftDepth,
            vocalPulseDepth,
            breathFilter,
            breathGain
        );
    }

    singerConfigurations.forEach(
        (configuration, singerIndex) => {
            createVirtualSinger(
                configuration,
                singerIndex
            );
        }
    );

    choirProcessingNodes.push(
    choirVoiceOut,
    choirHumanAhFusionGain,
    choirPresenceGain,
    choirPresenceFilter,
    choirOrbitPanner
);

    // ========================================
    // Choir lifecycle
    // ========================================

    let choirVoiceCleaned = false;
    let choirVoiceReleased = false;
    let choirCleanupTimer = null;
    let choirVoice = null;

    function removeChoirVoiceReference() {
        const voiceIndex =
            activeChoirNodes.indexOf(choirVoice);

        if (voiceIndex !== -1) {
            activeChoirNodes.splice(
                voiceIndex,
                1
            );
        }
    }

    function stopChoirSources(stopTime) {
    choirSources.forEach((sourceNode) => {
        try {
            sourceNode.stop(stopTime);
        } catch (error) {
            // Source may already have a stop time.
        }
    });
}
    function cleanupChoirVoice() {
        if (choirVoiceCleaned) return;

        choirVoiceCleaned = true;

        if (choirCleanupTimer !== null) {
            clearTimeout(choirCleanupTimer);
            choirCleanupTimer = null;
        }

        choirSources.forEach((sourceNode) => {
            try {
                sourceNode.disconnect();
            } catch (error) {
                // Source was already disconnected.
            }
        });

        choirProcessingNodes.forEach(
            (processingNode) => {
                try {
                    processingNode.disconnect();
                } catch (error) {
                    // Node was already disconnected.
                }
            }
        );

        removeChoirVoiceReference();
    }

    function releaseChoirVoice() {
        
        if (
            choirVoiceCleaned ||
            choirVoiceReleased
        ) {
            return;
        }

        choirVoiceReleased = true;

if (choirVoice) {
    choirVoice.released = true;
}
        

        
        const releaseNow = ctx.currentTime;

const releaseDuration = Math.min(
    8.0,
    Math.max(
        0.8,
        (dbVoiceRelease ?? getValue(releaseSlider, 3.8))
    )
);

setTimeout(
    () => {
        choirSampleLoopActive = false;

        if (choirSampleLoopTimer !== null) {
            clearTimeout(
                choirSampleLoopTimer
            );

            choirSampleLoopTimer = null;
        }
    },
    Math.max(
        0,
        (releaseDuration - 0.15) * 1000
    )
);
        
if (
    typeof choirVoiceOut.gain.cancelAndHoldAtTime ===
    "function"
) {
    choirVoiceOut.gain.cancelAndHoldAtTime(
        releaseNow
    );
} else {
    choirVoiceOut.gain.cancelScheduledValues(
        releaseNow
    );

    choirVoiceOut.gain.setValueAtTime(
        Math.max(
            0.0001,
            choirVoiceOut.gain.value
        ),
        releaseNow
    );
}

choirVoiceOut.gain.linearRampToValueAtTime(
    0.0001,
    releaseNow + releaseDuration
);


        
        stopChoirSources(
            releaseNow + releaseDuration + 0.08
        );

        choirCleanupTimer = setTimeout(
            cleanupChoirVoice,
            (releaseDuration + 0.16) * 1000
        );
    }

    function stealChoirVoice() {
        
        if (choirVoiceCleaned) return;

        choirVoiceReleased = true;

if (choirVoice) {
    choirVoice.released = true;
}
        
choirSampleLoopActive = false;

if (choirSampleLoopTimer !== null) {
    clearTimeout(
        choirSampleLoopTimer
    );

    choirSampleLoopTimer = null;
}
        
        const stealNow = ctx.currentTime;
        const fadeDuration = 0.07;

        choirVoiceOut.gain.cancelScheduledValues(
            stealNow
        );

        choirVoiceOut.gain.setValueAtTime(
            Math.max(
                0.0001,
                choirVoiceOut.gain.value
            ),
            stealNow
        );

        choirVoiceOut.gain.exponentialRampToValueAtTime(
            0.0001,
            stealNow + fadeDuration
        );

activeChoirSampleSegments.forEach(
    (segment) => {
        try {
            segment.gain.gain.cancelScheduledValues(
                stealNow
            );

            segment.gain.gain.setValueAtTime(
                Math.max(
                    0.0001,
                    segment.gain.gain.value
                ),
                stealNow
            );

            segment.gain.gain.exponentialRampToValueAtTime(
                0.0001,
                stealNow + 0.07
            );

            segment.source.stop(
                stealNow + 0.09
            );
        } catch (error) {
            // Segment may already be finished.
        }
    }
);
        
        stopChoirSources(
            stealNow + fadeDuration + 0.04
        );

        if(choirCleanupTimer!==null)clearTimeout(choirCleanupTimer);
        choirCleanupTimer = setTimeout(
            cleanupChoirVoice,
            150
        );
    }

    choirVoice = {
    frequency, dbVoiceKey,
    released: false,
    humanAhFusionGain: choirHumanAhFusionGain,
    presenceGain: choirPresenceGain,
    presenceFilter: choirPresenceFilter,
    orbitGain: choirOrbitGain,
    textureGain: choirTextureGain,
    textureType: choirTextureType,
    textureCrossfadeGain: choirTextureCrossfadeGain,
    textureSource: choirTextureSource,
    textureFilter: choirTextureFilter,
    textureSources: choirSources,
    textureProcessingNodes: choirProcessingNodes,
    release: releaseChoirVoice,
    steal: stealChoirVoice,
    cleanup: cleanupChoirVoice
};

    activeChoirNodes.push(choirVoice);

startChoirWaveFusionModulation();

return choirVoice;
}


// ========================================
// Piano Engine
// ========================================


function createPianoNote(frequency, dbVoiceKey = "single") {
    const ctx = getAudioContext();
  const now = ctx.currentTime;

  const noteVariation = (Math.random() - 0.5) * 0.004;  

const pitchDrift = (Math.random() - 0.5) * 0.8;

const repeatedVoice = activePianoNodes.find(
    (voice) =>
        Math.abs(voice.frequency - frequency) < 0.01 &&
        voice.dbVoiceKey === dbVoiceKey && !voice.cleaned
);

if (repeatedVoice?.steal) {
    repeatedVoice.steal();
}
    
if (activePianoNodes.length >= MAX_PIANO_VOICES) {
    const oldVoice = activePianoNodes.shift();

    if (oldVoice?.steal) {
        oldVoice.steal();
    }
}
const originSettings = getOriginSettings(
    originSelect ? originSelect.value : "pure"
);
    
const presence =
    getValue(presenceSlider, 0) / 100;

const hammerVariation =
    0.92 + Math.random() * 0.16;
    
const normalizedRange =
    Math.min(1, Math.max(0, (frequency - 80) / 1800));
    
const lowRange = 1 - normalizedRange;
const highRange = normalizedRange;
    
pianoVoicing.stringWarmth =
    1.0 + (presence * 0.35) + (lowRange * 0.18);

pianoVoicing.bodyDepth =
    1.0 + (presence * 0.25) + (lowRange * 0.22);

pianoVoicing.soundboardBloom =
    pianoPresetSoundboardBloom *
    (
        1.0 +
        (presence * 0.35) +
        (lowRange * 0.15)
    );

pianoVoicing.cabinetSize =
    1.0 + (presence * 0.20) + (lowRange * 0.18);

pianoVoicing.duplexShimmer =
    1.0 + (presence * 0.20) + (highRange * 0.28);
    
console.log("NEW CLEAN PIANO CORE ACTIVE");
    
  const voiceOut = ctx.createGain();

const pianoPan = ctx.createStereoPanner();

pianoPan.pan.setValueAtTime(
    (normalizedRange * 1.2) - 0.6,
    now
);

const pianoOrbitLFO = ctx.createOscillator();
const pianoOrbitDepth = ctx.createGain();

pianoOrbitLFO.type = "sine";

pianoOrbitLFO.frequency.setValueAtTime(
    0.035,
    now
);

pianoOrbitDepth.gain.setValueAtTime(
    deepDreamOrbitCheckbox?.checked
        ? 0.16 + (presence * 0.08)
        : 0,
    now
);

pianoOrbitLFO.connect(pianoOrbitDepth);
pianoOrbitDepth.connect(pianoPan.pan);
    
  const basePianoAttack =
    Math.min(
        0.04,
        Math.max(
            0.004,
            getValue(attackSlider, 0.01) * 0.5
        )
    );

const lowNoteAttackProtection =
    frequency < 110
        ? 0.012
        : frequency < 220
            ? 0.008
            : 0;

const pianoAttack =
    Math.max(
        basePianoAttack,
        lowNoteAttackProtection
    );

const pianoDecay =
    Math.min(4.0, Math.max(0.8, getValue(decaySlider, 1.8)));

const pianoSustain =
    Math.min(0.45, Math.max(0.03, getValue(sustainSlider, 0.25)));

const pianoRelease =
    Math.min(5.0, Math.max(1.2, getValue(releaseSlider, 2.8)));

const pianoPeak =
    0.30 + (presence * 0.075);
const pianoTailEnd =
    now + pianoAttack + pianoDecay + pianoRelease;

voiceOut.gain.setValueAtTime(0.0001, now);

voiceOut.gain.linearRampToValueAtTime(
    pianoPeak,
    now + pianoAttack
);

voiceOut.gain.exponentialRampToValueAtTime(
    Math.max(0.001, pianoPeak * pianoSustain),
    now + pianoAttack + pianoDecay
);

voiceOut.gain.exponentialRampToValueAtTime(
    0.001,
    pianoTailEnd
);

const stringA = ctx.createOscillator();
const stringB = ctx.createOscillator();

const hammer = ctx.createOscillator();
    
const boundResonanceA = ctx.createOscillator();
const boundResonanceB = ctx.createOscillator();

const boundResonanceGainA = ctx.createGain();
const boundResonanceGainB = ctx.createGain();

const boundResonanceMorphGainA = ctx.createGain();
const boundResonanceMorphGainB = ctx.createGain();
    
const boundResonanceFilterA = ctx.createBiquadFilter();
const boundResonanceFilterB = ctx.createBiquadFilter();
    
const hammerGain = ctx.createGain();
const hammerFilter = ctx.createBiquadFilter();

const stringAGain = ctx.createGain();
const stringBGain = ctx.createGain();

const sympatheticGain = ctx.createGain();
const sympatheticFilter = ctx.createBiquadFilter();

const pianoTextureSource = ctx.createBufferSource();
const pianoTextureGain = ctx.createGain();
const pianoTextureFilter = ctx.createBiquadFilter();

const pianoTextureType =
    noiseTypeSelect?.value || "white";

const pianoTextureAmount =
    getValue(noiseAmountSlider, 0) / 100;

pianoTextureSource.buffer =
    createNoiseBuffer(ctx, pianoTextureType);

pianoTextureSource.loop = true;

pianoTextureFilter.type = "lowpass";

const pianoTextureCutoffs = {
    white: 4800,
    air: 6200,
    dust: 5600,
    dark: 2400,
    cosmic: 3800,
    machine: 4600
};

const pianoTextureCutoff =
    pianoTextureCutoffs[pianoTextureType] || 4800;

pianoTextureFilter.frequency.setValueAtTime(
    200,
    now
);

pianoTextureFilter.frequency.setTargetAtTime(
    pianoTextureCutoff + (presence * 1200),
    now,
    0.03
);

pianoTextureFilter.Q.setValueAtTime(
    0.6,
    now
);

const pianoTextureLevelBoosts = {
    white: 1.0,
    air: 1.0,
    dust: 1.0,
    dark: 1.15,
    cosmic: 2.4,
    machine: 2.1
};

const pianoTextureLevelBoost =
    pianoTextureLevelBoosts[pianoTextureType] || 1.0;

const pianoTextureLevel =
    pianoTextureAmount *
    0.045 *
    pianoTextureLevelBoost *
    (1.0 + presence * 0.5);

pianoTextureGain.gain.cancelScheduledValues(now);

pianoTextureGain.gain.setValueAtTime(
    0.0001,
    now
);

pianoTextureGain.gain.setTargetAtTime(
    Math.max(0.0001, pianoTextureLevel),
    now,
    0.04
);

pianoTextureGain.gain.exponentialRampToValueAtTime(
    0.001,
    pianoTailEnd
);
    
stringA.type = "sine";
stringB.type = "sine";

    
applyWaveform(
    boundResonanceA,
    waveformSelect?.value || "sine",
    ctx
);

applyWaveform(
    boundResonanceB,
    waveformBSelect?.value || "triangle",
    ctx
);

boundResonanceA.frequency.setValueAtTime(
    frequency,
    now
);

boundResonanceB.frequency.setValueAtTime(
    frequency,
    now
);

boundResonanceFilterA.type = "lowpass";
boundResonanceFilterB.type = "lowpass";

const boundOriginCutoff =
    Math.max(
        700,
        Math.min(
            8000,
            4000 + originSettings.filterShift
        )
    );

const boundOriginResonance =
    Math.max(
        0.3,
        1.5 + originSettings.resonanceBoost
    );

boundResonanceFilterA.frequency.setValueAtTime(
    boundOriginCutoff,
    now
);

boundResonanceFilterB.frequency.setValueAtTime(
    boundOriginCutoff,
    now
);

boundResonanceFilterA.Q.setValueAtTime(
    boundOriginResonance,
    now
);

boundResonanceFilterB.Q.setValueAtTime(
    boundOriginResonance,
    now
);

boundResonanceGainA.gain.setValueAtTime(
    0.0001,
    now
);

boundResonanceGainB.gain.setValueAtTime(
    0.0001,
    now
);

const rawWaveFusion =
    getValue(waveFusionSlider, 50) / 100;

const fusionCurve =
    waveFusionCurveSelect
        ? waveFusionCurveSelect.value
        : "smooth";

const shapedWaveFusion =
    shapeWaveFusion(rawWaveFusion, fusionCurve);

const boundPresenceBoost =
    1.0 + (presence * 0.75);

const boundGainA =
    0.20 *
    boundPresenceBoost *
    Math.cos(
        shapedWaveFusion * Math.PI * 0.5
    );

const boundGainB =
    0.20 *
    boundPresenceBoost *
    Math.sin(
        shapedWaveFusion * Math.PI * 0.5
    );

boundResonanceGainA.gain.linearRampToValueAtTime(
    1.0,
    now + 0.08
);

boundResonanceGainB.gain.linearRampToValueAtTime(
    1.0,
    now + 0.08
);

boundResonanceMorphGainA.gain.setValueAtTime(
    Math.max(0.0001, boundGainA),
    now
);

boundResonanceMorphGainB.gain.setValueAtTime(
    Math.max(0.0001, boundGainB),
    now
);
    
boundResonanceGainA.gain.exponentialRampToValueAtTime(
    0.001,
    pianoTailEnd
);

boundResonanceGainB.gain.exponentialRampToValueAtTime(
    0.001,
    pianoTailEnd
);
    
const notePosition =
    Math.min(1, Math.max(0, (frequency - 80) / 1200));

const lowWeight =
    1 - notePosition;

const detuneAmount =
    0.0007 + (lowWeight * 0.0014);

hammer.type = "sine";

const hammerRatio =
    2.7 + (notePosition * 0.7);

hammer.frequency.setValueAtTime(
    frequency * hammerRatio,
    now
);

hammerFilter.type = "highpass";
hammerFilter.frequency.setValueAtTime(1800, now);
hammerFilter.Q.setValueAtTime(0.35, now);

sympatheticFilter.type = "bandpass";

sympatheticFilter.frequency.setValueAtTime(
    frequency * 2.0,
    now
);

sympatheticFilter.Q.setValueAtTime(1.2, now);

sympatheticGain.gain.setValueAtTime(
    0.004 * pianoVoicing.sympatheticAmount,
    now
);

sympatheticGain.gain.exponentialRampToValueAtTime(
    0.001,
    now + 2.8
);
    
hammerGain.gain.setValueAtTime(0.0001, now);
hammerGain.gain.linearRampToValueAtTime(
    0.012 * hammerVariation,
    now + 0.006
);
hammerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

stringA.frequency.setValueAtTime(
    frequency * (1 - detuneAmount + noteVariation),
    now
);

stringA.detune.setValueAtTime(
    pitchDrift,
    now
);

const inharmonicity =
    1.002 + (notePosition * 0.006);

stringB.frequency.setValueAtTime(
    (frequency * 2.0 * inharmonicity) * (1 + detuneAmount - noteVariation),
    now
);

stringB.detune.setValueAtTime(
    -pitchDrift * 0.6,
    now
);
    
  const stringFundamental =
    0.68 - (notePosition * 0.12);

const stringHarmonic =
    0.09 + (notePosition * 0.08);

stringAGain.gain.setValueAtTime(
    stringFundamental,
    now
);

stringBGain.gain.setValueAtTime(
    stringHarmonic,
    now
);

  const pianoFilter = ctx.createBiquadFilter();
  pianoFilter.type = "lowpass";
  const pianoPresenceCutoff =
  Math.min(
    7200,
    Math.max(
      900,
      4200 +
      originSettings.filterShift +
      (presence * 2200)
    )
  );

pianoFilter.frequency.setValueAtTime(
  Math.max(900, pianoPresenceCutoff * 0.72),
  now
);

pianoFilter.frequency.exponentialRampToValueAtTime(
  pianoPresenceCutoff,
  now + 0.018
);

pianoFilter.Q.setValueAtTime(
    Math.max(0.2, 0.45 + originSettings.resonanceBoost * 0.25),
    now
);
  stringA.connect(stringAGain);
  stringB.connect(stringBGain);

  stringAGain.connect(pianoFilter);
  stringBGain.connect(pianoFilter);

boundResonanceA.connect(boundResonanceFilterA);
boundResonanceFilterA.connect(boundResonanceGainA);
boundResonanceGainA.connect(boundResonanceMorphGainA);
boundResonanceMorphGainA.connect(voiceOut);

boundResonanceB.connect(boundResonanceFilterB);
boundResonanceFilterB.connect(boundResonanceGainB);
boundResonanceGainB.connect(boundResonanceMorphGainB);
boundResonanceMorphGainB.connect(voiceOut);
    
stringAGain.connect(sympatheticFilter);
stringBGain.connect(sympatheticFilter);
sympatheticFilter.connect(sympatheticGain);
sympatheticGain.connect(voiceOut);
    
hammer.connect(hammerFilter);
hammerFilter.connect(hammerGain);
hammerGain.connect(pianoFilter);

pianoTextureSource.connect(pianoTextureFilter);
pianoTextureFilter.connect(pianoTextureGain);
pianoTextureGain.connect(voiceOut);
    
  // Piano signal now blooms through soundboardBloom before voiceOut.

const soundboardBloom = ctx.createGain();

soundboardBloom.gain.setValueAtTime(
    0.0001,
    now
);

soundboardBloom.gain.linearRampToValueAtTime(
  0.035 *
  pianoVoicing.soundboardBloom *
  (1 - presence * 0.18),
  now + 0.018
);
soundboardBloom.gain.exponentialRampToValueAtTime(
    0.001,
    now + 2.8
);

pianoFilter.connect(voiceOut);

pianoFilter.connect(soundboardBloom);
soundboardBloom.connect(voiceOut);
    
voiceOut.connect(pianoPan);

  pianoPan.connect(dryGain);
  pianoPan.connect(reverbNode);
  pianoPan.connect(delayDryGain);
  pianoPan.connect(delayNode);
 
stringA.start(now + 0.0018);
stringB.start(now + 0.0035);

boundResonanceA.start(now + 0.004);
boundResonanceB.start(now + 0.004);

pianoTextureSource.start(now + 0.005, Math.random()*pianoTextureSource.buffer.duration);
    
pianoOrbitLFO.start(now);
    
hammer.start(now + 0.001);
    
stringA.stop(pianoTailEnd + 0.1);
stringB.stop(pianoTailEnd + 0.1);
boundResonanceA.stop(pianoTailEnd + 0.1);
boundResonanceB.stop(pianoTailEnd + 0.1);

pianoTextureSource.stop(pianoTailEnd + 0.1);
    
pianoOrbitLFO.stop(pianoTailEnd + 0.1);

hammer.stop(now + 0.09);
    
  let pianoVoiceCleaned = false;
let pianoVoiceStopRequested = false;
let pianoVoiceCleanupTimer = null;

const pianoOscillators = [
    stringA,
    stringB,
    boundResonanceA,
    boundResonanceB,
    pianoTextureSource,
    pianoOrbitLFO,
    hammer
];

const pianoProcessingNodes = [
    hammerGain,
    hammerFilter,

    stringAGain,
    stringBGain,
    pianoFilter,

    sympatheticGain,
    sympatheticFilter,

    boundResonanceGainA,
    boundResonanceGainB,

    boundResonanceMorphGainA,
    boundResonanceMorphGainB,

    boundResonanceFilterA,
    boundResonanceFilterB,

    pianoTextureGain,
    pianoTextureFilter,

    pianoOrbitDepth,
    pianoPan,

    soundboardBloom,
    voiceOut
];

let pianoVoice = null;

function removePianoVoiceReference() {
    const voiceIndex =
        activePianoNodes.indexOf(pianoVoice);

    if (voiceIndex !== -1) {
        activePianoNodes.splice(voiceIndex, 1);
    }

    if (
        activePianoNodes.length === 0 &&
        pianoWaveFusionModulationTimer !== null
    ) {
        clearInterval(
            pianoWaveFusionModulationTimer
        );

        pianoWaveFusionModulationTimer = null;
    }
}

function cleanupPianoVoice() {
    if (pianoVoiceCleaned) return;

    pianoVoiceCleaned = true;

if (pianoVoice) {
    pianoVoice.cleaned = true;
}
   
    if (pianoVoiceCleanupTimer !== null) {
        clearTimeout(pianoVoiceCleanupTimer);
        pianoVoiceCleanupTimer = null;
    }

    pianoOscillators.forEach((node) => {
        if (!node) return;

        try {
            node.onended = null;
            node.disconnect();
        } catch (error) {
            // Node was already disconnected.
        }
    });

    pianoProcessingNodes.forEach((node) => {
        if (!node) return;

        try {
            node.disconnect();
        } catch (error) {
            // Node was already disconnected.
        }
    });

    removePianoVoiceReference();
}

function stealPianoVoice() {
    if (
        pianoVoiceCleaned ||
        pianoVoiceStopRequested
    ) {
        return;
    }

    pianoVoiceStopRequested = true;

    const stealNow = ctx.currentTime;
    const fadeDuration =
    frequency < 110
        ? 0.085
        : frequency < 220
            ? 0.06
            : 0.04;
    
    const stopTime =
    stealNow + fadeDuration + 0.025;

    voiceOut.gain.cancelScheduledValues(
        stealNow
    );

    voiceOut.gain.setValueAtTime(
        Math.max(
            0.0001,
            voiceOut.gain.value
        ),
        stealNow
    );

    voiceOut.gain.exponentialRampToValueAtTime(
        0.0001,
        stealNow + fadeDuration
    );

    pianoTextureGain.gain.cancelScheduledValues(
        stealNow
    );

    pianoTextureGain.gain.setTargetAtTime(
        0.0001,
        stealNow,
        0.012
    );

    pianoOscillators.forEach((node) => {
        if (!node?.stop) return;

        try {
            node.stop(stopTime);
        } catch (error) {
            // Source may already have a stop time.
        }
    });

    if(pianoVoiceCleanupTimer!==null)clearTimeout(pianoVoiceCleanupTimer);
    pianoVoiceCleanupTimer = setTimeout(
        cleanupPianoVoice,
        (fadeDuration + 0.08) * 1000
    );
}

pianoVoice = {
    frequency, dbVoiceKey,
    cleaned: false,

    boundResonanceMorphGainA,
    boundResonanceMorphGainB,
    
    oscillators: pianoOscillators,
    nodes: pianoProcessingNodes,

    steal: stealPianoVoice,
    cleanup: cleanupPianoVoice
};

activePianoNodes.push(pianoVoice);

const naturalCleanupDelay =
    Math.max(
        0,
        pianoTailEnd -
        ctx.currentTime +
        0.25
    ) * 1000;

pianoVoiceCleanupTimer = setTimeout(
    cleanupPianoVoice,
    naturalCleanupDelay
);

startPianoWaveFusionModulation();
return pianoVoice;
}

function applyPresetSettings(preset) {
    if (preset) { g7Load(preset.genesisModFx); g8Load(preset.genesisFx); }
    dbPitchEnvApplyPreset(preset);
    dbRingApplyPreset(preset);
    dbDriveApplyPreset(preset);
    dbSHApplyPreset(preset);
    dbGateApplyPreset(preset);
    if (!preset) return;
    agLoad(preset);
    dbTextureLoad(preset);
    dbSpectral.load(preset);
    genesisSetControls(preset);
    if (dbBindingReady) dbExitBindingForPreset();
    else dbReleaseAllBindings();

    // Preset changes must reset arpeggiator state, never carry over latched
    // notes or a running timer into another sound. Switching presets stays silent.
    stopDreamArp();
    arpHeldNotes.clear();
    arpPlayedOrder = [];
    clearKeyHighlights();
    dreamArpEnabled = preset.arpEnabled === true;
    arpLatchEnabled = preset.arpLatch === true;
    arpRate = Math.max(1, Math.min(4, Number(preset.arpRate ?? 2) || 2));
    arpMode = ["up", "down", "updown", "random", "asPlayed"].includes(preset.arpMode) ? preset.arpMode : "up";
    arpGate = Math.max(0.1, Math.min(1, Number(preset.arpGate ?? .7)));
    arpTempo = Math.max(40, Math.min(220, Number(preset.arpTempo ?? 100)));
    if (dreamArpEnabledCheckbox) dreamArpEnabledCheckbox.checked = dreamArpEnabled;
    if (arpLatchCheckbox) arpLatchCheckbox.checked = arpLatchEnabled;
    if (arpRateSlider) arpRateSlider.value = arpRate;
    if (arpGateSlider) arpGateSlider.value = Math.round(arpGate * 100);
    if (arpModeSelect) arpModeSelect.value = arpMode;
    if (arpTempoSlider) arpTempoSlider.value = arpTempo;
    if (arpRateValue) arpRateValue.textContent = arpRateLabels[arpRate];
    if (arpGateValue) arpGateValue.textContent = `${Math.round(arpGate * 100)}%`;
    if (arpTempoValue) arpTempoValue.textContent = `${Math.round(arpTempo)} BPM`;

    // Legacy factory/user presets are neutral by default. Explicit new
    // resonant-field values are remembered in newly saved user presets.
    if (beatTrackingMode) beatTrackingMode.value = preset.beatTrackingMode ?? "natural";
    if (beatRateSlider) beatRateSlider.value = preset.beatRate ?? 0.5;
    if (beatTempoSlider) beatTempoSlider.value = preset.beatTempo ?? 120;
    if (beatDivisionSelect) beatDivisionSelect.value = preset.beatDivision ?? 1;
    refreshBeatTrackingUI();
    updateActiveSynthOscBDetune();
    updateActiveSynthVoiceSpread();
    currentCoherence = clampResonantValue(preset.coherence ?? 0);
    currentDecoherence = clampResonantValue(preset.decoherence ?? 0);
    if (coherenceSlider) coherenceSlider.value = currentCoherence;
    if (decoherenceSlider) decoherenceSlider.value = currentDecoherence;
    updateResonantFieldDisplay();
    updateActiveResonantFields();

    // Polynomial Rings / Krull Dimension: legacy factory and user presets
    // always reset to a strict bypass, protecting approved sound design.
    setPolynomialRingState({
        enabled: preset.polynomialRingEnabled === true,
        amount: preset.polynomialRingAmount ?? 35,
        degree: preset.polynomialRingDegree ?? 3,
        character: preset.polynomialRingCharacter ?? "hybrid",
        dimension: preset.krullDimension ?? 1
    });

// Dream Binder — Preset FM Resonance
currentFmAmount = Number(preset.fmAmount ?? 0);

// Dream Binder — FM Amount Interface Synchronization
const fmAmountSlider = document.getElementById("fmAmount");
const fmAmountDisplay = document.getElementById("fmAmountValue");

if (fmAmountSlider) {
    fmAmountSlider.value = currentFmAmount;
}

if (fmAmountDisplay) {
    fmAmountDisplay.textContent = `${currentFmAmount}%`;
}
    
// Dream Binder — Preset FM Ratio
currentFmRatio = Number(preset.fmRatio ?? 3.5);

// ========================================
// DREAM BINDER — FM RATIO PRESET SYNC
// ========================================

const fmRatioSlider = document.getElementById("fmRatio");
const fmRatioDisplay = document.getElementById("fmRatioValue");

if (fmRatioSlider) {
    fmRatioSlider.value = currentFmRatio;
}

if (fmRatioDisplay) {
    fmRatioDisplay.textContent = currentFmRatio.toFixed(1);
}
    
// Dream Binder — Preset FM Attack
currentFmAttack = Number(preset.fmAttack ?? 0.01);

// ========================================
// DREAM BINDER — FM ATTACK PRESET SYNC
// ========================================

const fmAttackSlider = document.getElementById("fmAttack");
const fmAttackDisplay = document.getElementById("fmAttackValue");

if (fmAttackSlider) {
    fmAttackSlider.value = currentFmAttack;
}

if (fmAttackDisplay) {
    fmAttackDisplay.textContent = `${currentFmAttack.toFixed(2)} s`;
}
    
// Dream Binder — Preset FM Decay
currentFmDecay = Number(preset.fmDecay ?? 0.8);

// ========================================
// DREAM BINDER — FM DECAY PRESET SYNC
// ========================================

const fmDecaySlider = document.getElementById("fmDecay");
const fmDecayDisplay = document.getElementById("fmDecayValue");

if (fmDecaySlider) {
    fmDecaySlider.value = currentFmDecay;
}

if (fmDecayDisplay) {
    fmDecayDisplay.textContent = `${currentFmDecay.toFixed(2)} s`;
}
    
// Dream Binder — Preset FM Sustain
currentFmSustain = Number(preset.fmSustain ?? 0.0);

// ========================================
// DREAM BINDER — FM SUSTAIN PRESET SYNC
// ========================================

const fmSustainSlider = document.getElementById("fmSustain");
const fmSustainDisplay = document.getElementById("fmSustainValue");

if (fmSustainSlider) {
    fmSustainSlider.value = currentFmSustain;
}

if (fmSustainDisplay) {
    fmSustainDisplay.textContent = `${Math.round(currentFmSustain * 100)}%`;
}
    
// Dream Binder — Preset FM Release
currentFmRelease = Number(preset.fmRelease ?? 0.3);

// ========================================
// DREAM BINDER — FM RELEASE PRESET SYNC
// ========================================

const fmReleaseSlider = document.getElementById("fmRelease");
const fmReleaseDisplay = document.getElementById("fmReleaseValue");

if (fmReleaseSlider) {
    fmReleaseSlider.value = currentFmRelease;
}

if (fmReleaseDisplay) {
    fmReleaseDisplay.textContent = `${currentFmRelease.toFixed(2)} s`;
}
    
    toyPianoKeyClickEnabled =
        preset.mechanicalKeyClick === true;

    // Preset-specific mechanical key-down character
    toyPianoKeyDownGain =
        preset.mechanicalKeyDownGain ?? 0.35;

    toyPianoKeyDownFrequency =
        preset.mechanicalKeyDownFrequency ?? 950;
    
    currentResonanceSource =
        preset.engine || "synth";

    currentEngine =
        currentResonanceSource; // temporary compatibility bridge

    function setControl(control, value) {
        if (
            control &&
            value !== undefined &&
            value !== null
        ) {
            control.value = value;
        }
    }

    function setCheckbox(control, value) {
        if (
            control &&
            value !== undefined &&
            value !== null
        ) {
            control.checked = Boolean(value);
        }
    }

    // ========================================
    // Shared controls
    // These can be used by synth and piano
    // ========================================

    setControl(
        attackSlider,
        preset.attack
    );

    setControl(
        decaySlider,
        preset.decay
    );

    setControl(
        sustainSlider,
        preset.sustain
    );

    setControl(
        releaseSlider,
        preset.release
    );

    setControl(
        originSelect,
        preset.origin
    );

    setControl(
        presenceSlider,
        preset.presence
    );

    setControl(
        waveFusionSlider,
        preset.waveFusion
    );

    setControl(
        waveFusionCurveSelect,
        preset.waveFusionCurve
    );

    setCheckbox(
        dreamMorphMotionCheckbox,
        preset.dreamMorphMotion
    );

    setControl(
        noiseTypeSelect,
        preset.noiseType
    );

    setControl(
        noiseAmountSlider,
        preset.noiseAmount
    );

    setControl(
        driftSlider,
        preset.drift
    );

    setControl(
        stereoWidthSlider,
        preset.stereoWidth
    );

    setCheckbox(
        deepDreamOrbitCheckbox,
        preset.deepDreamOrbit
    );

    setControl(
        reverbMixSlider,
        preset.reverbMix
    );

    setControl(
        reverbDecaySlider,
        preset.reverbDecay
    );

    setControl(
        delayMixSlider,
        preset.delayMix
    );

    setControl(
        delayTimeSlider,
        preset.delayTime
    );

    setControl(
        delayFeedbackSlider,
        preset.delayFeedback
    );

    setControl(
        masterVolume,
        preset.masterVolume
    );

    // ========================================
    // Piano-specific controls
    // ========================================

    pianoPresetSoundboardBloom = preset.soundboardBloom ?? 1.0;

    // ========================================
    // Synth-specific controls
    // ========================================

    if (currentResonanceSource === "synth") {
        setControl(
            waveformSelect,
            preset.waveform
        );

        setControl(
            waveformBSelect,
            preset.waveformB
        );

        setControl(
            oscBLevelSlider,
            preset.oscBLevel
        );

        setControl(
            oscBDetuneSlider,
            preset.oscBDetune
        );

        setControl(
            subWaveformSelect,
            preset.subWaveform
        );

        setControl(
            subLevelSlider,
            preset.subLevel
        );

        setControl(
            filterTypeSelect,
            preset.filterType
        );

        setControl(
            cutoffSlider,
            preset.cutoff
        );

        setControl(
            resonanceSlider,
            preset.resonance
        );

        setControl(
            lfoRateSlider,
            preset.lfoRate
        );

        setControl(
            lfoAmountSlider,
            preset.lfoAmount
        );

        setControl(
            lfoDestinationSelect,
            preset.lfoDestination
        );

        setControl(
            voiceSpreadSlider,
            preset.voiceSpread
        );

        setControl(
            glideTimeSlider,
            preset.glideTime
        );

        setCheckbox(
            glideEnabledCheckbox,
            preset.glideEnabled
        );
    }

    // ========================================
    // Apply shared effects to active audio nodes
    // Programmatically changing slider.value does
    // not trigger the slider input listeners.
    // ========================================

    if (audioContext) {
        const now = audioContext.currentTime;

        if (
            masterGain &&
            preset.masterVolume !== undefined
        ) {
            masterGain.gain.setTargetAtTime(
                Number(masterVolume.value),
                now,
                0.01
            );
        }

        if (
            dryGain &&
            reverbWetGain &&
            preset.reverbMix !== undefined
        ) {
            const reverbMix =
                Number(reverbMixSlider.value);

            dryGain.gain.setTargetAtTime(
                (1 - reverbMix)*g9DryScale(),
                now,
                0.01
            );

            reverbWetGain.gain.setTargetAtTime(
                reverbMix,
                now,
                0.01
            );
        }

        if (
            reverbNode &&
            preset.reverbDecay !== undefined
        ) {
            dbRequestReverbSwap();
        }

        if (
            delayDryGain &&
            delayWetGain &&
            preset.delayMix !== undefined
        ) {
            const delayMix =
                Number(delayMixSlider.value);

            delayDryGain.gain.setTargetAtTime(
                (1 - delayMix)*g9DryScale(),
                now,
                0.01
            );

            delayWetGain.gain.setTargetAtTime(
                delayMix,
                now,
                0.01
            );
        }

        if (
            delayNode &&
            preset.delayTime !== undefined
        ) {
            delayNode.delayTime.setTargetAtTime(
                Number(delayTimeSlider.value),
                now,
                0.01
            );
        }

        if (
            delayFeedbackGain &&
            preset.delayFeedback !== undefined
        ) {
            delayFeedbackGain.gain.setTargetAtTime(
                Number(delayFeedbackSlider.value),
                now,
                0.01
            );
        }
    }

    updateValueDisplays();
    stopAllNotes();
    stopActivePianoNodes();
    stopActiveChoirNodes();
}

function renderPresetBank(bankName) {
  if (!presetGrid) return;

  const bank = presetBanks[bankName] || {};
  presetGrid.innerHTML = "";

  const presetEntries = Object.entries(bank);

  if (presetEntries.length === 0) {
    presetGrid.innerHTML = `<p class="preset-message">No presets in this bank yet.</p>`;
    return;
  }

  presetEntries.forEach(([presetId, presetData]) => {
    const button = document.createElement("button");
    button.className = "preset-btn";
    button.dataset.preset = presetId;
    button.textContent = presetData.name;

    button.addEventListener("click", () => {
      applyPresetSettings({
        ...(presetData.settings || {}),
        engine: presetData.engine || presetData.settings?.engine || 'synth'
      });
      selectedUserPresetName=null;
      dbLoadedSound(presetData.name,bankName[0].toUpperCase()+bankName.slice(1)+' · '+(presetData.genre||''),presetData.designRole||'',presetData.dbFactoryId);
    });

    presetGrid.appendChild(button);
  });
}
function getCurrentPresetSettings() {
  const dbPitch = dbPitchEnvRead();
  const dbRingState = dbRingRead();
  const dbDriveState = dbDriveRead();
  const dbSHState = dbSHRead();
  const dbGateState = dbGateRead();
  // Snapshot the sound rather than only the legacy envelope/filter parameters.
  // Numeric values are serializable to JSON; checked boxes retain booleans.
  const get = (element, fallback = 0) => element ? Number(element.value) : fallback;
  return {
    ...dbSpectral.read(),
    ...agRead(),
    ...dbTextureRead(),
    genesisModFx: g7Read(),
    genesisFx: {...g8State},
    dbRingEnabled: dbRingState.enabled,
    dbRingFrequency: dbRingState.frequency,
    dbRingDepth: dbRingState.depth,
    dbRingMode: dbRingState.mode,
    dbDriveEnabled: dbDriveState.enabled,
    dbDriveAmount: dbDriveState.amount,
    dbDriveMix: dbDriveState.mix,
    dbDriveTone: dbDriveState.tone,
    dbDriveCharacter: dbDriveState.character,
    dbSHEnabled: dbSHState.enabled,
    dbSHRate: dbSHState.rate,
    dbSHDepth: dbSHState.depth,
    dbSHDestination: dbSHState.destination,
    dbGateEnabled: dbGateState.enabled,
    dbGateBpm: dbGateState.bpm,
    dbGateDivision: dbGateState.division,
    dbGateDepth: dbGateState.depth,
    dbGateDuty: dbGateState.duty,
    dbPitchEnvEnabled: dbPitch.enabled,
    dbPitchEnvAmount: dbPitch.amount,
    dbPitchEnvAttack: dbPitch.attack,
    dbPitchEnvDecay: dbPitch.decay,
    dbPitchEnvCurve: dbPitch.curve,
    engine: currentResonanceSource,
    mechanicalKeyClick: toyPianoKeyClickEnabled,
    mechanicalKeyDownGain: toyPianoKeyDownGain,
    mechanicalKeyDownFrequency: toyPianoKeyDownFrequency,
    soundboardBloom: pianoPresetSoundboardBloom,
    waveform: waveformSelect?.value ?? "sine",
    waveformB: waveformBSelect?.value ?? "sawtooth",
    origin: originSelect?.value ?? "pure",
    waveFusion: get(waveFusionSlider, 50),
    waveFusionCurve: waveFusionCurveSelect?.value ?? "smooth",
    dreamMorphMotion: Boolean(dreamMorphMotionCheckbox?.checked),
    subWaveform: subWaveformSelect?.value ?? "sine",
    subLevel: get(subLevelSlider),
    oscBLevel: get(oscBLevelSlider, 0.35),
    ...Object.fromEntries(genesisTuningIds.map(id=>[id,getValue(document.getElementById(id),genesisTuningDefaults[id])])),
    voiceSpread: get(voiceSpreadSlider),
    genesisMode: genesisModeSelect?.value === 'stereo' ? 'stereo' : 'legacy',
    genesisWidth: get(genesisWidthSlider, 85),
    ...genesisFilterSettings(), ...gLfoSettings(),
    beatTrackingMode: beatTrackingMode?.value ?? "natural",
    beatRate: get(beatRateSlider, 0.5),
    beatTempo: get(beatTempoSlider, 120),
    beatDivision: get(beatDivisionSelect, 1),
    fmAmount: currentFmAmount,
    fmRatio: currentFmRatio,
    fmAttack: currentFmAttack,
    fmDecay: currentFmDecay,
    fmSustain: currentFmSustain,
    fmRelease: currentFmRelease,
    coherence: currentCoherence,
    decoherence: currentDecoherence,    polynomialRingEnabled: polynomialRingState.enabled,
    polynomialRingAmount: polynomialRingState.amount,
    polynomialRingDegree: polynomialRingState.degree,
    polynomialRingCharacter: polynomialRingState.character,
    krullDimension: polynomialRingState.dimension,

    attack: get(attackSlider, 0.05),
    decay: get(decaySlider, 0.2),
    sustain: get(sustainSlider, 0.7),
    release: get(releaseSlider, 0.5),
    filterType: filterTypeSelect?.value ?? "lowpass",
    cutoff: get(cutoffSlider, 4000),
    resonance: get(resonanceSlider, 1),
    lfoRate: get(lfoRateSlider, 2),
    lfoAmount: get(lfoAmountSlider),
    lfoDestination: lfoDestinationSelect?.value ?? "filter",
    noiseType: noiseTypeSelect?.value ?? "white",
    noiseAmount: get(noiseAmountSlider),
    drift: get(driftSlider),
    stereoWidth: get(stereoWidthSlider),
    deepDreamOrbit: Boolean(deepDreamOrbitCheckbox?.checked),
    glideEnabled: Boolean(glideEnabledCheckbox?.checked),
    glideTime: get(glideTimeSlider, 0.12),
    reverbMix: get(reverbMixSlider, 0.25),
    reverbDecay: get(reverbDecaySlider, 3),
    delayMix: get(delayMixSlider, 0.55),
    delayTime: get(delayTimeSlider, 0.55),
    delayFeedback: get(delayFeedbackSlider, 0.55),
    masterVolume: get(masterVolume, 0.25),
    presence: get(presenceSlider),
    arpEnabled: dreamArpEnabled,
    arpLatch: arpLatchEnabled,
    arpRate: arpRate,
    arpMode: arpMode,
    arpGate: arpGate,
    arpTempo: arpTempo,
    // Performance state (latched keys / held notes) is intentionally not saved.
  };
}

const USER_PRESETS_KEY = "dreamwellNamedPresets"; // Existing key retained: no lost saves.

function getSavedPresets() {
  try {
    const stored = JSON.parse(localStorage.getItem(USER_PRESETS_KEY) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {};
    const result = Object.create(null);
    for (const [name, settings] of Object.entries(stored)) {
      if (name && settings && typeof settings === "object" && !Array.isArray(settings)) {
        result[name] = settings;
      }
    }
    return result;
  } catch (err) {
    showPresetMessage("Saved presets could not be read from this browser.");
    return {};
  }
}

function saveSavedPresets(presets) {
  try {
    localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(presets));
    return true;
  } catch (err) {
    showPresetMessage("Unable to save here. Check browser storage or export your sounds.");
    return false;
  }
}

function validatePresetName(name) {
  const trimmed = String(name ?? "").trim();
  return trimmed.length > 0 && trimmed.length <= 75 &&
    !["__proto__", "constructor", "prototype"].includes(trimmed) ? trimmed : null;
}

saveNamedPresetButton?.addEventListener("click", () => {
  const name = validatePresetName(presetNameInput?.value);
  if (!name) return showPresetMessage("Enter a preset name (up to 75 characters).");
  const presets = getSavedPresets();
  if (Object.hasOwn(presets, name) && !confirm(`Overwrite your saved preset "${name}"?`)) return;
  presets[name] = getCurrentPresetSettings();
  if (!saveSavedPresets(presets)) return;
  selectedUserPresetName = name;
  selectPresetBank("user");
  showPresetMessage(`Saved "${name}" on this device. Export a backup if it's important.`);
});

// User presets can always be loaded from the My Presets tab.
// Keep legacy buttons functional if an older HTML revision contains them.
loadNamedPresetButton?.addEventListener("click", () => {
  const name = savedPresetSelect?.value || selectedUserPresetName;
  const preset = getSavedPresets()[name];
  if (!preset) return showPresetMessage("Choose a saved sound first.");
  applyPresetSettings(preset);
  selectedUserPresetName=name; dbLoadedSound(name,"My Presets", "");
  if (presetNameInput) presetNameInput.value = name;
  showPresetMessage(`Loaded "${name}".`);
});

document.getElementById("renameNamedPreset")?.addEventListener("click", () => {
  if (!selectedUserPresetName) return showPresetMessage("Choose a sound in My Presets to rename.");
  const newName = validatePresetName(presetNameInput?.value);
  if (!newName) return showPresetMessage("Enter a new name (up to 75 characters).");
  if (newName === selectedUserPresetName) return showPresetMessage("Name has not changed.");
  const presets = getSavedPresets();
  if (!Object.hasOwn(presets, selectedUserPresetName)) return showPresetMessage("Saved sound not found.");
  if (Object.hasOwn(presets, newName) && !confirm(`Overwrite the saved sound named "${newName}"?`)) return;
  presets[newName] = presets[selectedUserPresetName];
  delete presets[selectedUserPresetName];
  if (!saveSavedPresets(presets)) return;
  selectedUserPresetName = newName;
  selectPresetBank("user");
  showPresetMessage(`Renamed to "${newName}".`);
});

deleteNamedPresetButton?.addEventListener("click", () => {
  if (!selectedUserPresetName) return showPresetMessage("Choose a sound in My Presets to delete.");
  const name = selectedUserPresetName;
  if (!confirm(`Delete saved sound "${name}"? This cannot be undone.`)) return;
  const presets = getSavedPresets();
  if (!Object.hasOwn(presets, name)) return showPresetMessage("Saved sound not found.");
  delete presets[name];
  if (!saveSavedPresets(presets)) return;
  selectedUserPresetName = null;
  if (presetNameInput) presetNameInput.value = "";
  selectPresetBank("user");
  showPresetMessage(`Deleted "${name}".`);
});

document.getElementById("exportNamedPresets")?.addEventListener("click", () => {
  const data = {format: "dream-binder-user-presets", version: 1, presets: getSavedPresets()};
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: "application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "Dream_Binder_My_Presets.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  showPresetMessage("Backup download requested. Keep the JSON file somewhere safe.");
});

document.getElementById("importNamedPresets")?.addEventListener("change", async (event) => {
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error("File exceeds 1 MB.");
    const contents = JSON.parse(await file.text());
    if (contents?.format !== "dream-binder-user-presets" ||
        contents.version !== 1 || !contents.presets ||
        typeof contents.presets !== "object" || Array.isArray(contents.presets)) {
      throw new Error("Not a Dream Binder preset backup.");
    }
    const imported = Object.entries(contents.presets);
    if (imported.length > 500) throw new Error("Too many presets in this file.");
    const merged = getSavedPresets();
    let count = 0;
    for (const [rawName, settings] of imported) {
      const name = validatePresetName(rawName);
      if (!name || !settings || typeof settings !== "object" || Array.isArray(settings)) continue;
      if (Object.hasOwn(merged, name)) continue; // Keep locally saved sounds intact.
      merged[name] = settings;
      count++;
    }
    if (!saveSavedPresets(merged)) return;
    selectPresetBank("user");
    showPresetMessage(`Imported ${count} new sound${count === 1 ? "" : "s"}. Existing names were kept.`);
  } catch (err) {
    showPresetMessage(`Import failed: ${err.message}`);
  } finally {
    input.value = "";
  }
});

dreamArpEnabledCheckbox.addEventListener("change", () => {
  dreamArpEnabled = dreamArpEnabledCheckbox.checked;
  if (!dreamArpEnabled) {
    stopDreamArp();
    arpHeldNotes.clear();
    arpPlayedOrder = [];
    clearKeyHighlights();
  }
});

arpLatchCheckbox.addEventListener("change", () => {
  arpLatchEnabled = arpLatchCheckbox.checked;

  if (!arpLatchEnabled) {
    dbReleaseAllBindings();
    refreshLatchedKeyHighlights();
    const latchedNotes =
      Array.from(arpHeldNotes);

    arpHeldNotes.clear();

    if (dreamArpEnabled) {
      stopDreamArp();
    } else {
      latchedNotes.forEach((noteId) => {
    endInputNote(Number(noteId));
});
    }

    clearKeyHighlights();
  }
});

function refreshPlayingArpClock() {
  if (dreamArpEnabled && arpHeldNotes.size && arpTimer) {
    stopDreamArp();
    startDreamArp();
  }
}
arpRateSlider.addEventListener("input", () => {
  arpRate = Number(arpRateSlider.value);
  arpRateValue.textContent = arpRateLabels[arpRate];
  refreshPlayingArpClock();
});
arpTempoSlider?.addEventListener("input", () => {
  arpTempo = Math.max(40, Math.min(220, Number(arpTempoSlider.value)));
  arpTempoValue.textContent = `${arpTempo} BPM`;
  refreshPlayingArpClock();
});

arpGateSlider.addEventListener("input", () => {
  arpGate = Number(arpGateSlider.value) / 100;
  arpGateValue.textContent =
    `${arpGateSlider.value}%`;
});

arpModeSelect.addEventListener("change", () => {
  arpMode = arpModeSelect.value;
  arpStepIndex = 0;
  arpDirection = 1;
});

arpRateValue.textContent = arpRateLabels[arpRate];

keys.forEach((key) => {
  key.addEventListener("mousedown", () => {
  if (Date.now() - lastTouchTime < 500) return;

  beginInputNote(getKeyFrequency(key));
});

  key.addEventListener("mouseup", () => {
    endInputNote(getKeyFrequency(key));
  });

  key.addEventListener("mouseleave", () => {
    endInputNote(getKeyFrequency(key));
  });
});

document.addEventListener(
  "touchstart",
  (event) => {

    lastTouchTime = Date.now();

    let touchedKeyboard = false;

    Array.from(event.changedTouches).forEach((touch) => {
      const key = getKeyFromPoint(touch.clientX, touch.clientY);

      if (key) {
        touchedKeyboard = true;
        startTouchNote(touch);
      }
    });

    if (touchedKeyboard) event.preventDefault();
  },
  { passive: false }
);

document.addEventListener(
  "touchmove",
  (event) => {
    let movedOnKeyboard = false;

    Array.from(event.changedTouches).forEach((touch) => {
      if (activeTouchKeys.has(touch.identifier)) {
        movedOnKeyboard = true;
        moveTouchNote(touch);
      }
    });

    if (movedOnKeyboard) event.preventDefault();
  },
  { passive: false }
);

document.addEventListener(
  "touchend",
  (event) => {
    Array.from(event.changedTouches).forEach((touch) => {
      stopTouchNote(touch);
    });
  },
  { passive: false }
);

document.addEventListener(
  "touchcancel",
  (event) => {
    Array.from(event.changedTouches).forEach((touch) => {
      stopTouchNote(touch);
    });
  },
  { passive: false }
);

if (octaveDownButton) {
  octaveDownButton.addEventListener("click", () => {
    octaveShift = Math.max(octaveShift - 1, -2);
    updateKeyboardOctave();
  });
}

if (octaveUpButton) {
  octaveUpButton.addEventListener("click", () => {
    octaveShift = Math.min(octaveShift + 1, 2);
    updateKeyboardOctave();
  });
}
// Live Synth Waveform Switching
waveformSelect?.addEventListener(
    "change",
    updateActiveSynthWaveforms
);

waveformBSelect?.addEventListener(
    "change",
    updateActiveSynthWaveforms
);

// Live Synth Sub Waveform Selection
subWaveformSelect?.addEventListener(
    "change",
    updateActiveSynthSubWaveform
);

// Live Synth Sub Level Control
subLevelSlider?.addEventListener(
    "input",
    updateActiveSynthSubLevel
);

// Genesis II: fine, semitone and octave tuning share the same click-free path.
for (const id of genesisTuningIds) {
    document.getElementById(id)?.addEventListener('input',()=>{
        genesisRefreshDisplay();
        updateActiveSynthOscBDetune();
    });
}
genesisModeSelect?.addEventListener('change',genesisRefreshDisplay);
document.querySelectorAll('[data-genesis-mode]').forEach(button=>button.addEventListener('click',()=>{
    genesisModeSelect.value=button.dataset.genesisMode;
    genesisModeSelect.dispatchEvent(new Event('change',{bubbles:true}));
}));

// Genesis width is live for single-mode held notes; Binding uses its existing
// per-source snapshot/revoice mechanism. Mode changes apply on the next note.
genesisWidthSlider?.addEventListener('input', () => {
    genesisRefreshDisplay();
    if (!audioContext) return;
    activeNotes.forEach(note => {
        note.unisonOscillators?.forEach(({pan}, index) => {
            if (pan) pan.pan.setTargetAtTime((index % 2 === 0 ? -1 : 1) * genesisWidth(), audioContext.currentTime, .035);
        });
    });
});
// Live Synth Voice Spread
voiceSpreadSlider?.addEventListener(
    "input",
    updateActiveSynthVoiceSpread
);

// Live Synth LFO Rate
lfoRateSlider?.addEventListener(
    "input",
    updateActiveSynthLFORate
);

// Live Synth LFO Amount
lfoAmountSlider?.addEventListener(
    "input",
    updateActiveSynthLFOAmount
);

// ========================================
// Live Synth LFO Destination Listener
// ========================================

lfoDestinationSelect?.addEventListener(
    "change",
    updateActiveSynthLFODestination
);

renderPresetBank("signature");
updateKeyboardOctave();
updateValueDisplays();


// ========================================
// DREAM BINDER — WEB MIDI / AKAI MPK MINI
// Browser MIDI input is opt-in and affects the existing instrument voice
// functions only. No Piano/Choir DSP, presets or effects are rewritten.
// ========================================
const midiState = {
    access: null, input: null, pressed: new Map(), deferred: new Set(),
    sustain: false, channel: 'all'
};
const midiDeviceSelect = document.getElementById('midiDevice');
const midiChannelSelect = document.getElementById('midiChannel');
const midiStatus = document.getElementById('midiStatus');
function midiSetStatus(message) {
    if (midiStatus) midiStatus.textContent = message;
}
function midiFrequency(noteNumber) {
    return 440 * Math.pow(2, (noteNumber - 69) / 12);
}
function midiKey(channel, noteNumber) { return `${channel}:${noteNumber}`; }
function midiRelease(key) {
    const frequency = midiState.pressed.get(key);
    if (frequency === undefined) return;
    midiState.pressed.delete(key);
    midiState.deferred.delete(key);
    endInputNote(frequency);
}
function midiPanic() {
    for (const key of [...midiState.pressed.keys()]) midiRelease(key);
    midiState.deferred.clear();
    midiState.sustain = false;
    // Clear an active arpeggiator only when latch isn't intentionally on.
    if (dreamArpEnabled && !arpLatchEnabled && arpHeldNotes.size === 0) stopDreamArp();
    midiSetStatus(midiState.input ? `Connected: ${midiState.input.name}` : 'No MIDI device selected');
}
function midiMessage(event) {
    const data = event.data;
    if (!data || data.length < 2) return;
    const status = data[0];
    if (status < 0x80 || status >= 0xf0) return;
    const channel = (status & 0x0f) + 1;
    if (midiState.channel !== 'all' && Number(midiState.channel) !== channel) return;
    const type = status & 0xf0;
    const note = data[1];
    const velocity = data[2] ?? 0;
    const key = midiKey(channel, note);
    if (type === 0x90 && velocity > 0) {
        // Ignore duplicate Note On until Note Off; repeated notes remain playable.
        if (midiState.deferred.has(key)) { midiRelease(key); }
        else if (midiState.pressed.has(key)) return;
        const frequency = midiFrequency(note);
        midiState.pressed.set(key, frequency);
        beginInputNote(frequency);
    } else if (type === 0x80 || (type === 0x90 && velocity === 0)) {
        if (midiState.sustain) midiState.deferred.add(key);
        else midiRelease(key);
    } else if (type === 0xb0) {
        if (note === 64) {
            const wasSustained = midiState.sustain;
            midiState.sustain = velocity >= 64;
            if (wasSustained && !midiState.sustain) {
                for (const heldKey of [...midiState.deferred]) midiRelease(heldKey);
            }
        } else if (note === 120 || note === 123) {
            midiPanic();
        }
    }
}
function midiSelectInput(id) {
    if (midiState.input) midiState.input.onmidimessage = null;
    midiPanic();
    midiState.input = null;
    if (!midiState.access || !id) { midiSetStatus('Select a MIDI input'); return; }
    const input = midiState.access.inputs.get(id);
    if (!input || input.state !== 'connected') {
        midiSetStatus('MIDI input unavailable'); return;
    }
    midiState.input = input;
    input.onmidimessage = midiMessage;
    midiSetStatus(`Connected: ${input.name} — play the keys`);
}
function midiRefreshInputs() {
    if (!midiDeviceSelect || !midiState.access) return;
    const selected = midiState.input?.id || midiDeviceSelect.value;
    midiDeviceSelect.replaceChildren(new Option('Select MIDI input', ''));
    for (const input of midiState.access.inputs.values()) {
        if (input.state === 'connected') midiDeviceSelect.add(new Option(input.name || 'MIDI input', input.id));
    }
    if ([...midiDeviceSelect.options].some(option => option.value === selected)) {
        midiDeviceSelect.value = selected;
        if (midiState.input?.id !== selected) midiSelectInput(selected);
    } else {
        midiDeviceSelect.value = '';
        if (midiState.input) midiSelectInput('');
    }
}
async function midiEnable() {
    if (!navigator.requestMIDIAccess) {
        midiSetStatus('Web MIDI unavailable. Use a supported desktop Chromium browser over HTTPS or localhost.');
        return;
    }
    try {
        if (!midiState.access) midiState.access = await navigator.requestMIDIAccess({sysex:false});
        midiState.access.onstatechange = midiRefreshInputs;
        midiRefreshInputs();
        midiSetStatus('MIDI ready — select your MPK mini or other MIDI input');
    } catch (error) {
        midiSetStatus(`MIDI permission not granted: ${error?.message || 'access denied'}`);
    }
}
document.getElementById('midiEnable')?.addEventListener('click', midiEnable);
midiDeviceSelect?.addEventListener('change', () => midiSelectInput(midiDeviceSelect.value));
midiChannelSelect?.addEventListener('change', () => {
    midiPanic();
    midiState.channel = midiChannelSelect.value;
});
document.getElementById('midiPanic')?.addEventListener('click', midiPanic);
window.addEventListener('blur', () => { if (midiState.input) midiPanic(); });


// ============================================================================
// DREAM BINDER · PREMIUM STUDIO / BINDING OF DREAMS · V1
// Keeps every existing synthesis core and factory preset in place.
// All layers are created by existing createNote/createPianoNote/createChoirNote.
// Split: two independent patches across note regions; Layer: sum A+B.
// There is NO spectral morphing, per-note pitch bend, or fully independent
// real-time patch editing in this first Binding implementation.
// ============================================================================
const dbUI = {
    mode: document.getElementById('dbPerformanceMode'),
    A: document.getElementById('dbLayerA'), B: document.getElementById('dbLayerB'),
    balance: document.getElementById('dbBlend'), split: document.getElementById('dbSplitNote'),
    status: document.getElementById('dbBindingStatus')
};
// Stage 7.2: editable per-source Binding snapshots (session-local, never rewrite factory patches).
const dbBindingEdits = {A:{},B:{}};
let dbBindingEditTarget = 'A';
let dbBindingRefreshTimer = null;
const dbBindingEditorIds = new Set([
 ...dbSpectral.ids,
 'waveform','waveformB','origin','waveFusion','waveFusionCurve','dreamMorphMotion',
 'subWaveform','subLevel','oscBLevel',...genesisTuningIds,'voiceSpread','genesisMode','genesisWidth','beatTrackingMode',
 'beatRate','beatTempo','beatDivision','attack','decay','sustain','release',
 ...gLfoIds,...genesisFilterIds,'filterType','cutoff','resonance','lfoRate','lfoAmount','lfoDestination',
 ...agIds,...dbTextureIds,'noiseType','noiseAmount','drift','stereoWidth','deepDreamOrbit','glideEnabled',
 'glideTime','presence','fmAmount','fmRatio','fmAttack','fmDecay','fmSustain','fmRelease',
 'coherence','decoherence','polynomialRingEnabled','polynomialRingAmount',
 'polynomialRingDegree','polynomialRingCharacter','krullDimension',
 'dbPitchEnvEnabled','dbPitchEnvAmount','dbPitchEnvAttack','dbPitchEnvDecay','dbPitchEnvCurve',
 'dbRingEnabled','dbRingFrequency','dbRingDepth','dbRingMode',
 'dbDriveEnabled','dbDriveAmount','dbDriveMix','dbDriveTone','dbDriveCharacter',
 'dbSHEnabled','dbSHRate','dbSHDepth','dbSHDestination',
 'dbGateEnabled','dbGateBpm','dbGateDivision','dbGateDepth','dbGateDuty'
]);
function dbBindingEditablePatch(patch,side) {
 if (!patch || patch.engine === 'evolution') return patch;
 return {...patch,settings:{...patch.settings,...dbBindingEdits[side]}};
}
function dbBindingEditorLoad() {
 if (dbGetMode()==='off') return;
 const side=dbBindingEditTarget==='B'?'B':'A';
 const patch=dbSettingsForLayer(dbUI[side]?.value);
 if (!patch || patch.engine==='evolution') {
   const leaf=patch?.evolution?.leaves?.find(x=>x.patch?.engine==='synth');
   if(leaf) {
       const settings={...agDefaults,...dbTextureDefaults,...genesisTuningDefaults,...dbSpectral.defaults,...leaf.patch.settings,...dbBindingEdits[side]};
       agLoad(settings);
       dbTextureLoad(settings);
       dbSpectral.load(settings);
       for(const id of genesisTuningIds) document.getElementById(id).value=settings[id];
       genesisRefreshDisplay();
       dbSetStatus('Tuning edits apply to all Synth leaves of the selected Evolution. Other instruments remain unchanged.');
   } else dbSetStatus('No Synth leaf available for oscillator tuning in this source.');
   return;
 }
 const settings={...agDefaults,...dbTextureDefaults,genesisMode:'legacy',genesisWidth:85,...genesisTuningDefaults,...dbSpectral.defaults,...patch.settings,...dbBindingEdits[side]};
 dbSpectral.load(settings);
 // Display source parameters without mutating audio engine state or active voices.
 for(const id of dbBindingEditorIds) {
   const el=document.getElementById(id);
   if (!el || settings[id]===undefined) continue;
   if(el.type==='checkbox') el.checked=Boolean(settings[id]);
   else el.value=settings[id];
 }
 genesisRefreshDisplay();dbTextureDisplay();agDisplay();
}
function dbBindingRefreshHeld() {
 if(dbGetMode()==='off') return;
 // Revoice held/latching notes using the normal voice factories. This allows
 // structural DSP edits (waveshapers, oscillator types) without graph mutation.
 // Existing notes release through the established engine-specific pathways.
 for(const [key,entry] of [...dbHeldLayers.entries()]) {
   if(dbHeldLayers.get(key)!==entry) continue;
   const freq=Number(key), latched=Boolean(entry.latched);
   dbHeldLayers.delete(key);
   dbStopBindingEntry(freq,entry);
   dbBindingPress(freq);
   if(latched) {const fresh=dbHeldLayers.get(key);if(fresh)fresh.latched=true;setKeyActive(freq,false);setKeyLatched(freq,true);}
 }
}
function dbBindingScheduleRefresh() {
 clearTimeout(dbBindingRefreshTimer);
 dbBindingRefreshTimer=setTimeout(dbBindingRefreshHeld,130);
}
function dbBindingInitEditor() {
 const host=document.querySelector('#dbBindingStudio .db-bind-middle');
 if(!host || document.getElementById('dbBindingEditTarget')) return;
 const label=document.createElement('label');
 label.className='db-binding-edit-target';
 label.innerHTML='<span>LIVE SOUND EDIT TARGET</span><select id="dbBindingEditTarget" aria-label="Choose Binding sound to edit"><option value="A">SOURCE A</option><option value="B">SOURCE B</option><option value="both">BOTH SOURCES</option></select><small>Origin, Physics, Resonance & Motion edits apply to the selected Binding source. Complex DSP changes retrigger held notes.</small>';
 host.append(label);
 const select=label.querySelector('select');
 select.addEventListener('change',()=>{dbBindingEditTarget=select.value;if(select.value!=='both')dbBindingEditorLoad();});
 document.addEventListener('input',dbBindingHandleEdit,true);
 document.addEventListener('change',dbBindingHandleEdit,true);
 for(const side of ['A','B']) dbUI[side]?.addEventListener('change',()=>{dbBindingEdits[side]={};if(dbBindingEditTarget===side)dbBindingEditorLoad();});
}
function dbBindingHandleEdit(event) {
 if(dbGetMode()==='off' || !dbBindingEditorIds.has(event.target?.id)) return;
 // Texture, presence and orbit also live in the physical effects rack.
 if(!event.target.closest('.db-edit-pane, #dbEffectsRack')) return;
 const id=event.target.id;
 const el=event.target;
 const value=el.type==='checkbox'?el.checked:(el.type==='range'?Number(el.value):el.value);
 const sides=dbBindingEditTarget==='both'?['A','B']:[dbBindingEditTarget];
 for(const side of sides) dbBindingEdits[side][id]=value;
 if(dbTextureIds.includes(id)||id==='noiseAmount'){
   if(audioContext)for(const entry of dbHeldLayers.values())for(const layer of entry.layers)if(layer.engine==='synth'&&sides.includes(layer.side)&&layer.voice?.dbTextureSettings){
     const v=layer.voice;
     if(id==='noiseAmount')v.noiseGain?.gain.setTargetAtTime(value/100*.08,audioContext.currentTime,.05);
     dbTextureApplyVoice(v,audioContext,{...v.dbTextureSettings,[id]:value},id==='noiseAmount'?value:v.dbTextureAmount);
   }
   dbTextureDisplay();return;
 }
 if(dbSpectral.ids.includes(id)){
   for(const entry of dbHeldLayers.values()) for(const layer of entry.layers) if(layer.engine==='synth'&&sides.includes(layer.side)) layer.voice?.spectralVoice?.update(id,value);
   return; // structural changes only on next note
 }
 if(event.dbDreamMatrix && (id==='cutoff'||id==='resonance')) {
   if(audioContext) for(const entry of dbHeldLayers.values()) for(const layer of entry.layers) {
     if(layer.engine!=='synth'||!sides.includes(layer.side)||!layer.voice?.filter) continue;
     const param=id==='cutoff'?layer.voice.filter.frequency:layer.voice.filter.Q;
     param.setTargetAtTime(Math.max(0,value),audioContext.currentTime,.05);
   }
   return;
 }
 if(event.dbDreamMatrix && (id==='dbDriveMix'||id==='dbDriveTone')) {
   for(const entry of dbHeldLayers.values())for(const layer of entry.layers)if(layer.engine==='synth'&&sides.includes(layer.side))layer.voice?.dbDrive?.matrixUpdate(id,value);
   return;
 }
 if(event.dbDreamMatrix && (id==='dbRingFrequency'||id==='dbRingDepth')) {
   for(const entry of dbHeldLayers.values()) for(const layer of entry.layers) {
     if(layer.engine!=='synth'||!sides.includes(layer.side)||!layer.voice?.dbRing) continue;
     layer.voice.dbRing.update(id==='dbRingFrequency'?{frequency:value}:{depth:value});
   }
   return;
 }
 if(genesisFilterIds.includes(id)){for(const entry of dbHeldLayers.values())for(const layer of entry.layers)if(layer.engine==='synth'&&sides.includes(layer.side))genesisFilterLive(layer.voice,id,value,audioContext);return;}
 if(genesisTuningIds.includes(id)) {
   // Tune held Binding voices in place, including latched and Evolution leaves.
   // Use each leaf's own snapshot so unrelated parameters never leak across A/B.
   for(const entry of dbHeldLayers.values()) for(const layer of entry.layers) {
     if(layer.engine==='synth' && sides.includes(layer.side) && layer.voice?.genesisTuning) {
       genesisApplyNoteTuning(layer.voice,{...layer.voice.genesisTuning,[id]:value});
     }
   }
   return;
 }
 if(agIds.includes(id)){agDisplay();return;} // Analog structure changes apply to the next note.
 if(event.dbDreamMatrix) return; // Never retrigger held Binding voices for Matrix automation.
 dbBindingScheduleRefresh();
}
const DB_BINDING_STORAGE = 'dreamBinderBindingsV1';
const DB_EVOLUTION_STORAGE = 'dreamBinderResonanceEvolutionsV1';
// Eight immutable factory demonstrations. These are not written to the user's saved Evolutions.
// Generation II builds on the corresponding G1 snapshot, plus one new source.
const dbFactoryEvolutionRecipes = [{"id":"forgottenVoices","name":"Forgotten Voices","description":"Human choir and fractured antenna signals, a voice finding the doorway.","sources":["choir","textures:deadChannel"],"depth":1,"weights":[0.62,0.38]},{"id":"mechanicalMemories","name":"Mechanical Memories","description":"A natural piano and a clockwork pulse: human memory meets the machine.","sources":["keys:grandPiano","industrial:industrialIronPulse"],"depth":1,"weights":[0.65,0.35]},{"id":"celestialMachinery","name":"Celestial Machinery","description":"A luminous Dream Pad crossed with hollow metallic resonance.","sources":["signature:dreamPad","industrial:industrialCoolingReactor"],"depth":1,"weights":[0.65,0.35]},{"id":"sleepingCity","name":"The Sleeping City","description":"Nocturnal pad and syncopated EBM foundation.","sources":["pads:atlas_cityscapes_Empty_Boulevard","industrial:industrialBlackCircuit"],"depth":1,"weights":[0.6,0.4]},{"id":"echoesEternity","name":"Echoes of Eternity","description":"A lost voice grows into a shimmering wakeful harmonic field.","parent":"forgottenVoices","extra":"keys:astralKeys","depth":2,"weights":[0.7,0.3]},{"id":"fracturedChildhood","name":"Fractured Childhood","description":"A memory of piano and machinery becomes a fragile music box.","parent":"mechanicalMemories","extra":"keys:musicBoxToyPiano","depth":2,"weights":[0.75,0.25]},{"id":"ghostMachine","name":"Ghost in the Machine","description":"Celestial resonance and a machine acquire a second rhythmic life.","parent":"celestialMachinery","extra":"industrial:industrialStaticCorridor","depth":2,"weights":[0.74,0.26]},{"id":"cityNeverWas","name":"The City That Never Was","description":"Nocturnal bass and pad emerge into a dark electronic lead.","parent":"sleepingCity","extra":"leads:nightCaller","depth":2,"weights":[0.75,0.25]}];
// All factory Evolution leaves inherit the newly remastered voices. No old overrides.
function dbFactorySource(selection){
  if(selection==='choir'||selection==='piano'){
    const banks=selection==='choir'?['choir','signature']:['keys','signature'];
    for(const bank of banks)for(const patch of Object.values(presetBanks[bank]||{})){
      if((patch.engine||patch.settings?.engine)===selection) return {name:patch.name,engine:selection,settings:patch.settings};
    }
    throw Error(`No ${selection} factory sound is available.`);
  }
  const sep=selection.indexOf(':');
  const patch=presetBanks[selection.slice(0,sep)]?.[selection.slice(sep+1)];
  if(!patch)throw Error(`Factory source ${selection} is missing.`);
  return {name:patch.name,engine:patch.engine||patch.settings?.engine||'synth',settings:{...patch.settings}};
}
// Release 08.4: mobile showcase voicings, never change the 242 standalone patches.
const dbMobileEvolutionProfiles={
  celestialMachinery:{'Dream Pad':{presence:0,voiceSpread:0,release:1.0,gLfo2Amount:0},'Cooling Reactor':{release:.85,gLfo2Amount:0}},
  echoesEternity:{'Dream Choir':{release:1.15},'Dead Channel':{dbTextureMode:'filter'},'Astral Keys':{presence:0,voiceSpread:0,release:.85}},
  fracturedChildhood:{'Iron Pulse':{dbTextureMode:'harmonic'},'Music Box Toy Piano':{presence:0,voiceSpread:0,release:.65}},
  ghostMachine:{'Dream Pad':{presence:0,voiceSpread:0,release:.85,gLfo2Amount:0},'Cooling Reactor':{release:.7,gLfo2Amount:0},'Static Corridor':{release:.55,dbTextureMode:'filter'}},
  cityNeverWas:{'Empty Boulevard':{presence:0,voiceSpread:0,release:.85,gLfo2Amount:0},'Black Circuit':{dbTextureMode:'harmonic'},'Night Caller':{presence:0,voiceSpread:0,release:.65}}
};
const dbFactoryEvolutionCache=new Map();
function dbFactoryEvolution(id){
  if(dbFactoryEvolutionCache.has(id))return dbFactoryEvolutionCache.get(id);
  const recipe=dbFactoryEvolutionRecipes.find(x=>x.id===id);
  if(!recipe) return null;
  let leaves;
  if(recipe.parent){
    const previous=dbFactoryEvolution(recipe.parent);
    leaves=[...previous.leaves.map(x=>({...x,weight:x.weight*recipe.weights[0]})),
      {patch:structuredClone(dbFactorySource(recipe.extra)),weight:recipe.weights[1]}];
  }else{
    leaves=recipe.sources.map((source,i)=>({patch:structuredClone(dbFactorySource(source)),weight:recipe.weights[i]}));
  }
  const profile=/Android/i.test(navigator.userAgent)?dbMobileEvolutionProfiles[id]:null;
  if(profile)leaves=leaves.map(leaf=>({ ...leaf,patch:{...leaf.patch,settings:{...leaf.patch.settings,...(profile[leaf.patch.name]||{})}} }));
  const evolution={name:recipe.name,depth:recipe.depth,leaves,factory:true};
  dbFactoryEvolutionCache.set(id,evolution);
  return evolution;
}
function dbAuditionFactoryEvolution(id){
  try{
    const evo=dbFactoryEvolution(id);
    if(!evo||evo.leaves.length>dbEvolutionMaxLeaves)throw Error('This factory Evolution exceeds the device budget.');
    dbReleaseAllBindings();
    const backing=dbReleaseCompletePatch(evo.leaves[0].patch.settings,evo.leaves[0].patch.engine);
    const ambient=['forgottenVoices','celestialMachinery','echoesEternity','ghostMachine'].includes(id);
    Object.assign(backing,{arpEnabled:false,arpLatch:false,masterVolume:.23,reverbMix:ambient?.35:.19,reverbDecay:ambient?4.6:2.8,delayMix:ambient?.18:.13,delayTime:ambient?.49:.32,delayFeedback:.25,genesisModFx:{chorus:0,flanger:0,phaser:0},genesisFx:{low:0,mid:0,high:-1,spread:0,space:'warm'}});
    applyPresetSettings(backing);
    dbLoadedSound(evo.leaves[0].patch.name,'Evolution backing','Shared performance effects');
    dbFillLayerSelectors();
    dbUI.A.value=`factory-evolution:${id}`;
    // At zero balance Source B is silent, so the factory Evolution can be auditioned alone.
    dbUI.balance.value='0';
    dbUI.mode.value='layer';
    dbSyncMode();dbUpdateBlend();dbEvolutionUpdateLimit();
    closePresetBrowser();
    dbSetStatus(`∞ FACTORY EVOLUTION · ${evo.name} · G${evo.depth} · Play the keyboard to audition.`);
    document.getElementById('dbBindingStudio')?.scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){showPresetMessage(`Could not load factory Evolution: ${error.message}`);}
}
function dbRenderFactoryEvolutionBrowser(){
  const list=document.getElementById('presetBrowserList');if(!list)return;
  const intro=document.createElement('p');intro.className='db-factory-evolution-intro';
  intro.textContent='Eight curated sound combinations. Choose one to audition in Resonance Bindings. Your personal Evolutions remain separate.';
  list.append(intro);
  for(const generation of [1,2]){
    const heading=document.createElement('h3');heading.className='preset-collection-heading';
    heading.textContent=generation===1?'Generation I · First Resonance (4)':'Generation II · Evolved Resonance (4)';list.append(heading);
    for(const recipe of dbFactoryEvolutionRecipes.filter(x=>x.depth===generation)){
      const button=document.createElement('button');button.type='button';button.className='preset-browser-preset db-factory-evolution-item';
      const title=document.createElement('strong');title.textContent=recipe.name;
      const detail=document.createElement('small');detail.textContent=recipe.description;
      button.append(title,detail);
      if(recipe.parent){const lineage=document.createElement('small');lineage.className='db-factory-evolution-lineage';lineage.textContent=`G1 ${dbFactoryEvolutionRecipes.find(x=>x.id===recipe.parent).name} → G2 ${recipe.name}`;button.append(lineage);}
      button.addEventListener('click',()=>dbAuditionFactoryEvolution(recipe.id));list.append(button);
    }
  }
}

const dbEvolutionMaxDepth = /Android/i.test(navigator.userAgent) ? 4 : 8;
const dbEvolutionMaxLeaves = /Android/i.test(navigator.userAgent) ? 4 : 8;
function dbEvolutionLibrary(){try {const data=JSON.parse(localStorage.getItem(DB_EVOLUTION_STORAGE)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{};}catch(_){return {};}}
function dbEvolutionStore(data){localStorage.setItem(DB_EVOLUTION_STORAGE,JSON.stringify(data));}

const dbCapture = { A: null, B: null };
let dbAudioAnalyser = null;
let dbSpectrumFrame = 0;
let dbSpectrumLastAt = 0;
const dbPresetReadout={name:'Initialized',section:'Startup patch',role:'',edited:false,id:null,lastMode:'off'};
function dbRefreshLoadedSound(){
 const title=document.getElementById('dbLoadedPresetName'),meta=document.getElementById('dbLoadedPresetMeta');
 if(!title||!meta)return;
 const mode=dbGetMode();
 if(mode==='off'&&dbPresetReadout.lastMode!=='off')dbPresetReadout.edited=true;
 dbPresetReadout.lastMode=mode; let name=dbPresetReadout.name,detail=dbPresetReadout.section+(dbPresetReadout.role?' · '+dbPresetReadout.role:'');
 if(mode!=='off'){
   const a=dbSettingsForLayer(dbUI.A?.value),b=dbSettingsForLayer(dbUI.B?.value),blend=Number(dbUI.balance?.value??50);
   if(mode==='layer'&&(blend===0||blend===100)){
     const p=blend===0?a:b;name=p?.name||'Unassigned';detail=p?.engine==='evolution'?'Resonance Evolution · G'+p.evolution.depth:'Binding · Single audible source';
   }else{name=(a?.name||'Source A')+' + '+(b?.name||'Source B');detail=mode==='split'?'Split performance':'Resonance Binding · '+(100-blend)+' / '+blend;}
   if(Object.keys(dbBindingEdits.A).length||Object.keys(dbBindingEdits.B).length)detail+=' · Edited';
 }else if(dbPresetReadout.edited){detail+=' · Edited';name+=' *';}
 title.textContent=name;title.title=name;meta.textContent=detail;meta.title=detail;
 const engineDisplay=document.getElementById('dbEngineDisplay');
 if(engineDisplay)engineDisplay.textContent=mode==='off'?currentResonanceSource.toUpperCase()+' / RESONANCE SOURCE':'RESONANCE / '+mode.toUpperCase();
}
function dbLoadedSound(name,section,role='',id=null){
 Object.assign(dbPresetReadout,{name,section,role,id,edited:false,lastMode:dbGetMode()});dbRefreshLoadedSound();
 // Synchronize the existing engine navigation without re-triggering its handlers.
 for(const el of document.querySelectorAll('[data-db-nav]')){
   const active=el.dataset.dbNav===currentResonanceSource;
   el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
 }
}

function dbGetMode() { return dbUI.mode?.value || 'off'; }
function dbSetStatus(message) {
    if (dbUI.status) { dbUI.status.textContent = message; dbUI.status.dataset.state = dbGetMode() !== 'off' ? 'active' : 'idle'; }
}
// Two optional starter concepts for demonstrating A/B zones on the MPK Mini.
// These do not modify any original factory or Dream Atlas patches.
const dbPerformanceTemplates = {
    lowBassLead: {
        name:'Low Bass Lead · Performance',engine:'synth',settings:{
          waveform:'sawtooth',waveformB:'sine',origin:'hollow',waveFusion:26,
          oscBLevel:.32,oscBDetune:2,subWaveform:'sine',subLevel:66,
          attack:.025,decay:.48,sustain:.79,release:1.2,
          filterType:'lowpass',cutoff:940,resonance:1.4,voiceSpread:17,
          lfoRate:.13,lfoAmount:22,lfoDestination:'filter',
          noiseType:'dark',noiseAmount:3,drift:3,stereoWidth:18,
          deepDreamOrbit:false,fmAmount:11,fmRatio:1.5,fmAttack:.015,
          fmDecay:.3,fmSustain:.3,fmRelease:.3,coherence:12,decoherence:4,
          polynomialRingEnabled:false,masterVolume:.19,presence:20
        }
    },
    echoDropsPiano: {
        name:'Echo Drops Piano · Performance',engine:'piano',localEcho:true,settings:{
          attack:.018,decay:2.2,sustain:.28,release:3.1,
          origin:'dream',presence:24,waveFusion:10,waveFusionCurve:'smooth',
          dreamMorphMotion:false,noiseType:'air',noiseAmount:0,drift:0,
          stereoWidth:48,deepDreamOrbit:true,masterVolume:.55,
          reverbMix:.36,reverbDecay:4.8,delayMix:.28,delayTime:.34,
          delayFeedback:.34,soundboardBloom:1.4
        }
    }
};
function dbSettingsForLayer(selection) {
    if (!selection) return null;
    if (selection.startsWith('template:')) return dbPerformanceTemplates[selection.slice(9)] || null;
    if (selection === 'capture:A') return dbCapture.A ? {name:'Captured sound A',engine:dbCapture.A.engine || 'synth',settings:dbCapture.A} : null;
    if (selection === 'capture:B') return dbCapture.B ? {name:'Captured sound B',engine:dbCapture.B.engine || 'synth',settings:dbCapture.B} : null;
    const separator = selection.indexOf(':');
    if (separator < 0) return null;
    const bank = selection.slice(0, separator), key = selection.slice(separator + 1);
    if (bank === 'atlas') {
        const patch = dreamAtlasPatches.find(p => p.key === key);
        return patch ? {name: patch.name, engine: patch.engine || 'synth',settings:patch.settings} : null;
    }
    if (bank === 'factory-evolution') {
        const item=dbFactoryEvolution(key);
        return item ? {name:item.name,engine:'evolution',evolution:item} : null;
    }
    if (bank === 'evolution') {
        const item=dbEvolutionLibrary()[key];
        return item ? {name:item.name,engine:'evolution',evolution:item} : null;
    }
    if (bank === 'user') {
        const settings = getSavedPresets()[key];
        return settings ? {name:key, engine:settings.engine || 'synth', settings} : null;
    }
    const patch = presetBanks[bank]?.[key];
    return patch ? {name:patch.name,engine:patch.engine || patch.settings?.engine || 'synth',settings:patch.settings} : null;
}
function dbFillLayerSelectors() {
    const previousA = dbUI.A?.value, previousB = dbUI.B?.value;
    const groups = [
      ['Signature', 'signature'],['Keys / Piano', 'keys'],['Pads', 'pads'],
      ['Leads', 'leads'],['Bass', 'bass'],['Choir', 'choir'],
      ['Textures','textures'],['Industrial Electronic','industrial'],['Arpeggiator','arpeggiator'],['Analog Genesis','analog']
    ];
    const applyOptions = select => {
        if (!select) return;
        select.replaceChildren();
        const templates = document.createElement('optgroup'); templates.label = 'Performance Concepts';
        templates.append(new Option('Low Bass Lead · Performance','template:lowBassLead'));
        templates.append(new Option('Echo Drops Piano · Performance','template:echoDropsPiano'));
        select.add(templates);
        const captures = document.createElement('optgroup'); captures.label = 'Current Sound';
        captures.append(new Option('Captured current sound', select === dbUI.A ? 'capture:A' : 'capture:B'));
        select.add(captures);
        for (const [title,key] of groups) {
            const bank = presetBanks[key];
            if (!bank || !Object.keys(bank).length) continue;
            const group = document.createElement('optgroup'); group.label = title;
            for (const [id,patch] of Object.entries(bank)) group.append(new Option(patch.name, `${key}:${id}`));
            select.add(group);
        }
        const atlas = document.createElement('optgroup'); atlas.label = 'Dream Atlas · 104 Sounds';
        for (const patch of dreamAtlasPatches) atlas.append(new Option(`${patch.collection} · ${patch.name}`, `atlas:${patch.key}`));
        select.add(atlas);
        const factoryGroup=document.createElement('optgroup');factoryGroup.label='∞ Factory Evolution Showcase';
        for(const recipe of dbFactoryEvolutionRecipes)factoryGroup.append(new Option(`${recipe.name} · G${recipe.depth}`,`factory-evolution:${recipe.id}`));
        select.add(factoryGroup);
        const evolutions=dbEvolutionLibrary();
        if(Object.keys(evolutions).length){
            const group=document.createElement('optgroup');group.label='∞ My Resonance Evolutions';
            for(const [id,item] of Object.entries(evolutions)) group.append(new Option(`${item.name} · G${item.depth}`,`evolution:${id}`));
            select.add(group);
        }
        const saved = getSavedPresets();
        if (Object.keys(saved).length) {
            const users = document.createElement('optgroup'); users.label = 'My Presets';
            for (const key of Object.keys(saved)) users.append(new Option(key,`user:${key}`));
            select.add(users);
        }
    };
    applyOptions(dbUI.A); applyOptions(dbUI.B);
    const piano = Object.entries(presetBanks.keys || {}).find(([,patch]) => patch.engine === 'piano');
    if (dbUI.A) dbUI.A.value = previousA && [...dbUI.A.options].some(o=>o.value===previousA) ? previousA : 'template:lowBassLead';
    if (dbUI.B) dbUI.B.value = previousB && [...dbUI.B.options].some(o=>o.value===previousB) ? previousB : 'template:echoDropsPiano';
}
function dbReadSavedBinding() {
    try {
        const data = JSON.parse(localStorage.getItem(DB_BINDING_STORAGE) || '{}');
        for (const side of ['A','B']) if (data.captures?.[side]) dbCapture[side] = data.captures[side];
        if (data.A && dbUI.A && [...dbUI.A.options].some(o=>o.value===data.A)) dbUI.A.value = data.A;
        if (data.B && dbUI.B && [...dbUI.B.options].some(o=>o.value===data.B)) dbUI.B.value = data.B;
        // Restore source choices, but never restore an active performance on reload.
        if (dbUI.mode) dbUI.mode.value = 'off';
        if (dbUI.balance && Number.isFinite(Number(data.balance))) dbUI.balance.value = Math.max(0,Math.min(100,data.balance));
        if (dbUI.split && Number.isFinite(Number(data.split))) dbUI.split.value = data.split;
    } catch (_) { /* User browser storage may be restricted. */ }
}
function dbStoreBinding() {
    try { localStorage.setItem(DB_BINDING_STORAGE,JSON.stringify({
        A:dbUI.A?.value, B:dbUI.B?.value, mode:dbGetMode(),
        balance:Number(dbUI.balance?.value || 50), split:Number(dbUI.split?.value || 60),captures:dbCapture
    })); } catch (_) { /* Not essential to the instrument. */ }
}
// Snapshot a preset into the EXISTING voice factory without loading a global
// preset (loading a global preset would stop all held notes and reset controls).
// Audio parameters sampled at voice creation remain independent for the note.
function dbApplySilently(settings, engine) {
    settings=dbReleaseCompletePatch(settings,engine);
    Object.assign(settings,dbTextureState(settings),agState(settings));
    dbSpectral.load(settings);
    // Explicit defaults prevent Genesis settings leaking into Legacy Binding leaves.
    genesisSetControls(settings);
    if(beatTrackingMode) beatTrackingMode.value=settings.beatTrackingMode ?? 'natural';
    if(beatRateSlider) beatRateSlider.value=settings.beatRate ?? .5;
    if(beatTempoSlider) beatTempoSlider.value=settings.beatTempo ?? 120;
    if(beatDivisionSelect) beatDivisionSelect.value=settings.beatDivision ?? 1;
    const ids = [
      'waveform','waveformB','origin','waveFusion','waveFusionCurve','dreamMorphMotion',
      'subWaveform','subLevel','oscBLevel','oscBDetune','voiceSpread','beatTrackingMode',
      'beatRate','beatTempo','beatDivision','attack','decay','sustain','release',
      'filterType','cutoff','resonance','lfoRate','lfoAmount','lfoDestination',
      ...agIds,...dbTextureIds,'noiseType','noiseAmount','drift','stereoWidth','deepDreamOrbit','glideEnabled',
      'glideTime','presence','reverbMix','reverbDecay','delayMix','delayTime','delayFeedback'
    ];
    for (const id of ids) {
        const element = document.getElementById(id);
        if (!element || settings[id] == null) continue;
        if (element.type === 'checkbox') element.checked = !!settings[id];
        else element.value = settings[id];
    }
    // Stage 7.1: each Binding leaf must carry its own Industrial DSP snapshot.
    // Voice constructors read these controls when creating their audio graph.
    for (const id of [
      'dbPitchEnvEnabled','dbPitchEnvAmount','dbPitchEnvAttack','dbPitchEnvDecay','dbPitchEnvCurve',
      'dbRingEnabled','dbRingFrequency','dbRingDepth','dbRingMode',
      'dbDriveEnabled','dbDriveAmount','dbDriveMix','dbDriveTone','dbDriveCharacter',
      'dbSHEnabled','dbSHRate','dbSHDepth','dbSHDestination',
      'dbGateEnabled','dbGateBpm','dbGateDivision','dbGateDepth','dbGateDuty'
    ]) {
      const element = document.getElementById(id);
      if (!element) continue;
      if (element.type === 'checkbox') element.checked = settings[id] === true;
      else if (settings[id] != null) element.value = settings[id];
    }
    currentResonanceSource = engine;
    currentEngine = engine;
    // Preserve Piano voice character and optional toy-key mechanical behavior.
    pianoPresetSoundboardBloom = Number(settings.soundboardBloom ?? 1);
    toyPianoKeyClickEnabled = settings.mechanicalKeyClick === true;
    toyPianoKeyDownGain = Number(settings.mechanicalKeyDownGain ?? .35);
    toyPianoKeyDownFrequency = Number(settings.mechanicalKeyDownFrequency ?? 950);
    currentFmAmount = Number(settings.fmAmount ?? 0);
    currentFmRatio = Number(settings.fmRatio ?? 3.5);
    currentFmAttack = Number(settings.fmAttack ?? .01);
    currentFmDecay = Number(settings.fmDecay ?? .8);
    currentFmSustain = Number(settings.fmSustain ?? 0);
    currentFmRelease = Number(settings.fmRelease ?? .3);
    currentCoherence = clampResonantValue(settings.coherence ?? 0);
    currentDecoherence = clampResonantValue(settings.decoherence ?? 0);
    polynomialRingState.enabled = settings.polynomialRingEnabled === true;
    polynomialRingState.amount = Number(settings.polynomialRingAmount ?? 35);
    polynomialRingState.degree = Number(settings.polynomialRingDegree ?? 3);
    polynomialRingState.dimension = Number(settings.krullDimension ?? 1);
    polynomialRingState.character = settings.polynomialRingCharacter ?? 'hybrid';
}
function dbWithPreset(patch, callback) {
    const before = getCurrentPresetSettings();
    const savedResonanceSource = currentResonanceSource;
    const savedEngine = currentEngine;
    try {
        dbApplySilently(patch.settings || {}, patch.engine || 'synth');
        return callback();
    } finally {
        dbApplySilently(before,savedResonanceSource);
        currentEngine = savedEngine;
    }
}
function dbLayerWeight(side) {
    if (dbGetMode() === 'split') return .82;
    const t = Math.max(0,Math.min(1,Number(dbUI.balance?.value ?? 50)/100));
    // Equal-power mix, bounded to protect headroom when sounds correlate.
    if((side==='A'&&t===1)||(side==='B'&&t===0))return 0;
    return .72 * (side === 'A' ? Math.cos(t * Math.PI / 2) : Math.sin(t * Math.PI / 2));
}
function dbInsertGain(ctx, outputNode, gainAmount, processingNodes) {
    if (!outputNode) return null;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmount,ctx.currentTime);
    outputNode.disconnect();
    outputNode.connect(gain);
    gain.connect(dryGain);
    gain.connect(reverbNode);
    gain.connect(delayDryGain);
    gain.connect(delayNode);
    if (processingNodes) processingNodes.push(gain);
    return gain;
}
function dbAttachEcho(ctx, entry, patch) {
    // A lightweight per-layer tap for the Echo Drops Piano concept. The
    // original Piano engine and global reverb/delay processing are untouched.
    if (!patch.localEcho || !entry?.gain || !masterGain) return;
    const delay = ctx.createDelay(2);
    const feedback = ctx.createGain();
    const wet = ctx.createGain();
    delay.delayTime.value = Math.max(.1,Math.min(1,Number(patch.settings?.delayTime || .34)));
    feedback.gain.value = Math.min(.58,Number(patch.settings?.delayFeedback || .34));
    wet.gain.value = .23;
    entry.gain.connect(delay);
    delay.connect(feedback);feedback.connect(delay);
    delay.connect(wet);wet.connect(masterGain);
    const cleanup = [delay,feedback,wet];
    if (entry.voice?.nodes) entry.voice.nodes.push(...cleanup);
    else if (entry.voice?.textureProcessingNodes) entry.voice.textureProcessingNodes.push(...cleanup);
    else entry.extraCleanup = cleanup;
}
function dbCreateBindingVoice(frequency, patch, side, evolutionWeight=1, leafIndex=0) {
    if (!patch) return null;
    return dbWithPreset(dbBindingEditablePatch(patch,side), () => {
        const ctx = getAudioContext();
        if (patch.engine === 'piano') {
            const voice = createPianoNote(frequency,`binding:${side}:${leafIndex}`);
            const output = voice?.nodes?.find(node => node?.pan && typeof node.pan.setValueAtTime === 'function'); // pianoPan, preserves orbit
            const gain = dbInsertGain(ctx, output, dbLayerWeight(side)*evolutionWeight, voice?.nodes);
            const entry={engine:'piano',voice,gain,side,evolutionWeight};
            dbAttachEcho(ctx,entry,patch);
            return entry;
        }
        if (patch.engine === 'choir') {
            if (!choirAhC3Buffer) return {engine:'choir-pending',side};
            const voice = createChoirNote(frequency,`binding:${side}:${leafIndex}`);
            const outputs = voice?.textureProcessingNodes;
            const output = outputs?.[outputs.length - 1]; // choirOrbitPanner
            const gain = dbInsertGain(ctx, output, dbLayerWeight(side)*evolutionWeight, outputs);
            const entry={engine:'choir',voice,gain,side,evolutionWeight};
            dbAttachEcho(ctx,entry,patch);
            return entry;
        }
        const voice = createNote(frequency,/Android/i.test(navigator.userAgent));
        voice.dbBindingReleaseSeconds=getValue(releaseSlider,.5);
        const gain = dbInsertGain(ctx, voice.stereoPanner,dbLayerWeight(side)*evolutionWeight);
        const entry={engine:'synth',voice,gain,side,evolutionWeight};
        dbAttachEcho(ctx,entry,patch);
        voice.dbReleaseCleanup=[gain,...(entry.extraCleanup||[])];
        return entry;
    });
}
function dbStopBindingEntry(frequency, entry, stolen=false) {
    if (!entry) return;
    for (const layer of entry.layers) {
        const voice = layer?.voice;
        if (!voice) continue;
        if (layer.engine === 'synth') {
            // Reuse the exact existing Synth release/cleanup pathway, with no
            // duplicate release DSP or changes to the approved voices.
            const id = String(frequency);
            const old = activeNotes.get(id);
            activeNotes.set(id, voice);
            if(stolen)voice.dbBindingReleaseSeconds=Math.min(.04,voice.dbBindingReleaseSeconds??.04);
            stopNote(frequency);
            if (old && old !== voice) activeNotes.set(id,old);
        } else if (layer.engine === 'choir') {if(stolen&&voice.steal)voice.steal();else voice.release?.();}
        // Piano intentionally uses its original natural tail, just like normal
        // Piano playback. Do not turn the piano into a gated synth.
    }
}
function dbReleaseAllBindings() {
    for (const [key,entry] of [...dbHeldLayers.entries()]) {
        dbHeldLayers.delete(key);
        dbStopBindingEntry(Number(key),entry);
    }
}
function dbCreateVoiceWithAsyncChoir(frequency, patch, side, entry, evolutionWeight=1, leafIndex=0, fadeIn=false) {
    const add=voice=>{
        if(!voice||voice.engine==='choir-pending')return;
        if(fadeIn&&voice.gain&&audioContext){
            const now=audioContext.currentTime;
            voice.gain.gain.cancelScheduledValues(now);
            voice.gain.gain.setValueAtTime(0,now);
            voice.gain.gain.setTargetAtTime(dbLayerWeight(side)*evolutionWeight,now,.024);
        }
        entry.layers.push(voice);
    };
    if (patch?.engine === 'choir' && !choirAhC3Buffer) {
        loadChoirAhC3Sample().then(buffer => {
            if (!buffer || dbHeldLayers.get(String(frequency)) !== entry) return;
            const voice = dbCreateBindingVoice(frequency,patch,side,evolutionWeight,leafIndex);
            add(voice);
        }).catch(()=>dbSetStatus('Choir sample unavailable. Keep the audio asset in your project.'));
        return;
    }
    const voice = dbCreateBindingVoice(frequency,patch,side,evolutionWeight,leafIndex);
    add(voice);
}
function dbActivateBindingSide(frequency,side,entry,fadeIn=false) {
    const patch=dbSettingsForLayer(dbUI[side]?.value);
    if(patch?.engine==='evolution') {
        for(const [leafIndex,leaf] of patch.evolution.leaves.entries()) {
            if(!(leaf.weight>1e-8))continue;
            dbCreateVoiceWithAsyncChoir(frequency,leaf.patch,side,entry,leaf.weight,leafIndex,fadeIn);
        }
    } else dbCreateVoiceWithAsyncChoir(frequency,patch,side,entry,1,0,fadeIn);
}
function dbBindingPress(frequency) {
    if (dbGetMode() === 'off') return false;
    const key = String(frequency);
    if (dbHeldLayers.has(key)) {
        if (arpLatchEnabled) {
            const previous = dbHeldLayers.get(key);
            dbHeldLayers.delete(key);
            dbStopBindingEntry(frequency, previous);
            setKeyActive(frequency,false);
            setKeyLatched(frequency,false);
        }
        return true;
    }
    // Existing 3-voice Synth pool is unchanged in single mode. Binding mode
    // has its own conservative polyphony limit for mobile performance.
    const android = /Android/i.test(navigator.userAgent);
    const voiceLimit = dbGetMode() === 'layer' ? (android ? 3 : 5) : (android ? 5 : 8);
    if (dbHeldLayers.size >= voiceLimit) {
        const [oldKey, oldEntry] = dbHeldLayers.entries().next().value;
        dbHeldLayers.delete(oldKey); dbStopBindingEntry(Number(oldKey),oldEntry,true);
        setKeyActive(Number(oldKey),false);setKeyLatched(Number(oldKey),false);
    }
    const entry = {layers:[],latched:false,deferredSides:new Set()}; dbHeldLayers.set(key,entry);
    const note = Math.round(69 + 12 * Math.log2(Math.max(.01,frequency) / 440));
    const targets = dbGetMode() === 'layer' ? ['A','B'] :
        [note < Number(dbUI.split?.value || 60) ? 'A' : 'B'];
    try {
        for (const side of targets) {
            // At a blend endpoint a silent side must not allocate any voices.
            // If the musician moves the blend later, wake just that side.
            if(dbGetMode()==='layer'&&dbLayerWeight(side)===0)entry.deferredSides.add(side);
            else dbActivateBindingSide(frequency,side,entry);
        }
    } catch (error) {
        console.error('Binding of Dreams voice error:',error);
        dbSetStatus('Binding error: review preset selection or audio assets.');
        dbHeldLayers.delete(key); dbStopBindingEntry(frequency,entry);
    }
    setKeyActive(frequency,true);
    return true;
}
function dbBindingRelease(frequency) {
    if (dbGetMode() === 'off') return false;
    const key = String(frequency);
    const entry = dbHeldLayers.get(key);
    if (arpLatchEnabled && entry) {
        entry.latched=true;
        setKeyActive(frequency,false);
        setKeyLatched(frequency,true);
        return true;
    }
    if (entry) { dbHeldLayers.delete(key); dbStopBindingEntry(frequency,entry); }
    setKeyActive(frequency,false);
    setKeyLatched(frequency,false);
    return true;
}
let dbLastBindingMode = 'layer';
function dbExitBindingForPreset() {
    clearTimeout(dbBindingRefreshTimer);
    dbBindingEdits.A = {};
    dbBindingEdits.B = {};
    if (dbUI.mode) dbUI.mode.value = 'off';
    dbSyncMode();
}
function dbToggleBinding() {
    if (!dbUI.mode) return;
    dbUI.mode.value = dbGetMode() === 'off' ? dbLastBindingMode : 'off';
    dbSyncMode();
}
function dbSyncMode() {
    clearTimeout(dbBindingRefreshTimer);
    dbReleaseAllBindings();
    // A latched arpeggiator from Single mode must never keep playing behind
    // a new split/layer performance. Stop the timer without rewriting arp DSP.
    stopDreamArp();
    arpHeldNotes.clear();
    arpPlayedOrder = [];
    refreshLatchedKeyHighlights();
    stopAllNotes();
    stopActivePianoNodes();
    stopActiveChoirNodes();
    const mode = dbGetMode();
    if (mode !== 'off') dbLastBindingMode = mode;
    const toggle = document.getElementById('dbBindingToggle');
    if (toggle) { toggle.textContent = mode === 'off' ? 'BINDING OFF · ENABLE' : 'BINDING ON · DISABLE'; toggle.setAttribute('aria-pressed', String(mode !== 'off')); }
    const splitRow = document.querySelector('.db-split-row');
    if (splitRow) splitRow.style.display = mode === 'split' ? 'grid' : 'none';
    if (dbUI.balance) dbUI.balance.disabled = mode !== 'layer';
    if (dbUI.split) dbUI.split.disabled = mode !== 'split';
    const left = dbSettingsForLayer(dbUI.A?.value)?.name || 'Source A';
    const right = dbSettingsForLayer(dbUI.B?.value)?.name || 'Source B';
    dbSetStatus(mode === 'layer' ? `BINDING ACTIVE · ${left} + ${right}. Both patches sound on each key.` :
      mode === 'split' ? `SPLIT ACTIVE · ${left} below ${dbUI.split?.selectedOptions[0]?.textContent || 'C4'} · ${right} from split note upwards.` :
      'SINGLE MODE · Existing instrument engines and their original playback are unchanged.');
    dbStoreBinding();
    dbRefreshLoadedSound();
}
function dbUpdateBlend() {
    const n = Number(dbUI.balance?.value ?? 50);
    const label = document.getElementById('dbBlendValue');
    if (label) label.textContent = `${100-n} / ${n}`;
    for (const [key,entry] of dbHeldLayers) {
        for (const layer of entry.layers) {
            if (layer?.gain && audioContext) layer.gain.gain.setTargetAtTime(dbLayerWeight(layer.side)*(layer.evolutionWeight??1),audioContext.currentTime,.024);
        }
        for(const side of entry.deferredSides||[])if(dbLayerWeight(side)>0){
            entry.deferredSides.delete(side);
            try{dbActivateBindingSide(Number(key),side,entry,true);}catch(error){console.error('Binding blend activation:',error);dbSetStatus('Binding error: could not activate source.');}
        }
    }
    dbStoreBinding();
    dbRefreshLoadedSound();
}
// Discover two distinct real presets without loading or overwriting global sounds.
function dbRandomizeBinding() {
    if (!dbUI.A || !dbUI.B || !dbUI.mode || !dbUI.balance) return;
    // Refresh available factory, Atlas and user presets before choosing.
    dbFillLayerSelectors();
    const options = [...dbUI.A.options].filter(option =>
        !option.disabled && option.value &&
        !option.value.startsWith('capture:') &&
        !option.value.startsWith('evolution:') &&
        !option.value.startsWith('factory-evolution:') &&
        !option.value.startsWith('template:')
    );
    // Each unique ID is eligible once; exclude ephemeral captures.
    const ids = [...new Set(options.map(option => option.value))];
    if (ids.length < 2) {
        dbSetStatus('RANDOMIZER · At least two available presets are required.');
        return;
    }
    const randomIndex = length => {
        if (globalThis.crypto?.getRandomValues) {
            const number = new Uint32Array(1);
            const limit = Math.floor(0x100000000 / length) * length;
            do { globalThis.crypto.getRandomValues(number); } while (number[0] >= limit);
            return number[0] % length;
        }
        return Math.floor(Math.random() * length);
    };
    const firstIndex = randomIndex(ids.length);
    const secondIndex = randomIndex(ids.length - 1);
    const first = ids[firstIndex];
    const second = ids[secondIndex >= firstIndex ? secondIndex + 1 : secondIndex];
    try {
    dbReleaseAllBindings();
    dbUI.A.value = first;
    dbUI.B.value = second;
    dbUI.balance.value = '50';
    dbUI.mode.value = 'layer';
    dbSyncMode();
    dbUpdateBlend();
    const left = dbSettingsForLayer(first)?.name || 'Source A';
    const right = dbSettingsForLayer(second)?.name || 'Source B';
    dbSetStatus(`✧ BINDING CREATED · ${left} + ${right} · 50 / 50. Play the keyboard to explore.`);
    const button = document.getElementById('dbRandomizeBinding');
    if (button) {
        button.classList.remove('db-binding-randomized');
        void button.offsetWidth;
        button.classList.add('db-binding-randomized');
    }
    } catch(error) { console.error('Binding randomizer:',error); dbSetStatus('RANDOMIZER · Could not activate this combination. Try again.'); }
}
function dbPopulateSplitNotes() {
    if (!dbUI.split) return;
    for (let n=36;n<=84;n++) {
        const labels = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
        const name = `${labels[n % 12]}${Math.floor(n / 12) - 1}`;
        dbUI.split.add(new Option(`${name} · MIDI ${n}`,n));
    }
    dbUI.split.value='60';
}
function dbCaptureSound(side) {
    dbReleaseAllBindings();
    dbCapture[side] = getCurrentPresetSettings();
    dbUI[side].value = `capture:${side}`;
    dbSyncMode();
    dbSetStatus(`CURRENT SOUND CAPTURED INTO SOURCE ${side}. ${dbGetMode()==='off' ? 'Select Bind or Split to audition.' : 'Play notes to audition.'}`);
    dbStoreBinding();
}
// Each clickable artwork represents one actual preset environment (8 sounds each).
// WebP images are visual illustrations only; canonical IDs preserve all 104 patches.
const dbRealmArt = {
  "lucidDreaming": "lucid-dreaming.webp",
  "cityscape": "Cityscape.webp",
  "houseOfMemories": "the-house-of-memories.webp",
  "neverEndingFields": "never-ending-fields.webp",
  "ancientWorlds": "ancient-worlds.webp",
  "celestialDreams": "celestial-dreams.webp",
  "secretSparkleCaverns": "secret-sparkle-caverns.webp",
  "shadowEncounters": "shadow-encounters.webp",
  "forgottenRealms": "forgotten-realms.webp",
  "infiniteCarRide": "infinite-car-ride.webp",
  "dreamDistortions": "dream-distortions.webp",
  "theVoid": "the-void.webp",
  "sensualExperience": "sensual-experience.webp"
};
function dbRenderGallery() {
  const target=document.getElementById('dbRealmGallery');
  const realmSelect=document.getElementById('dreamAtlasRealm');
  if (!target || !realmSelect) return;
  target.replaceChildren();
  // Source of truth is the existing select: IDs and labels match patch.atlasRealm.
  for (const option of Array.from(realmSelect.options).filter(o=>o.value!=='all')) {
    const id=option.value;
    const card=document.createElement('button');
    card.type='button';
    card.className='db-realm-card';
    card.dataset.realm=id;
    card.setAttribute('aria-label',`Explore ${option.textContent} presets`);
    const art=document.createElement('img');
    art.src=`assets/realms/${dbRealmArt[id] || `${id}.svg`}`;
    art.alt=''; art.loading='lazy';
    art.onerror=()=>{art.onerror=null;art.alt='Artwork unavailable';};
    const caption=document.createElement('span');
    caption.textContent=option.textContent;
    card.append(art);
    card.addEventListener('click',()=>{
      dbEnterDreamRealm(id, option.textContent, card);
    });
    target.append(card);
  }
  dbSyncGallery();
}
// Dream Atlas navigation: entering a realm changes the visible collection,
// never the active sound. Presets still load only when individually tapped.
function dbAtlasScrollTo(element, smooth = true) {
  const scroller = document.getElementById('dbLibraryScroll');
  if (!scroller || !element) return;
  const destination = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12;
  scroller.scrollTo({top: Math.max(0, destination), behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'});
}
function dbEnterDreamRealm(id, title, card) {
  const realmSelect = document.getElementById('dreamAtlasRealm');
  if (!realmSelect) return;
  realmSelect.value = id;
  selectPresetBank('atlas');
  dbSyncGallery();
  const journey = document.getElementById('dbAtlasJourney');
  const heading = document.getElementById('dbAtlasJourneyHeading');
  if (heading) heading.textContent = title.toUpperCase();
  if (journey) journey.hidden = false;
  card?.classList.add('db-realm-entering');
  window.setTimeout(() => card?.classList.remove('db-realm-entering'), 500);
  // Wait for the browser to paint the selected collection before scrolling.
  requestAnimationFrame(() => requestAnimationFrame(() => dbAtlasScrollTo(journey || document.getElementById('presetBrowserList'))));
}
function dbReturnToDreams() {
  const realmSelect = document.getElementById('dreamAtlasRealm');
  if (realmSelect) realmSelect.value = 'all';
  selectPresetBank('atlas');
  dbSyncGallery();
  const journey = document.getElementById('dbAtlasJourney');
  if (journey) journey.hidden = true;
  requestAnimationFrame(() => dbAtlasScrollTo(document.getElementById('dbRealmGallery')));
}
document.getElementById('dbAtlasReturn')?.addEventListener('click', dbReturnToDreams);
function dbSyncGallery() {
  const active=document.getElementById('dreamAtlasRealm')?.value;
  document.querySelectorAll('.db-realm-card').forEach(card=>{
    const selected=card.dataset.realm===active;
    card.classList.toggle('active',selected);
    card.setAttribute('aria-pressed',String(selected));
  });
}
function dbUpdateAlgebraStatus() {
    const s=polynomialRingState;
    const element=document.getElementById('dbMathStatus');
    if (element) element.textContent=s.enabled && s.amount>0 && s.dimension>0 ?
      `Polynomial ring active · degree ${s.degree} · dimension ${s.dimension}` :
      `Polynomial field bypassed · dimension ${s.dimension}`;
}
function dbDrawSpectrum(time) {
    // Only ~4 frames per second at rest, about 23 when voices are active.
    const playing=Boolean(audioContext && audioContext.state==='running' &&
        (activeNotes.size || activePianoNodes.length || activeChoirNodes.length || dbHeldLayers.size));
    const quality=document.getElementById('dbVisualQuality')?.value || 'balanced';
    const canvasNode=document.getElementById('dbSpectrumCanvas');
    const visible=Boolean(canvasNode?.getClientRects().length);
    dbSpectrumFrame=setTimeout(() => requestAnimationFrame(dbDrawSpectrum),document.hidden||!visible?600:playing?(quality==='eco'?125:quality==='cinematic'?43:65):250);
    if (document.hidden || !visible) return;
    dbSpectrumLastAt=time;
    const canvas=document.getElementById('dbSpectrumCanvas');
    const context=canvas?.getContext('2d');
    if (!context) return;
    const w=canvas.width,h=canvas.height;
    context.clearRect(0,0,w,h);
    if (audioContext && masterGain && !dbAudioAnalyser) {
        dbAudioAnalyser=audioContext.createAnalyser();
        dbAudioAnalyser.fftSize=1024;
        dbAudioAnalyser.smoothingTimeConstant=.83;
        masterGain.connect(dbAudioAnalyser); // analysis tap; no change to master output route
    }
    context.save();
    const points=[];
    if (dbAudioAnalyser && audioContext.state==='running') {
        const data=new Uint8Array(dbAudioAnalyser.frequencyBinCount);
        dbAudioAnalyser.getByteFrequencyData(data);
        for(let i=0;i<135;i++){
            const t=i/134, bin=Math.min(data.length-1,Math.round(Math.pow(t,1.55)*(data.length-1)));
            const amp=(data[bin]/255);
            points.push([t*w,h*.74-amp*h*.59]);
        }
    } else {
        for(let i=0;i<135;i++){
            const t=i/134;
            const envelope=(.12+.1*Math.sin(t*21))*(1-t);
            points.push([t*w,h*.74-Math.max(0,envelope+Math.sin(t*56)*.027)*h]);
        }
    }
    const grad=context.createLinearGradient(0,0,w,0);
    grad.addColorStop(0,'#61d5f4');grad.addColorStop(.5,'#ba83fd');grad.addColorStop(1,'#e7a0c9');
    context.lineWidth=3.2;context.strokeStyle=grad;context.shadowBlur=14;context.shadowColor='#aa75ff';
    context.beginPath();points.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.stroke();
    context.shadowBlur=0;context.lineTo(w,h);context.lineTo(0,h);context.closePath();
    const fill=context.createLinearGradient(0,35,0,h);fill.addColorStop(0,'rgba(167,100,248,.26)');fill.addColorStop(1,'rgba(167,100,248,0)');
    context.fillStyle=fill;context.fill();context.restore();
}
function dbSelectSource(source) {
    if (source==='atlas') {openPresetBrowser();dbReturnToDreams();return;}
    if (source==='bindings') {document.getElementById('dbBindingStudio')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    dbReleaseAllBindings();if (dbUI.mode) dbUI.mode.value='off';dbSyncMode();
    currentResonanceSource=source;currentEngine=source;
    dbLoadedSound(source[0].toUpperCase()+source.slice(1)+" · Manual", "Manual source", "Current controls retained");
    document.querySelectorAll('[data-db-nav]').forEach(el => {
        el.classList.toggle('active',el.dataset.dbNav===source);
        if(el.dataset.dbNav===source) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
    });
    document.getElementById('dbSoundArchitecture')?.scrollIntoView({behavior:'smooth',block:'start'});
}
// Resonance Evolution stores immutable leaf snapshots, not recursive runtime graphs.
// This prevents cycles and allows strict limits before any audio voice is created.
function dbEvolutionFlatten(selection,side){
    // Stage XI: freeze the same per-side overrides used by Binding playback.
    // Copy only recognized editor fields; never mutate a factory or saved leaf.
    const tuned=patch=>{
        const copy=structuredClone(patch);
        copy.settings={...(copy.settings||{})};
        for(const [id,value] of Object.entries(dbBindingEdits[side]||{})) {
            if(dbBindingEditorIds.has(id)) copy.settings[id]=structuredClone(value);
        }
        return copy;
    };
    const patch=dbSettingsForLayer(selection);
    if(!patch) throw Error('Select a valid source preset.');
    if(patch.engine==='evolution'){
        const item=patch.evolution;
        if(!Array.isArray(item.leaves)||!item.leaves.length||item.leaves.length>dbEvolutionMaxLeaves) throw Error('This Evolution exceeds the device layer budget.');
        return {depth:Number(item.depth)||1,leaves:item.leaves.map(leaf=>({patch:tuned(leaf.patch),weight:Number(leaf.weight)}))};
    }
    return {depth:0,leaves:[{patch:tuned({name:patch.name,engine:patch.engine,settings:patch.settings}),weight:1}]};
}
function dbEvolutionPreview(){
    const a=dbEvolutionFlatten(dbUI.A?.value,'A'),b=dbEvolutionFlatten(dbUI.B?.value,'B');
    const depth=Math.max(a.depth,b.depth)+1;
    const count=a.leaves.length+b.leaves.length;
    if(depth>dbEvolutionMaxDepth) throw Error(`Generation ${depth} exceeds this device's ${dbEvolutionMaxDepth}-generation limit.`);
    if(count>dbEvolutionMaxLeaves) throw Error(`${count} sound layers exceed this device's ${dbEvolutionMaxLeaves}-layer budget. Choose a simpler Evolution.`);
    const balance=Number(dbUI.balance?.value??50)/100;
    const left=Math.cos(balance*Math.PI/2),right=Math.sin(balance*Math.PI/2);
    return {depth,leaves:[...a.leaves.map(leaf=>({...leaf,weight:leaf.weight*left})),...b.leaves.map(leaf=>({...leaf,weight:leaf.weight*right}))]};
}
const dbEvolutionWordsA=['Forgotten','Celestial','Eternal','Silent','Lucid','Velvet','Astral','Midnight','Hollow','Infinite','Silver','Dreaming','Ancient','Hidden','Wandering'];
const dbEvolutionWordsB=['Doorway','Echoes','Horizons','Memories','Reverie','Orbit','Whispers','Afterglow','Sanctuary','Labyrinth','Resonance','Tides','Embers','Mirrors','Awakening'];
let dbPreviousEvolutionSuggestion = '';
function dbSuggestEvolutionName(){
    const field=document.getElementById('dbEvolutionName');
    if(!field)return;
    const current=field.value.trim();
    const total=dbEvolutionWordsA.length*dbEvolutionWordsB.length;
    let name='';
    // Never repeat the displayed suggestion when the user presses again.
    for(let attempt=0;attempt<12;attempt++){
        name=dbEvolutionWordsA[Math.floor(Math.random()*dbEvolutionWordsA.length)]+' '+dbEvolutionWordsB[Math.floor(Math.random()*dbEvolutionWordsB.length)];
        if(name!==current && name!==dbPreviousEvolutionSuggestion)break;
    }
    if(name===current||name===dbPreviousEvolutionSuggestion){
        const start=Math.floor(Math.random()*total);
        for(let i=0;i<total;i++){
            const n=(start+i)%total;
            const candidate=dbEvolutionWordsA[Math.floor(n/dbEvolutionWordsB.length)]+' '+dbEvolutionWordsB[n%dbEvolutionWordsB.length];
            if(candidate!==current&&candidate!==dbPreviousEvolutionSuggestion){name=candidate;break;}
        }
    }
    field.value=name;
    dbPreviousEvolutionSuggestion=name;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.focus();
    field.select();
}
function dbEvolutionOpen(){
    const status=document.getElementById('dbEvolutionDialogStatus');
    try{
        if(dbGetMode()!=='layer') throw Error('Select Bind · Both sounds together before saving.');
        const preview=dbEvolutionPreview();
        if(status)status.textContent=`Generation ${preview.depth} · ${preview.leaves.length} active sound layers`;
        document.getElementById('dbEvolutionName').value='';
        document.getElementById('dbEvolutionDialog')?.showModal();
        dbSuggestEvolutionName();
    }catch(error){dbSetStatus(`EVOLUTION · ${error.message}`);}
}
function dbEvolutionSave(event){
    if(event.submitter?.value!=='save')return;
    event.preventDefault();
    const name=document.getElementById('dbEvolutionName')?.value.trim();
    const status=document.getElementById('dbEvolutionDialogStatus');
    if(!name){if(status)status.textContent='Enter a name for your Evolution.';return;}
    try{
        const preview=dbEvolutionPreview();
        const library=dbEvolutionLibrary();
        const id=globalThis.crypto?.randomUUID?.()||`evo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        library[id]={name:name.slice(0,64),depth:preview.depth,leaves:preview.leaves,created:Date.now()};
        dbEvolutionStore(library);
        dbFillLayerSelectors();
        document.getElementById('dbEvolutionDialog')?.close();
        dbSetStatus(`∞ EVOLUTION SAVED · ${name} · Generation ${preview.depth}. Available as Source A or B.`);
        dbEvolutionUpdateLimit();
    }catch(error){if(status)status.textContent=`Could not save: ${error.message}`;}
}
function dbEvolutionLoad(){
    const dialog=document.getElementById('dbEvolutionLibraryDialog');
    const list=document.getElementById('dbEvolutionLibraryList');
    if(!dialog||!list){dbSetStatus('EVOLUTION · Library panel unavailable.');return;}
    const library=dbEvolutionLibrary();
    const entries=Object.entries(library).filter(([,item])=>item&&Array.isArray(item.leaves))
        .sort((a,b)=>(b[1].created||0)-(a[1].created||0));
    list.replaceChildren();
    if(!entries.length){
        const empty=document.createElement('p');
        empty.textContent='No personal Evolutions saved yet. Factory examples are available below.';
        list.append(empty);
    }
    const factoryTitle=document.createElement('h3');factoryTitle.textContent='∞ FACTORY EVOLUTION SHOWCASE · 8 EXAMPLES';list.append(factoryTitle);
    for(const recipe of dbFactoryEvolutionRecipes){
      const row=document.createElement('div');row.className='db-evolution-library-row';
      const info=document.createElement('div');const title=document.createElement('strong');title.textContent=recipe.name;
      const detail=document.createElement('small');detail.textContent=`GEN ${recipe.depth} · ${recipe.description}`;info.append(title,detail);
      const button=document.createElement('button');button.type='button';button.textContent='AUDITION';
      button.addEventListener('click',()=>{dialog.close();dbAuditionFactoryEvolution(recipe.id);});
      row.append(info,button);list.append(row);
    }
    if(entries.length){const personalTitle=document.createElement('h3');personalTitle.textContent='MY SAVED EVOLUTIONS';list.append(personalTitle);}
    for(const [id,item] of entries){
        const row=document.createElement('div');row.className='db-evolution-library-row';
        const info=document.createElement('div');
        const title=document.createElement('strong');title.textContent=item.name||'Untitled Evolution';
        const detail=document.createElement('small');detail.textContent=`GEN ${item.depth||1} · ${item.leaves.length} LAYERS`;
        info.append(title,detail);
        const actions=document.createElement('div');actions.className='db-evolution-library-row-actions';
        for(const side of ['A','B']){
            const button=document.createElement('button');button.type='button';
            button.textContent=`LOAD → ${side}`;
            button.addEventListener('click',()=>{
                dbFillLayerSelectors();
                const value=`evolution:${id}`;
                if(![...dbUI[side].options].some(option=>option.value===value)){
                    dbSetStatus('EVOLUTION · This preset is unavailable.');return;
                }
                dbReleaseAllBindings();
                dbUI[side].value=value;
                dbUI.mode.value='layer';
                dbSyncMode();dbUpdateBlend();dbEvolutionUpdateLimit();
                dialog.close();
                dbSetStatus(`∞ EVOLUTION LOADED · ${item.name} as Source ${side}.`);
                document.getElementById('dbBindingStudio')?.scrollIntoView({behavior:'smooth',block:'start'});
            });
            actions.append(button);
        }
        row.append(info,actions);list.append(row);
    }
    if(!dialog.open)dialog.showModal();
}
function dbEvolutionUpdateLimit(){
    const label=document.getElementById('dbEvolutionLimit');if(!label)return;
    try{const v=dbEvolutionPreview();label.textContent=`GEN ${v.depth}/${dbEvolutionMaxDepth} · ${v.leaves.length}/${dbEvolutionMaxLeaves} LAYERS`;}catch(_){label.textContent=`MAX ${dbEvolutionMaxDepth} GENERATIONS · ${dbEvolutionMaxLeaves} LAYERS`;}
}
// Init at script end after all existing preset constants and note functions.
dbPopulateSplitNotes();
dbFillLayerSelectors();
dbReadSavedBinding();
dbBindingReady = true;
dbRenderGallery();
dbSyncMode();
dbUpdateBlend();
dbUpdateAlgebraStatus();
dbSpectrumFrame=requestAnimationFrame(dbDrawSpectrum);
for(const id of ['dbLayerA','dbLayerB','dbSplitNote']) document.getElementById(id)?.addEventListener('change',dbSyncMode);
dbUI.mode?.addEventListener('change',dbSyncMode);
document.getElementById('dbBindingToggle')?.addEventListener('click',dbToggleBinding);
dbUI.balance?.addEventListener('input',dbUpdateBlend);
document.getElementById('dbRandomizeBinding')?.addEventListener('click',dbRandomizeBinding);
document.getElementById('dbSaveEvolution')?.addEventListener('click',dbEvolutionOpen);
document.getElementById('dbLoadEvolution')?.addEventListener('click',dbEvolutionLoad);
document.getElementById('dbSuggestEvolutionName')?.addEventListener('click',dbSuggestEvolutionName);
// Explicit Android-safe dismissal for both Evolution dialogs.
function dbDismissEvolutionDialog(dialog){
    if(!dialog)return;
    if(typeof dialog.close==='function' && dialog.open)dialog.close();
    // Keep the native dialog state intact; hidden is only a defensive fallback.
}
document.getElementById('dbEvolutionLibraryClose')?.addEventListener('click',(event)=>{
    event.preventDefault();event.stopPropagation();
    dbDismissEvolutionDialog(document.getElementById('dbEvolutionLibraryDialog'));
});
for(const dialogId of ['dbEvolutionLibraryDialog','dbEvolutionDialog']){
    const dialog=document.getElementById(dialogId);
    dialog?.addEventListener('click',(event)=>{
        if(event.target===dialog){
            const rect=dialog.getBoundingClientRect();
            if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dbDismissEvolutionDialog(dialog);
        }
    });
}

document.getElementById('dbEvolutionForm')?.addEventListener('submit',dbEvolutionSave);
for(const id of ['dbLayerA','dbLayerB','dbBlend'])document.getElementById(id)?.addEventListener('change',dbEvolutionUpdateLimit);
dbEvolutionUpdateLimit();
document.getElementById('dbCaptureA')?.addEventListener('click',()=>dbCaptureSound('A'));
document.getElementById('dbCaptureB')?.addEventListener('click',()=>dbCaptureSound('B'));
document.getElementById('dbAtlasHero')?.addEventListener('click',()=>dbSelectSource('atlas'));
document.getElementById('dbOpenMIDI')?.addEventListener('click',()=>document.getElementById('dbMidiPanel')?.scrollIntoView({behavior:'smooth',block:'center'}));
for(const button of document.querySelectorAll('[data-db-nav]')) button.addEventListener('click',()=>dbSelectSource(button.dataset.dbNav));
document.getElementById('dreamAtlasRealm')?.addEventListener('change',dbSyncGallery);
for(const id of ['polynomialRingEnabled','polynomialRingAmount','polynomialRingDegree','krullDimension','polynomialRingCharacter'])
    document.getElementById(id)?.addEventListener('input',()=>setTimeout(dbUpdateAlgebraStatus,0));
for(const button of document.querySelectorAll('.preset-browser-tab')) button.addEventListener('click',dbSyncGallery);
// Saved user presets become selectable as Binding layers when the browser opens.
document.getElementById('openPresetBrowser')?.addEventListener('click',dbFillLayerSelectors);
window.addEventListener('pagehide', dbReleaseAllBindings);

// Stage 7.2 editor activation.
dbBindingInitEditor();

for(const id of genesisFilterIds)document.getElementById(id)?.addEventListener("input",()=>{genesisFilterDisplay();if(typeof dbGetMode==="function"&&dbGetMode()!=="off")return;if(audioContext)for(const note of activeNotes.values())genesisFilterLive(note,id,Number(document.getElementById(id).value),audioContext);});

for(const id of [...gLfoIds,"arpTempo"])document.getElementById(id)?.addEventListener("input",()=>{if(typeof dbGetMode==="function"&&dbGetMode()!=="off")return;gLfoLive();});

// Genesis VII: shared, lazily allocated modulation effects, parallel to protected dry path.
var g7Bus = null, g7Nodes = {}, g7State = {chorus:0,flanger:0,phaser:0};
function g7Read(){return {...g7State};}
function g7Load(v){for(const k of ['chorus','flanger','phaser'])g7Set(k,Number(v?.[k])||0);}
function g7Connect(ctx,input,output){g7Bus={ctx,input,output};g7Nodes={};for(const k of Object.keys(g7State))if(g7State[k]>0)g7Build(k);}
function g7Build(k){if(!g7Bus||g7Nodes[k])return;const {ctx,input,output}=g7Bus;const wet=ctx.createGain();wet.gain.value=g7State[k]*0.55;wet.connect(output);const lfo=ctx.createOscillator(),depth=ctx.createGain();lfo.connect(depth);let first,last,feedback=null;
if(k==='phaser'){const fs=Array.from({length:4},(_,i)=>{const f=ctx.createBiquadFilter();f.type='allpass';f.frequency.value=350*Math.pow(1.7,i);f.Q.value=.65;depth.connect(f.detune);return f;});fs.slice(1).forEach((f,i)=>fs[i].connect(f));first=fs[0];last=fs[3];lfo.frequency.value=.23;depth.gain.value=1000;}
else {const d=ctx.createDelay(.1);d.delayTime.value=k==='chorus'?.022:.004;depth.connect(d.delayTime);lfo.frequency.value=k==='chorus'?.7:.19;depth.gain.value=k==='chorus'?.006:.003;first=last=d;if(k==='flanger'){feedback=ctx.createGain();feedback.gain.value=.32;d.connect(feedback);feedback.connect(d);}}
input.connect(first);last.connect(wet);lfo.start();g7Nodes[k]={wet,lfo,depth,first,last,feedback};}
function g7Set(k,v){v=Math.max(0,Math.min(1,Number(v)||0));g7State[k]=v;const el=document.getElementById('g7-'+k),label=document.getElementById('g7-'+k+'-value');if(el)el.value=v;if(label)label.textContent=Math.round(v*100)+'%';if(v>0)g7Build(k);const n=g7Nodes[k];if(n&&g7Bus){const t=g7Bus.ctx.currentTime;n.wet.gain.setTargetAtTime(v*.55,t,.015);if(v===0){const old=n;delete g7Nodes[k];setTimeout(()=>{try{g7Bus.input.disconnect(old.first);old.lfo.stop();for(const x of [old.first,old.last,old.depth,old.wet,old.feedback])x?.disconnect();}catch(e){}},150);}}}
function g7Init(){for(const k of Object.keys(g7State)){const el=document.getElementById('g7-'+k);el?.addEventListener('input',()=>g7Set(k,el.value));}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',g7Init);else g7Init();

// Genesis VIII: shared EQ, stereo echo spread, reverb character
const g8State={low:0,mid:0,high:0,spread:0,space:'legacy'};
let g8Eq=null,g8Echo=null;
function g8Connect(c,out){const low=c.createBiquadFilter(),mid=c.createBiquadFilter(),high=c.createBiquadFilter();low.type='lowshelf';low.frequency.value=180;mid.type='peaking';mid.frequency.value=1200;mid.Q.value=.8;high.type='highshelf';high.frequency.value=5000;low.connect(mid);mid.connect(high);high.connect(out);g8Eq={low,mid,high};for(const k of ['low','mid','high'])g8Eq[k].gain.value=g8State[k];return low;}
function g8DelayConnect(c,input,out){const dry=c.createGain(),wet=c.createGain(),l=c.createDelay(.1),r=c.createDelay(.1),lp=c.createStereoPanner(),rp=c.createStereoPanner();lp.pan.value=-1;rp.pan.value=1;l.delayTime.value=.011;r.delayTime.value=.029;input.connect(dry);dry.connect(out);input.connect(l);input.connect(r);l.connect(lp);r.connect(rp);lp.connect(wet);rp.connect(wet);wet.connect(out);g8Echo={dry,wet};dry.gain.value=1-g8State.spread;wet.gain.value=g8State.spread*.7071;}
function g8Set(k,v){if(k==='space'){v=['legacy','warm','bright'].includes(v)?v:'legacy';}else{v=Number(v)||0;v=Math.max(k==='spread'?0:-12,Math.min(k==='spread'?1:12,v));}const changed=g8State[k]!==v;g8State[k]=v;const el=document.getElementById('g8-'+k),label=document.getElementById('g8-'+k+'-value');if(el)el.value=v;if(label)label.textContent=k==='spread'?Math.round(v*100)+'%':v+' dB';if(g8Eq?.[k])g8Eq[k].gain.setTargetAtTime(v,audioContext.currentTime,.02);if(k==='spread'&&g8Echo){g8Echo.dry.gain.setTargetAtTime(1-v,audioContext.currentTime,.02);g8Echo.wet.gain.setTargetAtTime(v*.7071,audioContext.currentTime,.02);}if(k==='space'&&changed&&reverbNode&&audioContext)dbRequestReverbSwap();}
function g8Load(v){for(const k of Object.keys(g8State))g8Set(k,v?.[k]??(k==='space'?'legacy':0));}
function g8Init(){for(const k of Object.keys(g8State)){const e=document.getElementById('g8-'+k);e?.addEventListener(k==='space'?'change':'input',()=>g8Set(k,e.value));}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',g8Init);else g8Init();

document.getElementById("g9GainMode")?.addEventListener("change",g9RefreshDry);

// Spectral controls: live existing single-source voices only; Binding handled in its capture listener.
for(const id of dbSpectral.ids){
 const el=document.getElementById(id);
 el?.addEventListener(el.type==='range'?'input':'change',()=>{
  dbSpectral.display();
  if(dbGetMode()!=='off')return;
  const value=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;
  for(const note of activeNotes.values())note.spectralVoice?.update(id,value);
 });
}

for(const id of dbTextureIds){const e=document.getElementById(id);e?.addEventListener(e.type==='range'?'input':'change',dbTextureLive);}
dbTextureDisplay();
// Release 06: explicit startup snapshot and lightweight loaded-preset readout.
for(const id of agIds){const e=document.getElementById(id);e?.addEventListener(e.type==='range'?'input':'change',agDisplay);}
agDisplay();
const dbInitialPatch=structuredClone(getCurrentPresetSettings());
const dbInitialGainMode=document.getElementById('g9GainMode')?.value||'legacy';
function dbInitializeSound(){
  // Preset loading safely retires held notes and exits Binding, without touching saved sounds.
  const mode=document.getElementById('g9GainMode');if(mode)mode.value=dbInitialGainMode;
  applyPresetSettings(structuredClone(dbInitialPatch));g9RefreshDry();
  selectedUserPresetName=null;
  if(presetNameInput)presetNameInput.value='';
  dbLoadedSound('Initialized','Startup patch','Original loading parameters');
  showPresetMessage('Synth initialized to startup parameters.');
  if(!presetBrowserOverlay?.classList.contains('hidden'))renderPresetBrowser(activePresetBank);
}
document.getElementById('dbInitializeSound')?.addEventListener('click',dbInitializeSound);
document.getElementById('dbGenreSelect')?.addEventListener('change',()=>{if(activePresetBank==='genres')renderPresetBrowser('genres');});
const dbPatchEditIds=new Set([...Object.keys(dbInitialPatch),...dbBindingEditorIds,'g9GainMode','g7-chorus','g7-flanger','g7-phaser','g8-low','g8-mid','g8-high','g8-spread','g8-space']);
for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{
 if(!dbPatchEditIds.has(event.target?.id))return;
 // Display only; never invoke a DSP setter, timer or animation.
 if(dbGetMode()==='off')dbPresetReadout.edited=true;
 dbRefreshLoadedSound();
});
dbLoadedSound('Initialized','Startup patch','Original loading parameters');

// Texture field monitor: one analyser, attached only to one visible held Synth voice.
// No synthetic scope trace, no audio output connection, no AudioContext creation by UI.
(()=>{
 const canvas=document.getElementById('dbTextureFieldCanvas'),label=document.getElementById('dbTextureFieldReadout');
 if(!canvas)return;
 const pen=canvas.getContext('2d');if(!pen)return;
 let visible=false,timer=0,analyser=null,attached=null,ctx=null,buffer=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const quality=()=>document.getElementById('dbVisualQuality')?.value||'balanced';
 function detach(){if(attached&&analyser)try{attached.disconnect(analyser);}catch(_){}attached=null;}
 function stop(){clearTimeout(timer);timer=0;detach();}
 function selected(){
  for(const n of activeNotes.values())if(n.dbTextureLayerGate)return n;
  for(const entry of dbHeldLayers.values())for(const l of entry.layers)if(l.engine==='synth'&&l.voice?.dbTextureLayerGate)return l.voice;
  return null;
 }
 function draw(){
  timer=0;if(!visible||document.hidden){stop();return;}
  const q=quality();const note=selected();const w=canvas.width,h=canvas.height;
  pen.clearRect(0,0,w,h);pen.strokeStyle='rgba(159,133,210,.19)';pen.lineWidth=1;
  for(let i=1;i<5;i++){pen.beginPath();pen.moveTo(0,h*i/5);pen.lineTo(w,h*i/5);pen.stroke();}
  for(let i=1;i<10;i++){pen.beginPath();pen.moveTo(w*i/10,0);pen.lineTo(w*i/10,h);pen.stroke();}
  const mode=note?.dbTextureSettings?.dbTextureMode||dbTextureRead().dbTextureMode;
  const amount=note?.dbTextureAmount??Number(noiseAmountSlider?.value||0);
  let source=mode==='layer'?note?.textureCrossfadeGain:note?.dbTextureShaper?.smooth;
  if(!amount||(!note)||(mode!=='layer'&&!note.dbTextureSettings.dbTextureDepth)||reduced.matches)source=null;
  if(source&&audioContext){
   if(ctx!==audioContext){detach();ctx=audioContext;analyser=ctx.createAnalyser();analyser.fftSize=256;buffer=new Float32Array(256);}
   if(attached!==source){detach();source.connect(analyser);attached=source;}
   analyser.getFloatTimeDomainData(buffer);
   const scale=mode==='layer'?Math.min(3,dbTextureScale(note.textureType)):1;
   pen.beginPath();pen.lineWidth=2;pen.strokeStyle='#a8eaff';
   for(let i=0;i<buffer.length;i++){const x=i/(buffer.length-1)*w,y=h/2-Math.max(-1,Math.min(1,buffer[i]*scale))*h*.43;i?pen.lineTo(x,y):pen.moveTo(x,y);}pen.stroke();
   if(label)label.textContent=`${note.textureType.toUpperCase()} · ${mode==='layer'?'SOURCE SIGNAL':'MODULATION SIGNAL'} · ${Math.round(amount)}%`;
  }else{
   detach();pen.beginPath();pen.moveTo(0,h/2);pen.lineTo(w,h/2);pen.strokeStyle='#8068ad';pen.stroke();
   if(label)label.textContent=note?'FIELD · '+(reduced.matches?'REDUCED MOTION':'BYPASS'):'FIELD · STANDBY';
  }
  if(source&&!reduced.matches)timer=setTimeout(draw,q==='eco'?200:q==='cinematic'?67:100);
 }
 dbTextureVizKick=()=>{if(!visible||document.hidden){stop();return;}if(!timer)timer=setTimeout(draw,0);};
 if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)dbTextureVizKick();else stop();},{threshold:.05}).observe(canvas);
 else {visible=true;dbTextureVizKick();}
 document.addEventListener('visibilitychange',()=>document.hidden?stop():dbTextureVizKick());
 document.addEventListener('change',e=>{if(e.target.id==='dbVisualQuality'||e.target.id==='noiseType')dbTextureVizKick();});
 reduced.addEventListener?.('change',()=>{stop();dbTextureVizKick();});
})();
