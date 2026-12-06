import { useEffect } from "react";
import { useMap } from "react-leaflet";

const HINT_TEXT = "Click the map to zoom with the scroll wheel";
const HINT_MS = 1400;

/**
 * Keeps the page scrollable while the cursor is over the map.
 *
 * By default Leaflet captures the mouse wheel, so scrolling the page with the
 * cursor above the map zooms/moves the map instead. This component turns the
 * wheel zoom off until the map is clicked, and turns it off again when the
 * cursor leaves. While it is off, a short hint explains how to enable it.
 */
export default function MapScrollGuard() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const hint = document.createElement("div");
    hint.className = "gg-map__hint";
    hint.textContent = HINT_TEXT;
    container.appendChild(hint);

    let timer = null;
    let active = false;

    const hide = () => {
      hint.classList.remove("gg-map__hint--visible");
      clearTimeout(timer);
    };
    const enable = () => {
      active = true;
      map.scrollWheelZoom.enable();
      hide();
    };
    const disable = () => {
      active = false;
      map.scrollWheelZoom.disable();
      hide();
    };
    const onWheel = () => {
      if (active) return;
      hint.classList.add("gg-map__hint--visible");
      clearTimeout(timer);
      timer = setTimeout(hide, HINT_MS);
    };

    disable();
    map.on("mousedown click focus", enable);
    container.addEventListener("mouseleave", disable);
    container.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      clearTimeout(timer);
      map.off("mousedown click focus", enable);
      container.removeEventListener("mouseleave", disable);
      container.removeEventListener("wheel", onWheel);
      hint.remove();
    };
  }, [map]);

  return null;
}
