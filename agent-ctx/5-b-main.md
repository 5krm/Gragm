# Task 5-b: Keyboard Shortcuts Dialog + Dark Mode Improvements

## Summary
All work completed successfully.

### Part 1: Keyboard Shortcuts Dialog
- Created reusable `keyboard-shortcuts-dialog.tsx` with shadcn Dialog, 2-column grid, kbd elements, icons, descriptions, framer-motion animations, and accessible ARIA labels
- Wired into header.tsx as a keyboard icon button (replaced inline tooltip hint)
- Wired into footer.tsx — dead `#shortcuts` anchor now opens the dialog via `<button>`

### Part 2: Dark Mode Styling Improvements
- globals.css: Increased --card/--popover contrast, --border/--input opacity, dark body gradient overlay, improved scrollbar visibility
- hero.tsx: Increased decorative blur opacity in dark mode, increased noise overlay opacity
- progress-panel.tsx: Terminal log contrast improved, stat tiles got accent-specific dark bg tints
- page.tsx: Root wrapper dark gradient via-card/80 for depth

### Verification
- Lint: 0 errors, 0 warnings
- Dev server: running without errors
