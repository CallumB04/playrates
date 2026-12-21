/**
 * The reel's tick as each cover passes the marker: made on the spot rather
 * than a sound file, so nothing more is fetched. A soft, low knock with a
 * short room tail, like a prize wheel's, rather than a bright click: the
 * first version read as harsh at speed.
 */

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let noise: AudioBuffer | null = null;
let bus: AudioNode | null = null;
let last = -Infinity;

/** Ticks closer together than this are dropped: at full speed they'd
 *  blur into a buzz. */
const MIN_GAP_S = 0.045;
const VOLUME = 0.13;
/** How much of the tail is heard under each knock. */
const ROOM = 0.32;

const context = (): Ctx | null => {
    if (ctx) return ctx;
    const Ctor =
        typeof window === "undefined"
            ? undefined
            : (window.AudioContext ??
              (window as { webkitAudioContext?: typeof AudioContext })
                  .webkitAudioContext);
    if (!Ctor) return null;
    try {
        ctx = new Ctor();
    } catch {
        return null;
    }
    return ctx;
};

/** Everything a tick makes goes through here: the top taken off, then the
 *  dry sound beside a short decaying tail made from noise. */
const busOf = (c: Ctx): AudioNode => {
    if (bus) return bus;
    const soften = c.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 2400;
    soften.Q.value = 0.5;
    soften.connect(c.destination);

    const length = Math.ceil(c.sampleRate * 0.35);
    const tail = c.createBuffer(2, length, c.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
        const data = tail.getChannelData(ch);
        for (let i = 0; i < data.length; i += 1) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
        }
    }
    const room = c.createConvolver();
    room.buffer = tail;
    const wet = c.createGain();
    wet.gain.value = ROOM;
    soften.connect(room).connect(wet).connect(c.destination);

    bus = soften;
    return bus;
};

/** Called from the Spin click: a phone only lets a page start sound from
 *  inside a tap, and the reel starts a moment after it. */
export const primeTicks = () => {
    const c = context();
    if (c?.state === "suspended") void c.resume().catch(() => undefined);
};

const noiseOf = (c: Ctx) => {
    if (noise) return noise;
    const length = Math.ceil(c.sampleRate * 0.03);
    noise = c.createBuffer(1, length, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return noise;
};

/** One tick. `slow` from 0 to 1 as the reel slows: later ticks are a
 *  touch lower and louder, as a wheel's are near the end. */
export const tick = (slow = 0) => {
    const c = ctx;
    if (!c || c.state !== "running") return;
    const at = c.currentTime;
    if (at - last < MIN_GAP_S) return;
    last = at;
    const out = busOf(c);
    const volume = VOLUME * (0.7 + 0.3 * slow);

    const click = c.createBufferSource();
    click.buffer = noiseOf(c);
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1500 - 400 * slow;
    band.Q.value = 0.9;
    const clickGain = c.createGain();
    clickGain.gain.setValueAtTime(volume * 0.6, at);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    click.connect(band).connect(clickGain).connect(out);
    click.start(at);
    click.stop(at + 0.035);

    const body = c.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(340 - 70 * slow, at);
    body.frequency.exponentialRampToValueAtTime(220 - 40 * slow, at + 0.06);
    const bodyGain = c.createGain();
    bodyGain.gain.setValueAtTime(volume, at);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    body.connect(bodyGain).connect(out);
    body.start(at);
    body.stop(at + 0.085);
};

/** For tests: forget the context between them. */
export const resetTicks = () => {
    ctx = null;
    noise = null;
    bus = null;
    last = -Infinity;
};
