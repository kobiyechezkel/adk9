"use client";

import "@videojs/react/video/compat-skin.css";
import "@videojs/react/i18n/locales/he/register";
import { I18nProvider } from "@videojs/react/i18n";
import { HlsJsVideo } from "@videojs/react/media/hlsjs-video";
import { CompatVideoSkin, usePlayer, VideoPlayer } from "@videojs/react/video";
import type { CSSProperties } from "react";

/** The skin's public properties set to the site's tokens: 2px sheet corners, logo red accent, Assistant, white focus ring. */
const SKIN_TOKENS = {
  "--media-border-radius": "2px",
  "--media-accent-color": "var(--color-brand)",
  "--media-accent-text-color": "var(--color-brand-contrast)",
  "--media-font-family": "var(--font-sans)",
  "--media-focus-ring-color": "#ffffff", // the ring sits on the dark video; ink would vanish
} as CSSProperties;

/**
 * The lesson video player, shared by the admin preview and (Sprint 6) the student lesson page.
 * `src` is a signed HLS URL. Labels come from Video.js's Hebrew pack; in RTL the controls keep their order and
 * the timeline runs left to right (design decision). No Mux, admin or entitlement logic lives here.
 */
export function LessonPlayer({ src, title }: { src: string; title: string }) {
  return (
    // Explicit locale: server and client render the same labels. The container's accessible name is the lesson.
    <I18nProvider locale="he" translations={{ container: { label: `נגן: ${title}` } }}>
      <VideoPlayer>
        <CompatVideoSkin className="aspect-video w-full" style={SKIN_TOKENS}>
          <HlsJsVideo src={src} playsInline />
        </CompatVideoSkin>
        <LoadError />
      </VideoPlayer>
    </I18nProvider>
  );
}

/** A failed load (often an expired signed link) gets a Hebrew message and a way to fetch a fresh link. */
function LoadError() {
  const error = usePlayer((s) => s.error);
  if (!error) return null;
  return (
    <div role="alert" className="mt-3 border-2 border-brand p-4 text-brand">
      <p className="font-bold">לא ניתן לטעון את הסרטון.</p>
      <p className="mt-1">ייתכן שהקישור פג תוקף. טעינה מחדש של הדף תביא קישור חדש.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-2 inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]"
      >
        טעינת הדף מחדש
      </button>
    </div>
  );
}
