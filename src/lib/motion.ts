/**
 * Shared framer-motion variants + helpers for MangaGrabber.
 *
 * Design principles:
 *  - Subtle: durations 0.2–0.4s, offsets 8–16px, gentle easing.
 *  - All variants are picked up by MotionConfig(reducedMotion='user') so users
 *    with prefers-reduced-motion get opacity-only / no-motion animations.
 *  - Palette stays within rose/pink/emerald/amber/violet — no visual changes
 *    here, only motion.
 */
import type { Variants, Transition } from 'framer-motion'

/** Gentle ease-out curve used across the app. */
export const EASE_OUT: Transition['ease'] = [0.22, 1, 0.36, 1]

/** Fade + rise. The workhorse entrance. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: EASE_OUT },
  },
}

/** Fade + slide in from the left. Used for list items. */
export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: -10 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: EASE_OUT },
  },
}

/** Fade + slide in from the top. Used for log feed entries. */
export const slideInTop: Variants = {
  hidden: { opacity: 0, y: -8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT },
  },
}

/** Plain fade. Used for success/empty state transitions. */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3, ease: 'easeOut' } },
}

/** Soft scale-in. Used for badges and inline pills. */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.22, ease: EASE_OUT },
  },
}

/**
 * Parent container that staggers its children's `visible` animation.
 * `staggerChildren` is intentionally small so lists feel snappy not slow.
 */
export const staggerContainer = (stagger = 0.05, delayChildren = 0.02): Variants => ({
  hidden: {},
  visible: {
    transition: { staggerChildren: stagger, delayChildren },
  },
})

/**
 * Variants for items that live inside a `staggerContainer` parent.
 * Each item fades up subtly when it becomes visible.
 */
export const staggerItem: Variants = fadeUp

/** Common hover/tap for interactive list rows — gentle lift, no shadow change. */
export const hoverLift = {
  whileHover: { y: -2, transition: { duration: 0.18, ease: EASE_OUT } },
  whileTap: { y: 0, transition: { duration: 0.1 } },
}

/** Hover/tap scale for buttons (1.02–1.05 / 0.97–0.99 range). */
export const buttonHover = {
  whileHover: { scale: 1.03, transition: { duration: 0.18, ease: EASE_OUT } },
  whileTap: { scale: 0.97, transition: { duration: 0.1 } },
}
