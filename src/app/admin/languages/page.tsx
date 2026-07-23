'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Pencil, Trash2, Languages } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { useToast } from '@/hooks/use-toast'
import { adminFetch } from '@/lib/admin/client'
import type { LanguageConfigRow } from '@/lib/admin/types'

function emptyDraft() {
  return {
    id: null as string | null,
    code: '',
    name: '',
    flag: '',
    isActive: true,
  }
}

export default function AdminLanguagesPage() {
  const [langs, setLangs] = useState<LanguageConfigRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(emptyDraft())
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: LanguageConfigRow[] }>('/api/admin/languages')
    if (res.ok) setLangs(res.data.items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await adminFetch<{ items: LanguageConfigRow[] }>('/api/admin/languages')
      if (cancelled) return
      if (res.ok) setLangs(res.data.items)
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

  const openEdit = (l: LanguageConfigRow) => {
    setDraft({
      id: l.id,
      code: l.code,
      name: l.name,
      flag: l.flag ?? '',
      isActive: l.isActive,
    })
    setOpen(true)
  }

  const save = async () => {
    if (!draft.code.trim() || !draft.name.trim()) {
      toast({ title: 'Code and name are required', variant: 'destructive' })
      return
    }
    setSaving(true)
    const payload = {
      code: draft.code.toLowerCase(),
      name: draft.name,
      flag: draft.flag || null,
      isActive: draft.isActive,
    }
    const res = draft.id
      ? await adminFetch(`/api/admin/languages/${draft.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/api/admin/languages', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    setSaving(false)
    if (!res.ok) {
      toast({ title: 'Failed to save language', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: draft.id ? 'Language updated' : 'Language created' })
    setOpen(false)
    load()
  }

  const toggle = async (l: LanguageConfigRow) => {
    const res = await adminFetch(`/api/admin/languages/${l.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !l.isActive }),
    })
    if (!res.ok) {
      toast({ title: 'Failed to toggle', description: res.error, variant: 'destructive' })
      return
    }
    load()
  }

  const remove = async (l: LanguageConfigRow) => {
    if (!confirm(`Delete language "${l.name}" (${l.code})?`)) return
    const res = await adminFetch(`/api/admin/languages/${l.id}`, { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed to delete', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Language deleted' })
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
          <h1 className="text-2xl font-bold tracking-tight">Languages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Languages shown in the public site&apos;s language picker.
          </p>
        </div>
        <Button onClick={openCreate} size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> New language
        </Button>
      </div>

      {langs.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center py-12 text-center">
            <Languages className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium">No languages configured</p>
            <p className="text-xs text-muted-foreground">
              The site will show the default set of languages.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Flag</th>
                  <th className="px-4 py-2.5 font-medium">Code</th>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {langs.map((l) => (
                  <tr key={l.id} className={l.isActive ? '' : 'opacity-60'}>
                    <td className="px-4 py-2.5 text-xl">{l.flag || '🌐'}</td>
                    <td className="px-4 py-2.5">
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{l.code}</code>
                    </td>
                    <td className="px-4 py-2.5 font-medium">{l.name}</td>
                    <td className="px-4 py-2.5">
                      {l.isActive ? (
                        <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px]">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          Paused
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        <Switch checked={l.isActive} onCheckedChange={() => toggle(l)} />
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => openEdit(l)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => remove(l)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit language' : 'New language'}</DialogTitle>
            <DialogDescription>
              Languages appear in the public site&apos;s language picker.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="l-code">Code (ISO 639-1)</Label>
                <Input
                  id="l-code"
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                  placeholder="ar"
                  maxLength={10}
                />
                <p className="text-[11px] text-muted-foreground">e.g. ar, en, ja, ko, zh, fr</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="l-flag">Flag emoji (optional)</Label>
                <Input
                  id="l-flag"
                  value={draft.flag}
                  onChange={(e) => setDraft({ ...draft, flag: e.target.value })}
                  placeholder="🇸🇦"
                  maxLength={4}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-name">Display name</Label>
              <Input
                id="l-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Arabic"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="l-active" className="text-sm font-medium">
                Active
              </Label>
              <Switch
                id="l-active"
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
              {draft.id ? 'Save changes' : 'Create language'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
