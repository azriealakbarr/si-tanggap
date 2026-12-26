"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ReliefPose } from "./relief-scene";

interface Props {
  signedHours: number;
  /** Per station, in `JEMBER_STATIONS` order: stock ends before the next tanker arrives. */
  shortStations: readonly boolean[];
}

const REDUCED = "(prefers-reduced-motion: reduce)";
/** Whole map with the road closed: the still used when motion is reduced. */
const STILL: ReliefPose = { shot: 0, signed: 0 };

/** Draws the relief on the canvas and keeps it in step with `pose` while on screen. */
function mountRelief(canvas: HTMLCanvasElement, shortStations: readonly boolean[], pose: ReliefPose, still: boolean): () => void {
  let stop = () => {};
  let cancelled = false;
  const load = async () => {
    const { createReliefScene } = await import("./relief-scene");
    const scene = await createReliefScene(canvas, shortStations);
    if (!scene) return;
    if (cancelled) {
      scene.dispose();
      return;
    }
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let visible = true;
    const frame = (time: number) => {
      if (!visible) return;
      pointer.x += (aim.x - pointer.x) * 0.06;
      pointer.y += (aim.y - pointer.y) * 0.06;
      scene.render(pose, still ? 0 : time, pointer);
    };
    const onPointer = (event: PointerEvent) => {
      aim.x = (event.clientX / window.innerWidth) * 2 - 1;
      aim.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const resizer = new ResizeObserver(() => {
      scene.resize();
      frame(0);
    });
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    const theme = new MutationObserver(() => {
      scene.recolor();
      frame(0);
    });
    resizer.observe(canvas);
    watcher.observe(canvas);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    if (!still) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      gsap.ticker.add(frame);
    }
    stop = () => {
      window.removeEventListener("pointermove", onPointer);
      gsap.ticker.remove(frame);
      resizer.disconnect();
      watcher.disconnect();
      theme.disconnect();
      scene.dispose();
    };
    frame(0);
    canvas.dataset.ready = "true";
  };
  // The headline tells the story on its own, so a failed download only leaves the picture out.
  load().catch((error: unknown) => console.error("Relief scene failed to load", error));
  return () => {
    cancelled = true;
    stop();
  };
}

/** Eases wheel scrolling and keeps ScrollTrigger on the same clock. */
function mountSmoothScroll(): () => void {
  const lenis = new Lenis({ autoRaf: false, anchors: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

/** Opening scene: the closed road, the detour, then the signature that brings tankers from the west. */
export function HeroStory({ signedHours, shortStations }: Props) {
  const shortCount = shortStations.filter(Boolean).length;
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    if (window.matchMedia(REDUCED).matches) return mountRelief(canvas, shortStations, STILL, true);

    gsap.registerPlugin(ScrollTrigger);
    const pose: ReliefPose = { shot: 0, signed: 0 };
    const unmountRelief = mountRelief(canvas, shortStations, pose, false);
    const stopScroll = mountSmoothScroll();
    const context = gsap.context(() => {
      gsap.set("[data-act='2'], [data-act='3']", { autoAlpha: 0, y: 48 });
      gsap
        .timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.6 },
        })
        .to("[data-act='1']", { autoAlpha: 0, y: -64, duration: 0.1 }, 0.08)
        .to(pose, { shot: 1, duration: 0.3 }, 0.08)
        .to("[data-act='2']", { autoAlpha: 1, y: 0, duration: 0.1 }, 0.26)
        .to("[data-act='2']", { autoAlpha: 0, y: -64, duration: 0.1 }, 0.5)
        .to(pose, { shot: 2, duration: 0.3 }, 0.5)
        .to("[data-act='3']", { autoAlpha: 1, y: 0, duration: 0.1 }, 0.6)
        .to(pose, { signed: 1, duration: 0.24 }, 0.7)
        .to({}, { duration: 0.06 }, 0.94);
    }, root);
    return () => {
      context.revert();
      stopScroll();
      unmountRelief();
    };
  }, [shortStations]);

  return (
    <section ref={rootRef} aria-labelledby="hero-title" className="story">
      <div className="story-stage">
        <canvas ref={canvasRef} className="story-canvas" aria-hidden="true" />
        <div data-act="1" className="story-act">
          <h1 id="hero-title" className="story-title">
            The letter came 120 hours late.
          </h1>
          <p className="mt-6 max-w-md text-lg lg:max-w-[27vw] xl:text-xl">
            In July 2025 the Mount Gumitir road closed and fuel for Jember took the long way round. The
            circular that sends schools and offices home reached people five days later.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/pemda" className="btn-primary px-7 text-base">
              Sign one yourself
            </Link>
            <a href="#two-weeks" className="story-link">
              See the two-week test
            </a>
          </div>
        </div>
        <div data-act="2" className="story-act">
          <h2 className="story-title lg:max-w-[8ch]">One road shut.</h2>
          <p className="mt-6 max-w-md text-lg lg:max-w-[27vw] xl:text-xl">
            Tankers from Tanjungwangi now drive north, through Situbondo and Bondowoso. In our simulation,{" "}
            {shortCount} of {shortStations.length} stations run dry before the next one arrives. They are the
            red pins.
          </p>
        </div>
        <div data-act="3" className="story-act">
          <h2 className="story-title">Signed in {signedHours} hours.</h2>
          <p className="mt-6 max-w-md text-lg lg:max-w-[27vw] xl:text-xl">
            Same crisis, still in simulation. The Regency answers the alert with one signature, and extra
            tankers come in from Malang and Surabaya.
          </p>
        </div>
      </div>
    </section>
  );
}
