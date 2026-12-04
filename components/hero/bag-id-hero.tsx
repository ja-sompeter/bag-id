"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { TagSceneHandle } from "./bag-tag-scene";

type SceneStatus = "loading" | "ready" | "fallback";

const wordmarkGradient =
  "linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.14) 48%, rgba(255,255,255,0.04) 100%)";

const tagBodyGradient =
  "linear-gradient(135deg, #aeb7c2 0%, #3d444d 22%, #737d89 45%, #22272e 67%, #838d9a 85%, #4b525c 100%)";

export function BagIdHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TagSceneHandle | null>(null);
  const [status, setStatus] = useState<SceneStatus>("loading");

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const previousRoot = root.style.backgroundColor;
    const previousBody = body.style.backgroundColor;
    root.style.backgroundColor = "#050505";
    body.style.backgroundColor = "#050505";
    return () => {
      root.style.backgroundColor = previousRoot;
      body.style.backgroundColor = previousBody;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const probe = document.createElement("canvas");
    const context = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!context) {
      setStatus("fallback");
      return;
    }

    let cancelled = false;
    let handle: TagSceneHandle | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    void (async () => {
      try {
        const { createTagScene } = await import("./bag-tag-scene");
        const created = await createTagScene(canvas, reduced);
        if (cancelled) {
          created.dispose();
          return;
        }
        handle = created;
        sceneRef.current = created;
        setStatus("ready");
      } catch (error) {
        if (!cancelled) {
          console.error("BAG ID hero scene failed to initialise.", error);
          setStatus("fallback");
        }
      }
    })();

    return () => {
      cancelled = true;
      sceneRef.current = null;
      handle?.dispose();
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => sceneRef.current?.setReducedMotion(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    sceneRef.current?.setPointer(x, y);
  };

  const resetPointer = () => sceneRef.current?.setPointer(0, 0);

  return (
    <section
      aria-labelledby="bag-id-wordmark"
      className="relative isolate h-[100svh] min-h-[560px] w-full overflow-hidden overscroll-none bg-[#050505]"
      style={{
        background:
          "radial-gradient(ellipse at 50% 42%, #15171b 0%, #0a0b0d 42%, #040404 100%)",
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
    >
      <div className="pointer-events-none absolute inset-0 z-0 grid place-items-center">
        <h1
          id="bag-id-wordmark"
          className="select-none whitespace-nowrap bg-clip-text font-display text-[clamp(5rem,34vw,32rem)] font-semibold leading-none tracking-[-0.07em] text-transparent min-[480px]:text-[clamp(5rem,30vw,32rem)]"
          style={{ backgroundImage: wordmarkGradient }}
        >
          BAG ID
        </h1>
      </div>

      <div className="absolute inset-0 z-10">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`h-full w-full transition-opacity duration-700 ${
            status === "ready" ? "opacity-100" : "opacity-0"
          }`}
        />
        {status !== "ready" && <FallbackTag />}
      </div>

      <p className="sr-only">
        A polished chrome BAG ID NFC luggage tag, slowly rotating in a dark studio.
      </p>
    </section>
  );
}

/**
 * Server-rendered / no-WebGL fallback. It mirrors the physical tag closely enough
 * that the hero still reads as a product shot instead of an empty page.
 */
function FallbackTag() {
  return (
    <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
      <div className="relative aspect-[3.46/5] h-[min(56svh,520px)]">
        <div
          className="absolute inset-0 overflow-hidden border border-white/20 shadow-[0_45px_100px_-30px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-2px_6px_rgba(0,0,0,0.45)]"
          style={{
            background: tagBodyGradient,
            borderRadius: "26% 50% 50% 26% / 13% 50% 50% 13%",
          }}
        >
          <div
            className="absolute inset-[4%] border border-white/20 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.25),inset_0_0_22px_rgba(255,255,255,0.12)]"
            style={{ borderRadius: "24% 50% 50% 24% / 12% 50% 50% 12%" }}
          />
          <div className="absolute left-[12.5%] top-[7%] h-[9.5%] w-[9.5%] rounded-full border border-black/50 bg-[#050505] shadow-[inset_0_3px_5px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.22)]" />

          <div className="absolute left-1/2 top-[33%] w-[67%] -translate-x-1/2 -rotate-[4deg] rounded-[0.5rem] bg-[#f4f2ec] px-[6.5%] py-[6%] text-[#17181a] shadow-[0_6px_16px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className="flex items-center justify-between gap-2">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-[0.72rem] w-[0.72rem] shrink-0"
              >
                <path d="M5.5 9a6.5 6.5 0 0 1 0 6" />
                <path d="M9 6.5a10 10 0 0 1 0 11" />
                <path d="M12.5 4a13.5 13.5 0 0 1 0 16" />
              </svg>
              <span className="font-display text-[0.8rem] font-semibold tracking-[-0.04em]">
                BAG ID
              </span>
              <span className="text-[0.4rem] font-semibold tracking-[0.18em] text-black/45">
                NFC
              </span>
            </div>

            <div className="my-[6%] h-px bg-black/15" />

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[0.36rem] font-semibold uppercase tracking-[0.16em] text-black/40">
                  Scan to identify
                </p>
                <p className="mt-[4%] font-mono text-[0.46rem] tracking-[0.02em] text-black/70">
                  bagid.sk/b/8F2C9A
                </p>
              </div>
              <div className="grid grid-cols-3 gap-[1px]" aria-hidden>
                {Array.from({ length: 9 }).map((_, index) => (
                  <span
                    key={index}
                    className={`h-[0.16rem] w-[0.16rem] ${
                      index % 3 === 1 ? "bg-black/15" : "bg-black/65"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
