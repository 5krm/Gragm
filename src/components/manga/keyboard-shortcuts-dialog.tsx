'use client'

import {
  Keyboard,
  Zap,
  Download,
  Sun,
  Moon,
  XCircle,
  ListChecks,
  ArrowRight,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { EASE_OUT } from '@/lib/motion'

interface KeyboardShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const SHORTCUTS = [
  {
    keys: ['Ctrl', 'Enter'],
    label: 'Parse URL',
    description: 'Start parsing the manga URL from the input field',
    icon: Zap,
    color: 'text-rose-500 dark:text-rose-400',
  },
  {
    keys: ['Ctrl', 'D'],
    label: 'Start download',
    description: 'Begin downloading selected chapters as PDF/CBZ/ZIP',
    icon: Download,
    color: 'text-emerald-500 dark:text-emerald-400',
  },
  {
    keys: ['Ctrl', 'Shift', 'L'],
    label: 'Toggle theme',
    description: 'Switch between light and dark mode',
    icon: Sun,
    color: 'text-amber-500 dark:text-amber-400',
  },
  {
    keys: ['Esc'],
    label: 'Clear input',
    description: 'Clear the URL input field when it is focused',
    icon: XCircle,
    color: 'text-violet-500 dark:text-violet-400',
  },
  {
    keys: ['Shift', 'Click'],
    label: 'Select range',
    description: 'Click a chapter while holding Shift to select a range',
    icon: ListChecks,
    color: 'text-pink-500 dark:text-pink-400',
  },
]

const KBD_CLASS = 'rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-border/30 text-foreground'

export function KeyboardShortcutsDialog({ open, onOpenChange }: KeyboardShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[480px] border-border/50 bg-card"
        aria-label="Keyboard shortcuts reference"
      >
        <AnimatePresence mode="wait">
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
            >
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <Keyboard className="h-5 w-5 text-rose-500 dark:text-rose-400" />
                  Keyboard Shortcuts
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Use these shortcuts to speed up your workflow in MangaGrabber.
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SHORTCUTS.map((shortcut, i) => {
                  const Icon = shortcut.icon
                  return (
                    <motion.div
                      key={shortcut.label}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.04 * i }}
                      className="group rounded-lg border border-border/40 bg-background/50 p-3 hover:border-border hover:bg-card transition-all"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <Icon className={`h-4 w-4 ${shortcut.color}`} />
                        <span className="text-sm font-semibold text-foreground">{shortcut.label}</span>
                      </div>
                      <div className="flex items-center gap-1 mb-1">
                        {shortcut.keys.map((key, ki) => (
                          <span key={ki} className="flex items-center gap-1">
                            <kbd className={KBD_CLASS}>{key}</kbd>
                            {ki < shortcut.keys.length - 1 && (
                              <span className="text-muted-foreground text-[10px]">
                                <ArrowRight className="h-2.5 w-2.5 inline" />
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">{shortcut.description}</p>
                    </motion.div>
                  )
                })}
              </div>

              <DialogFooter className="mt-5">
                <DialogClose asChild>
                  <Button
                    variant="default"
                    className="bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600 text-white gap-1.5"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                    Got it
                  </Button>
                </DialogClose>
              </DialogFooter>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}
