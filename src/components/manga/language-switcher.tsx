'use client'

import { Check, Languages } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useI18n } from '@/lib/i18n'
import { LANGUAGES } from '@/lib/i18n/translations'
import { useToast } from '@/hooks/use-toast'

/**
 * Compact language switcher for the header.
 * Renders a globe+icon button; opens a dropdown of supported languages.
 * Persists the choice and updates <html lang dir> via the i18n store.
 */
export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n()
  const { toast } = useToast()

  const handleSelect = (code: 'en' | 'ar') => {
    setLang(code)
    const meta = LANGUAGES.find((l) => l.code === code)
    toast({
      title: t('toast.langChanged', { lang: meta?.nativeLabel ?? code }),
    })
  }

  return (
    <TooltipProvider delayDuration={300}>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                data-action="lang-switch"
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full hover:bg-accent transition-colors"
              >
                <Languages className="h-4 w-4" />
                <span className="sr-only">{t('header.language')}</span>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent className="text-xs">
            {t('header.language.tooltip')}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="min-w-[180px]">
          <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
            {t('header.language')}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {LANGUAGES.map((l) => (
            <DropdownMenuItem
              key={l.code}
              onClick={() => handleSelect(l.code)}
              className="gap-2 cursor-pointer"
            >
              <span className="text-base leading-none">{l.flag}</span>
              <span className="font-medium">{l.nativeLabel}</span>
              <span className="text-[10px] text-muted-foreground">· {l.label}</span>
              {lang === l.code && (
                <Check className="ms-auto h-3.5 w-3.5 text-rose-500" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </TooltipProvider>
  )
}
