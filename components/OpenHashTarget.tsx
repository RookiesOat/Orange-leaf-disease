"use client";

import { useEffect } from "react";

/** Opens and scrolls to the <details> whose <li id> matches location.hash (list streams in after load). */
export default function OpenHashTarget() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      const details = el?.querySelector("details");
      if (details) details.open = true;
      el?.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
