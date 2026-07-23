'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Pencil, Trash2, Megaphone, Eye, MousePointerClick } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { adminFetch } from '@/lib/admin/client'
import type { AdRow, AdProviderRow } from '@/lib/admin/types'

const PLACEMENTS = [
  { value: 'header', label: 'Header (top of every page)' },
  { value: 'footer', label: 'Footer (bottom of every page)' },
  { value: 'home-top', label: 'Home top (above hero)' },
  { value: 'home-bottom', label: 'Home bottom (below content)' },
  { value: 'sidebar', label: 'Sidebar' },
  { value: 'inline', label: 'Inline (between sections)' },
  { value: 'popup', label: 'Popup / overlay' },
]

function emptyDraft() {
  return {
    id: null as string | null,
    name: '',
    content: '',
    placement: 'home-top',
    position: 0,
    providerId: '' as string,
    isActive: true,
    startsAt: '',
    endsAt: '',
  }
}

export default function AdminAdsPage() {
  const [ads, setAds] = useState<AdRow[]>([])
  const [providers, setProviders] = useState<AdProviderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(emptyDraft())
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([
      adminFetch<{ items: AdRow[] }>('/api/admin/ads'),
      adminFetch<{ items: AdProviderRow[] }>('/api/admin/ad-providers'),
    ])
    if (a.ok) setAds(a.data.items)
    if (p.ok) setProviders(p.data.items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [a, p] = await Promise.all([
        adminFetch<{ items: AdRow[] }>('/api/admin/ads'),
        adminFetch<{ items: AdProviderRow[] }>('/api/admin/ad-providers'),
      ])
      if (cancelled) return
      if (a.ok) setAds(a.data.items)
      if (p.ok) setProviders(p.data.items)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const openCreate = () => {
    setDraft(emptyDraft())
    setOpen(true)
  }

  const openEdit = (ad: AdRow) => {
    setDraft({
      id: ad.id,
      name: ad.name,
      content: ad.content,
      placement: ad.placement,
      position: ad.position,
      providerId: ad.providerId ?? '',
      isActive: ad.isActive,
      startsAt: ad.startsAt ? ad.startsAt.slice(0, 16) : '',
      endsAt: ad.endsAt ? ad.endsAt.slice(0, 16) : '',
    })
    setOpen(true)
  }

  const save = async () => {
    if (!draft.name.trim() || !draft.content.trim()) {
      toast({ title: 'Name and content are required', variant: 'destructive' })
      return
    }
    setSaving(true)
    const payload: Record<string, unknown> = {
      name: draft.name,
      content: draft.content,
      placement: draft.placement,
      position: Number(draft.position) || 0,
      providerId: draft.providerId || null,
      isActive: draft.isActive,
      startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
    }
    const res = draft.id
      ? await adminFetch(`/api/admin/ads/${draft.id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await adminFetch('/api/admin/ads', { method: 'POST', body: JSON.stringify(payload) })
    setSaving(false)
    if (!res.ok) {
      toast({ title: 'Failed to save ad', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: draft.id ? 'Ad updated' : 'Ad created' })
    setOpen(false)
    load()
  }

  const toggle = async (ad: AdRow) => {
    const res = await adminFetch(`/api/admin/ads/${ad.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !ad.isActive }),
    })
    if (!res.ok) {
      toast({ title: 'Failed to toggle', description: res.error, variant: 'destructive' })
      return
    }
    load()
  }

  const remove = async (ad: AdRow) => {
    if (!confirm(`Delete ad "${ad.name}"? This cannot be undone.`)) return
    const res = await adminFetch(`/api/admin/ads/${ad.id}`, { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed to delete', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Ad deleted' })
    load()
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
          <h1 className="text-2xl font-bold tracking-tight">Ads</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create ad units and place them anywhere on the public site.
          </p>
        </div>
        <Button onClick={openCreate} size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> New ad
        </Button>
      </div>

      {ads.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center py-12 text-center">
            <Megaphone className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium">No ads yet</p>
            <p className="text-xs text-muted-foreground">Click “New ad” to create your first ad unit.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {ads.map((ad) => (
            <Card key={ad.id} className={ad.isActive ? '' : 'opacity-60'}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{ad.name}</h3>
                    <Badge variant="outline" className="text-[10px]">
                      {ad.placement}
                    </Badge>
                    {ad.providerName && (
                      <Badge variant="secondary" className="text-[10px]">
                        {ad.providerName}
                      </Badge>
                    )}
                    {ad.isActive ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px]">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        Paused
                      </Badge>
                    )}
                  </div>
                  <pre className="mt-2 max-h-24 overflow-auto rounded bg-muted p-2 font-mono text-[11px] leading-relaxed">
                    {ad.content.slice(0, 400)}
                    {ad.content.length > 400 ? '…' : ''}
                  </pre>
                  <div className="mt-2 flex items-center gap-4 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" /> {ad.impressions.toLocaleString()} impressions
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MousePointerClick className="h-3 w-3" /> {ad.clicks.toLocaleString()} clicks
                    </span>
                    <span>Position: {ad.position}</span>
                    {(ad.startsAt || ad.endsAt) && (
                      <span>
                        Schedule: {ad.startsAt ? new Date(ad.startsAt).toLocaleDateString() : '∞'} →{' '}
                        {ad.endsAt ? new Date(ad.endsAt).toLocaleDateString() : '∞'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={ad.isActive} onCheckedChange={() => toggle(ad)} />
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => openEdit(ad)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => remove(ad)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit ad' : 'New ad'}</DialogTitle>
            <DialogDescription>
              Configure the ad content, placement and schedule.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ad-name">Name</Label>
                <Input
                  id="ad-name"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Home top banner"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Placement</Label>
                <Select value={draft.placement} onValueChange={(v) => setDraft({ ...draft, placement: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLACEMENTS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Provider (optional)</Label>
                <Select
                  value={draft.providerId || '__none__'}
                  onValueChange={(v) => setDraft({ ...draft, providerId: v === '__none__' ? '' : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None (custom HTML)</SelectItem>
                    {providers
                      .filter((p) => p.isActive)
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ad-pos">Position (sort order)</Label>
                <Input
                  id="ad-pos"
                  type="number"
                  value={draft.position}
                  onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ad-active">Active</Label>
                <div className="flex h-9 items-center">
                  <Switch
                    id="ad-active"
                    checked={draft.isActive}
                    onCheckedChange={(v) => setDraft({ ...draft, isActive: v })}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ad-content">Content (HTML / JS)</Label>
              <Textarea
                id="ad-content"
                rows={6}
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                placeholder="<ins class='adsbygoogle' …></ins><script>(adsbygoogle = window.adsbygoogle || []).push({})</script>"
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Inline HTML, &lt;script&gt; tags, and ad-network snippets are all supported.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ad-start">Starts at (optional)</Label>
                <Input
                  id="ad-start"
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ad-end">Ends at (optional)</Label>
                <Input
                  id="ad-end"
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {draft.id ? 'Save changes' : 'Create ad'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
