"use client";

import { useState } from "react";

type Props = { src: string | null; alt?: string; credit?: string | null; priority?: boolean };

/** A source photo that removes itself, frame included, when it cannot load. */
export function StoryImage({ src, alt = "", credit, priority = false }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  return (
    <figure className="story-image">
      {/* Photos come from any approved publisher's host, so next/image's host allowlist does not fit. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        referrerPolicy="no-referrer"
        ref={(image) => {
          // The error event can fire before hydration attaches onError.
          if (image?.complete && image.naturalWidth === 0) setFailed(true);
        }}
        onError={() => setFailed(true)}
      />
      {credit && <figcaption>तस्बिर: {credit}</figcaption>}
    </figure>
  );
}
