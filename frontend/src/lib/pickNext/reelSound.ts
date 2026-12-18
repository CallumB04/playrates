/**
 * The reel's tick as each cover passes the marker: a short, quiet click
 * made on the spot rather than a sound file, so nothing more is fetched.
 * Filtered noise for the click of a ratchet, and a faint low note under it
 * so it has some body without ringing.
 */

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let noise: AudioBuffer | null = null;
let last = -Infinity;

/** Ticks closer together than this are dropped: at full speed they'd
 *  blur into a buzz. */
const MIN_GAP_S = 0.045;
const VOLUME = 0.16;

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
    const volume = VOLUME * (0.7 + 0.3 * slow);

    const click = c.createBufferSource();
    click.buffer = noiseOf(c);
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 3200 - 900 * slow;
    band.Q.value = 1.6;
    const clickGain = c.createGain();
    clickGain.gain.setValueAtTime(volume, at);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.025);
    click.connect(band).connect(clickGain).connect(c.destination);
    click.start(at);
    click.stop(at + 0.03);

    const body = c.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(520 - 120 * slow, at);
    const bodyGain = c.createGain();
    bodyGain.gain.setValueAtTime(volume * 0.35, at);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    body.connect(bodyGain).connect(c.destination);
    body.start(at);
    body.stop(at + 0.045);
};

/** For tests: forget the context between them. */
export const resetTicks = () => {
    ctx = null;
    noise = null;
    last = -Infinity;
};
