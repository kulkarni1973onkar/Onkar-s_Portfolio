"use client";

import { toggleTheme } from "@/lib/theme";
import { Icon } from "./Icon";

/** Both icons are rendered and CSS shows the right one, so the server and browser output match. */
export function ThemeToggle() {
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label="Switch between light and dark theme"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        toggleTheme(box.left + box.width / 2, box.top + box.height / 2);
      }}
    >
      <span className="moon">
        <Icon name="moon" />
      </span>
      <span className="sun">
        <Icon name="sun" />
      </span>
    </button>
  );
}
