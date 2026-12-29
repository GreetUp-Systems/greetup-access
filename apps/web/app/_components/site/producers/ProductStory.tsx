"use client";

import { Device, DeviceArch } from "@access/ui/components/device";
import { cn } from "@access/ui/lib/utils";
import { useEffect, useRef, useState } from "react";

import balance from "../../../_assets/producers/balance.webp";
import dashboard from "../../../_assets/producers/dashboard.webp";
import eventPage from "../../../_assets/producers/event-page.webp";
import scanner from "../../../_assets/producers/scanner.webp";
import ticket from "../../../_assets/producers/ticket.webp";
import { sections, story, type StoryScreen } from "../../../_lib/site/producers-page";

const screens: Record<StoryScreen, { src: string; width: number; height: number }> = {
  eventPage,
  dashboard,
  ticket,
  scanner,
  balance,
};

const stateOf = (index: number, current: number) =>
  index === current ? "current" : index < current ? "past" : "next";

/**
 * Figma: Como funciona (743:6888): the story of a ticket, from the event's page to the money. The phone stays
 * in its place and changes its screen as each moment reaches the middle of the window. On the phone the
 * words stay with it, and the list, which screen readers follow, is only the way to scroll.
 */
export function ProductStory() {
  const momentsRef = useRef<HTMLOListElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const moments = [...(momentsRef.current?.children ?? [])];
    // Only the line at the middle of the window counts: one moment at a time crosses it.
    const observer = new IntersectionObserver(
      (entries) => {
        const crossing = entries.find((entry) => entry.isIntersecting);
        if (crossing !== undefined) {
          setCurrent(moments.indexOf(crossing.target));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    moments.forEach((moment) => observer.observe(moment));
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={sections.how.id}
      aria-label={sections.how.label}
      className="mx-auto w-full max-w-page-content px-4 pt-6 md:grid md:grid-cols-2 md:gap-24 md:pt-10"
    >
      <div className="story-stage flex flex-col items-center gap-6 pt-6 md:justify-center md:pt-0">
        <div className="relative flex items-center justify-center">
          <DeviceArch
            pieces={story.length}
            lit={current + 1}
            className="absolute -top-10 left-1/2 -translate-x-1/2 md:top-1/2 md:-translate-y-1/2"
          />
          <Device>
            {story.map(({ screen, alt }, index) => {
              const { src, width, height } = screens[screen];
              return (
                <img
                  key={screen}
                  src={src}
                  width={width}
                  height={height}
                  alt={alt}
                  aria-hidden={index !== current}
                  loading={index === 0 ? "eager" : "lazy"}
                  data-state={stateOf(index, current)}
                  className="device-screen"
                />
              );
            })}
          </Device>
        </div>
        <div aria-hidden className="relative w-full flex-1 text-center md:hidden">
          {story.map(({ screen, title, text }, index) => (
            <div
              key={screen}
              data-state={stateOf(index, current)}
              className="device-screen absolute inset-x-0 top-0 flex flex-col gap-2"
            >
              <p className="type-heading-h2 text-balance text-text-primary">{title}</p>
              <p className="type-body-l text-pretty text-text-secondary">{text}</p>
            </div>
          ))}
        </div>
      </div>
      <ol ref={momentsRef} className="story-moments">
        {story.map(({ screen, title, text }, index) => (
          <li
            key={screen}
            className={cn(
              "flex flex-col justify-center gap-4 opacity-0 transition-opacity duration-(--duration-entrada) motion-reduce:transition-none",
              index === current ? "md:opacity-100" : "md:opacity-30",
            )}
          >
            <h2 className="type-display-l text-balance text-text-primary">{title}</h2>
            <p className="max-w-section-aside type-body-l text-pretty text-text-secondary md:max-w-content-column">
              {text}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
