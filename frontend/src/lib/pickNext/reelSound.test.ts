import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { primeTicks, resetTicks, tick } from "./reelSound";

/** Just enough of the Web Audio API to see what a tick makes. */
const fakeAudio = (state: AudioContextState = "running") => {
    const made: string[] = [];
    const param = () => ({
        value: 0,
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
    });
    const node = (kind: string) => {
        made.push(kind);
        const n = {
            connect: vi.fn(() => n),
            start: vi.fn(),
            stop: vi.fn(),
            gain: param(),
            frequency: param(),
            Q: param(),
            type: "",
            buffer: null,
        };
        return n;
    };
    let now = 0;
    const resume = vi.fn(() => Promise.resolve());
    class Ctx {
        state = state;
        sampleRate = 1000;
        destination = {};
        get currentTime() {
            return now;
        }
        resume = resume;
        createBuffer = () => ({ getChannelData: () => new Float32Array(30) });
        createBufferSource = () => node("noise");
        createBiquadFilter = () => node("filter");
        createGain = () => node("gain");
        createOscillator = () => node("tone");
        createConvolver = () => node("room");
    }
    vi.stubGlobal("AudioContext", Ctx);
    return { made, resume, at: (t: number) => (now = t) };
};

beforeEach(() => resetTicks());
afterEach(() => vi.unstubAllGlobals());

describe("the reel's tick", () => {
    it("makes nothing until the Spin click has made a context", () => {
        const audio = fakeAudio();
        tick();
        expect(audio.made).toEqual([]);
    });

    it("knocks once primed, a filtered noise over a low note, through a softened bus with a tail", () => {
        const audio = fakeAudio();
        primeTicks();
        tick(0.5);
        expect(audio.made).toEqual([
            "filter",
            "room",
            "gain",
            "noise",
            "filter",
            "gain",
            "tone",
            "gain",
        ]);
        tick(0.5);
        audio.made.length = 0;
        audio.at(1);
        tick(0.5);
        // The bus is made once, not per tick.
        expect(audio.made).toEqual(["noise", "filter", "gain", "tone", "gain"]);
    });

    it("drops ticks too close together to hear apart", () => {
        const audio = fakeAudio();
        primeTicks();
        audio.at(1);
        tick();
        audio.at(1.01);
        tick();
        expect(audio.made.filter((k) => k === "noise")).toHaveLength(1);
        audio.at(1.1);
        tick();
        expect(audio.made.filter((k) => k === "noise")).toHaveLength(2);
    });

    it("wakes a suspended context from the click, and stays quiet till it's awake", () => {
        const audio = fakeAudio("suspended");
        primeTicks();
        expect(audio.resume).toHaveBeenCalled();
        tick();
        expect(audio.made).toEqual([]);
    });

    it("does nothing where there's no sound to be had", () => {
        vi.stubGlobal("AudioContext", undefined);
        primeTicks();
        expect(() => tick()).not.toThrow();
    });

    it("does nothing where the browser refuses a context", () => {
        vi.stubGlobal(
            "AudioContext",
            class {
                constructor() {
                    throw new Error("no");
                }
            }
        );
        expect(() => primeTicks()).not.toThrow();
    });
});
