'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2, Save, RotateCcw, Megaphone, Layout, Code2, Wrench } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { adminFetch } from '@/lib/admin/client'
import { SETTING_KEYS } from '@/lib/admin/types'

type SettingsMap = Record<string, string>

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SettingsMap>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const res = await adminFetch<{ settings: SettingsMap }>('/api/admin/settings')
    if (res.ok) setSettings(res.data.settings)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await adminFetch<{ settings: SettingsMap }>('/api/admin/settings')
      if (cancelled) return
      if (res.ok) setSettings(res.data.settings)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const update = (key: string, value: string) => {
    setSettings((s) => ({ ...s, [key]: value }))
  }

  const save = async () => {
    setSaving(true)
    const res = await adminFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ items: settings }),
    })
    setSaving(false)
    if (!res.ok) {
      toast({ title: 'Failed to save', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Settings saved', description: 'Public site will reflect changes shortly.' })
  }

  const reset = async () => {
    setResetting(true)
    const res = await adminFetch('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'reset' }),
    })
    setResetting(false)
    if (!res.ok) {
      toast({ title: 'Failed to reset', description: res.error, variant: 'destructive' })
      return
    }
    setSettings(res.ok ? (res.data as { settings: SettingsMap }).settings : {})
    toast({ title: 'Settings reset to defaults' })
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Site Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage site name, logo, header, footer, hero, announcement banner and custom scripts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={reset}
            disabled={resetting}
            className="gap-1.5"
          >
            {resetting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Reset to defaults
          </Button>
          <Button size="sm" onClick={save} disabled={saving} className="gap-1.5">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save changes
          </Button>
        </div>
      </div>

      <Tabs defaultValue="branding">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:grid-cols-4">
          <TabsTrigger value="branding" className="gap-1.5 text-xs">
            <Layout className="h-3.5 w-3.5" /> Branding
          </TabsTrigger>
          <TabsTrigger value="layout" className="gap-1.5 text-xs">
            <Wrench className="h-3.5 w-3.5" /> Header & Footer
          </TabsTrigger>
          <TabsTrigger value="hero" className="gap-1.5 text-xs">
            <Megaphone className="h-3.5 w-3.5" /> Hero & Banner
          </TabsTrigger>
          <TabsTrigger value="advanced" className="gap-1.5 text-xs">
            <Code2 className="h-3.5 w-3.5" /> Advanced
          </TabsTrigger>
        </TabsList>

        {/* Branding */}
        <TabsContent value="branding" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Site identity</CardTitle>
              <CardDescription>These appear in the header, footer and browser tab.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="site-name">Site name</Label>
                <Input
                  id="site-name"
                  value={settings[SETTING_KEYS.siteName] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.siteName, e.target.value)}
                  placeholder="MangaGrabber"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tagline">Tagline</Label>
                <Input
                  id="tagline"
                  value={settings[SETTING_KEYS.siteTagline] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.siteTagline, e.target.value)}
                  placeholder="Hybrid Fast Manga Downloader"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="logo">Logo URL (header logo image)</Label>
                <Input
                  id="logo"
                  value={settings[SETTING_KEYS.logoUrl] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.logoUrl, e.target.value)}
                  placeholder="https://…/logo.svg"
                />
                <p className="text-[11px] text-muted-foreground">
                  Leave empty to use the default book icon.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="icon">Icon URL (header badge image)</Label>
                <Input
                  id="icon"
                  value={settings[SETTING_KEYS.iconUrl] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.iconUrl, e.target.value)}
                  placeholder="https://…/icon.svg"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="favicon">Favicon URL</Label>
                <Input
                  id="favicon"
                  value={settings[SETTING_KEYS.faviconUrl] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.faviconUrl, e.target.value)}
                  placeholder="https://…/favicon.ico"
                />
                <p className="text-[11px] text-muted-foreground">
                  Updates the browser tab icon. Use a 32×32 PNG/ICO/SVG.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Header / Footer */}
        <TabsContent value="layout" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Header</CardTitle>
              <CardDescription>
                Custom HTML injected at the top of every page (below the navbar).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea
                rows={4}
                value={settings[SETTING_KEYS.headerHtml] ?? ''}
                onChange={(e) => update(SETTING_KEYS.headerHtml, e.target.value)}
                placeholder="<div class='text-center text-xs py-2 bg-amber-50'>Custom header banner…</div>"
                className="font-mono text-xs"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Footer</CardTitle>
              <CardDescription>
                Custom HTML injected into the footer (above the copyright line).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea
                rows={4}
                value={settings[SETTING_KEYS.footerHtml] ?? ''}
                onChange={(e) => update(SETTING_KEYS.footerHtml, e.target.value)}
                placeholder="<div class='text-center text-xs'>Custom footer links…</div>"
                className="font-mono text-xs"
              />
              <div className="space-y-1.5">
                <Label htmlFor="copyright">Footer copyright text</Label>
                <Input
                  id="copyright"
                  value={settings[SETTING_KEYS.footerCopyright] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.footerCopyright, e.target.value)}
                  placeholder="© 2025 Your Site. All rights reserved."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Hero & Announcement */}
        <TabsContent value="hero" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Homepage hero</CardTitle>
                  <CardDescription>The big title and subtitle on the homepage.</CardDescription>
                </div>
                <Switch
                  checked={settings[SETTING_KEYS.homepageHeroActive] !== 'false'}
                  onCheckedChange={(v) => update(SETTING_KEYS.homepageHeroActive, v ? 'true' : 'false')}
                />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="hero-title">Hero title</Label>
                <Input
                  id="hero-title"
                  value={settings[SETTING_KEYS.homepageHeroTitle] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.homepageHeroTitle, e.target.value)}
                  placeholder="Grab any manga, in any language"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="hero-sub">Hero subtitle</Label>
                <Textarea
                  id="hero-sub"
                  rows={2}
                  value={settings[SETTING_KEYS.homepageHeroSubtitle] ?? ''}
                  onChange={(e) => update(SETTING_KEYS.homepageHeroSubtitle, e.target.value)}
                  placeholder="Paste a URL or search MangaDex. Pick chapters. Get PDFs in seconds."
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Announcement banner</CardTitle>
                  <CardDescription>
                    A dismissible banner shown at the top of every page.
                  </CardDescription>
                </div>
                <Switch
                  checked={settings[SETTING_KEYS.announcementActive] === 'true'}
                  onCheckedChange={(v) => update(SETTING_KEYS.announcementActive, v ? 'true' : 'false')}
                />
              </div>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={2}
                value={settings[SETTING_KEYS.announcement] ?? ''}
                onChange={(e) => update(SETTING_KEYS.announcement, e.target.value)}
                placeholder="🎉 We just added 3 new Arabic manga sites. Try them out!"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Advanced */}
        <TabsContent value="advanced" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Default language</CardTitle>
              <CardDescription>
                The default selected language on the public site&apos;s language picker.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {['all', 'ar', 'en', 'ja', 'ko', 'zh', 'fr', 'es', 'ru'].map((l) => (
                  <Button
                    key={l}
                    variant={settings[SETTING_KEYS.defaultLanguage] === l ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => update(SETTING_KEYS.defaultLanguage, l)}
                    className="text-xs"
                  >
                    {l}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Maintenance mode</CardTitle>
                  <CardDescription>
                    When enabled, visitors see a maintenance notice instead of the downloader.
                  </CardDescription>
                </div>
                <Switch
                  checked={settings[SETTING_KEYS.maintenanceMode] === 'true'}
                  onCheckedChange={(v) => update(SETTING_KEYS.maintenanceMode, v ? 'true' : 'false')}
                />
              </div>
            </CardHeader>
            <CardContent>
              {settings[SETTING_KEYS.maintenanceMode] === 'true' && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                  ⚠️ Maintenance mode is ON — the public site will show a maintenance screen.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Custom &lt;head&gt; script</CardTitle>
              <CardDescription>
                Injected into the &lt;head&gt; of every page (e.g. analytics, verification tags).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={5}
                value={settings[SETTING_KEYS.customHeadScript] ?? ''}
                onChange={(e) => update(SETTING_KEYS.customHeadScript, e.target.value)}
                placeholder="<script>console.log('analytics')</script>"
                className="font-mono text-xs"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Custom body script</CardTitle>
              <CardDescription>
                Injected at the end of &lt;body&gt; on every page (e.g. chat widgets, pixel tracking).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={5}
                value={settings[SETTING_KEYS.customBodyScript] ?? ''}
                onChange={(e) => update(SETTING_KEYS.customBodyScript, e.target.value)}
                placeholder="<script defer src='…'></script>"
                className="font-mono text-xs"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
