# Task 5: Enhance Downloads Panel with Better Visual Hierarchy and Format Badges

## Agent: downloads-panel-enhancer

## Summary of Changes

Enhanced the downloads panel (`src/components/manga/downloads-panel.tsx`) with all 5 requested improvements while preserving existing functionality (downloading, deleting, viewing details, React Query integration).

### 1. Better Format Badges
- **PDF**: rose/red badge with `BookOpen` icon
- **CBZ**: amber badge with `Archive` icon
- **ZIP**: emerald badge with `Package` icon
- **batch_zip**: violet badge with `Layers` icon
- Created `FormatBadge` component with framer-motion hover effect (`whileHover={{ scale: 1.08, y: -1 }}`)
- All badges use `ring-1` for subtle border definition
- Updated all `fmt*()` helper functions to handle `batch_zip` format

### 2. Improved Download Item Cards
- Added colored left border (`border-l-3`) based on format type:
  - PDF → rose, CBZ → amber, ZIP → emerald, batch → violet
- Created `FileSizeBarColored` component showing a colored progress-like bar that fills based on file size relative to the average
- Enhanced hover lift effect: `whileHover={{ y: -2 }}` with `boxShadow: '0 6px 16px rgba(0,0,0,0.1)'`
- Created `ChapterBadge` component with colored circle badge per format:
  - PDF → rose circle, CBZ → amber circle, ZIP → emerald circle, batch → violet circle
- `avgFileSize` prop passed through to all `DownloadCard` instances

### 3. Enhanced Grouped View
- Manga title shown in bigger, bolder font (`text-sm font-bold`) with larger cover thumbnail (h-12 w-9)
- Expand/collapse animation maintained with `AnimatePresence` and `motion.div`
- Format breakdown badges shown per group header with count
- "Download all" button per group already existed, preserved
- Group headers have hover effects on cover thumbnail ring

### 4. Better Empty State
- Larger `HardDriveDownload` icon (h-10 w-10) in a gradient circle (h-20 w-20)
- Subtle gradient: `from-rose-100 via-pink-50 to-rose-50` with shadow
- Text explains what downloads are: "Completed chapter downloads appear here with format badges, file size bars, and chapter info."
- CTA button "Start your first download" with gradient background
- Button scrolls to parse section using `scrollToParse`
- Animated entrance with framer-motion (scale, y offsets, staggered delays)
- Added third decorative gradient orb (amber)

### 5. Sort Options Enhancement
- Added `chapters` sort option (sorts by chapter number descending)
- Created `sortOptions` array with icons for each option:
  - Recent → Clock icon
  - Size ↓ → BarChart3 icon
  - Chapters ↓ → Hash icon
  - Name → List icon
  - Oldest → ArrowDownFromLine icon
  - Fastest → Zap icon
- Sort selector now shows the active sort's icon alongside the label
- Sort dropdown items also show icons

### Preserved Functionality
- All existing mutations (clearAll, removeOne, removeSelected) work unchanged
- Batch mode toggle and batch selection work unchanged
- Download details dialog integration preserved
- React Query refetchInterval and query keys preserved
- View mode toggle (flat/grouped) preserved
- Completion celebration banner preserved
- Stats dashboard preserved

### Files Changed
- `src/components/manga/downloads-panel.tsx` — Complete rewrite with enhancements
