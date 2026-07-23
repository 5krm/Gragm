'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Pencil, Trash2, Plug, CheckCircle2, XCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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
import type { AdProviderRow } from '@/lib/admin/types'

const PROVIDER_TYPES = [
  { value: 'adsense', label: 'Google AdSense' },
  { value: 'adsterra', label: 'Adsterra' },
  { value: 'propellerads', label: 'PropellerAds' },
  { value: 'medianet', label: 'Media.net' },
  { value: 'custom', label: 'Custom / Other' },
]

function emptyDraft() {
  return {
    id: null as string | null,
    name: '',
    type: 'custom',
    scriptUrl: '',
    headScript: '',
    clientId: '',
    isActive: true,
  }
}

export default function AdminAdProvidersPage() {
  const [providers, setProviders] = useState<AdProviderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(emptyDraft())
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdProviderRow[] }>('/api/admin/ad-providers')
    if (res.ok) setProviders(res.data.items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await adminFetch<{ items: AdProviderRow[] }>('/api/admin/ad-providers')
      if (cancelled) return
      if (res.ok) setProviders(res.data.items)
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

  const openEdit = (p: AdProviderRow) => {
    setDraft({
      id: p.id,
      name: p.name,
      type: p.type,
      scriptUrl: p.scriptUrl ?? '',
      headScript: p.headScript ?? '',
      clientId: p.clientId ?? '',
      isActive: p.isActive,
    })
    setOpen(true)
  }

  const save = async () => {
    if (!draft.name.trim()) {
      toast({ title: 'Name is required', variant: 'destructive' })
      return
    }
    setSaving(true)
    const payload = {
      name: draft.name,
      type: draft.type,
      scriptUrl: draft.scriptUrl || null,
      headScript: draft.headScript || null,
      clientId: draft.clientId || null,
      isActive: draft.isActive,
    }
    const res = draft.id
      ? await adminFetch(`/api/admin/ad-providers/${draft.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/api/admin/ad-providers', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    setSaving(false)
    if (!res.ok) {
      toast({ title: 'Failed to save provider', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: draft.id ? 'Provider updated' : 'Provider created' })
    setOpen(false)
    load()
  }

  const toggle = async (p: AdProviderRow) => {
    const res = await adminFetch(`/api/admin/ad-providers/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !p.isActive }),
    })
    if (!res.ok) {
      toast({ title: 'Failed to toggle', description: res.error, variant: 'destructive' })
      return
    }
    load()
  }

  const remove = async (p: AdProviderRow) => {
    if (!confirm(`Delete provider "${p.name}"? Ads linked to it will be unlinked.`)) return
    const res = await adminFetch(`/api/admin/ad-providers/${p.id}`, { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed to delete', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Provider deleted' })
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
          <h1 className="text-2xl font-bold tracking-tight">Ad Providers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect ad networks. The scripts you add here are loaded on every page.
          </p>
        </div>
        <Button onClick={openCreate} size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> New provider
        </Button>
      </div>

      {providers.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center py-12 text-center">
            <Plug className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium">No providers configured</p>
            <p className="text-xs text-muted-foreground">
              Add AdSense, Adsterra, PropellerAds, Media.net or a custom network.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {providers.map((p) => {
            const typeLabel = PROVIDER_TYPES.find((t) => t.value === p.type)?.label ?? p.type
            return (
              <Card key={p.id} className={p.isActive ? '' : 'opacity-60'}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold">{p.name}</h3>
                        {p.isActive ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </div>
                      <Badge variant="outline" className="mt-1 text-[10px]">
                        {typeLabel}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={p.isActive} onCheckedChange={() => toggle(p)} />
                      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => remove(p)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] text-muted-foreground">
                    {p.clientId && (
                      <div>
                        <span className="font-medium">Client ID:</span>{' '}
                        <code className="rounded bg-muted px-1 py-0.5">{p.clientId}</code>
                      </div>
                    )}
                    {p.scriptUrl && (
                      <div className="truncate">
                        <span className="font-medium">Script:</span> {p.scriptUrl}
                      </div>
                    )}
                    {p.headScript && (
                      <div>
                        <span className="font-medium">Head script:</span> {p.headScript.length} chars
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit provider' : 'New provider'}</DialogTitle>
            <DialogDescription>
              Configure the ad network&apos;s script and credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-name">Name</Label>
                <Input
                  id="p-name"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="AdSense (main)"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={draft.type} onValueChange={(v) => setDraft({ ...draft, type: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDER_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-client">Client / Publisher ID</Label>
              <Input
                id="p-client"
                value={draft.clientId}
                onChange={(e) => setDraft({ ...draft, clientId: e.target.value })}
                placeholder="ca-pub-1234567890123456"
              />
              <p className="text-[11px] text-muted-foreground">
                For AdSense: <code>ca-pub-XXXXXXXXXXXXXXXX</code>. For others: your publisher key.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-script">Script URL (optional)</Label>
              <Input
                id="p-script"
                value={draft.scriptUrl}
                onChange={(e) => setDraft({ ...draft, scriptUrl: e.target.value })}
                placeholder="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"
              />
              <p className="text-[11px] text-muted-foreground">
                Loaded as <code>&lt;script src=…&gt;</code> in the page head.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-head">Inline head script (optional)</Label>
              <Textarea
                id="p-head"
                rows={4}
                value={draft.headScript}
                onChange={(e) => setDraft({ ...draft, headScript: e.target.value })}
                placeholder="<script>/* init code */</script>"
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Injected verbatim into the &lt;head&gt;. Useful for Adsterra / PropellerAds.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="p-active" className="text-sm font-medium">
                Active
              </Label>
              <Switch
                id="p-active"
                checked={draft.isActive}
                onCheckedChange={(v) => setDraft({ ...draft, isActive: v })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {draft.id ? 'Save changes' : 'Create provider'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
