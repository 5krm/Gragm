# Task 4-a: Add Download Speed Sparkline to Progress Panel

## Summary
Successfully added a mini sparkline chart showing download speed history over time in the progress panel.

## Changes Made

### 1. `useSpeedHistory` Hook (progress-panel.tsx)
- Collects speed samples every 2 seconds during active download
- Stores max 30 samples in a local array
- Uses React "adjusting state during render" pattern for reset on new download sessions
- Uses `speedRef` pattern to avoid interval reset on every speed change
- Returns array of speed values for the sparkline

### 2. `sparklinePath` Utility (progress-panel.tsx)
- Generates smooth SVG paths using Catmull-Rom → cubic bezier conversion
- Returns both line path and area fill path
- Handles edge cases (min 2 data points, zero range normalization)

### 3. `SpeedSparkline` Component (progress-panel.tsx)
- 80x24px inline SVG mini chart
- Rose/pink gradient fill under the curve (theme-aware: rose-500/pink-500 light, rose-400/pink-400 dark)
- Smooth bezier curve lines (not jagged)
- Tooltip showing current speed trend value
- framer-motion entrance animation (opacity 0→1, scale 0.9→1)
- `sparkline-shimmer` CSS class applied during active download
- Responsive: hidden on mobile (`hidden sm:flex`)
- Only renders with ≥2 data points

### 4. Custom Speed Stat Tile (progress-panel.tsx)
- Replaced generic `Stat` component for Speed with custom layout
- Includes icon, label, value, and inline sparkline next to speed text
- Uses AnimatePresence for sparkline entry/exit transitions

### 5. CSS Animation (globals.css)
- Added `sparkline-shimmer` keyframes: horizontal shimmer sweep
- Added `.sparkline-shimmer` class: rose-tinted gradient with 2.5s animation
- Added `.dark .sparkline-shimmer` variant: lighter opacity for dark mode

## Lint Status
✅ All lint checks pass (eslint . — 0 errors, 0 warnings)
