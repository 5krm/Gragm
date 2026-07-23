'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Pencil, Trash2, Boxes, ExternalLink, Globe } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { adminFetch } from '@/lib/admin/client'
import type { RepoConfigRow } from '@/lib/admin/types'

const COMMON_LANGS = [
  { code: 'all', name: 'All languages' },
  { code: 'ar', name: 'Arabic' },
  { code: 'en', name: 'English' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh', name: 'Chinese' },
  { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' },
  { code: 'ru', name: 'Russian' },
  { code: 'id', name: 'Indonesian' },
  { code: 'tr', name: 'Turkish' },
]

function emptyDraft() {
  return {
    id: null as string | null,
    name: '',
    indexUrl: '',
    language: 'all',
    isActive: true,
  }
}

export default function AdminReposPage() {
  const [repos, setRepos] = useState<RepoConfigRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(emptyDraft())
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: RepoConfigRow[] }>('/api/admin/repos')
    if (res.ok) setRepos(res.data.items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await adminFetch<{ items: RepoConfigRow[] }>('/api/admin/repos')
      if (cancelled) return
      if (res.ok) setRepos(res.data.items)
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

  const openEdit = (r: RepoConfigRow) => {
    setDraft({
      id: r.id,
      name: r.name,
      indexUrl: r.indexUrl,
      language: r.language,
      isActive: r.isActive,
    })
    setOpen(true)
  }

  const save = async () => {
    if (!draft.name.trim() || !draft.indexUrl.trim()) {
      toast({ title: 'Name and index URL are required', variant: 'destructive' })
      return
    }
    setSaving(true)
    const payload = {
      name: draft.name,
      indexUrl: draft.indexUrl,
      language: draft.language,
      isActive: draft.isActive,
    }
    const res = draft.id
      ? await adminFetch(`/api/admin/repos/${draft.id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await adminFetch('/api/admin/repos', { method: 'POST', body: JSON.stringify(payload) })
    setSaving(false)
    if (!res.ok) {
      toast({ title: 'Failed to save repo', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: draft.id ? 'Repo updated' : 'Repo created' })
    setOpen(false)
    load()
  }

  const toggle = async (r: RepoConfigRow) => {
    const res = await adminFetch(`/api/admin/repos/${r.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !r.isActive }),
    })
    if (!res.ok) {
      toast({ title: 'Failed to toggle', description: res.error, variant: 'destructive' })
      return
    }
    load()
  }

  const remove = async (r: RepoConfigRow) => {
    if (!confirm(`Delete repo "${r.name}"?`)) return
    const res = await adminFetch(`/api/admin/repos/${r.id}`, { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed to delete', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Repo deleted' })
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
          <h1 className="text-2xl font-bold tracking-tight">Repos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manga extension repos that power the public site&apos;s source browser.
          </p>
        </div>
        <Button onClick={openCreate} size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> New repo
        </Button>
      </div>

      {repos.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center py-12 text-center">
            <Boxes className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium">No custom repos configured</p>
            <p className="text-xs text-muted-foreground">
              The site falls back to the built-in defaults (Keiyoushi, Yuzono, etc.).
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {repos.map((r) => (
            <Card key={r.id} className={r.isActive ? '' : 'opacity-60'}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{r.name}</h3>
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Globe className="h-3 w-3" /> {r.language}
                    </Badge>
                    {r.isActive ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px]">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        Paused
                      </Badge>
                    )}
                  </div>
                  <a
                    href={r.indexUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 truncate text-xs text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="truncate">{r.indexUrl}</span>
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={r.isActive} onCheckedChange={() => toggle(r)} />
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => openEdit(r)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => remove(r)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit repo' : 'New repo'}</DialogTitle>
            <DialogDescription>
              Point at a Tachiyomi-style <code>index.min.json</code> catalog.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="r-name">Name</Label>
              <Input
                id="r-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Keiyoushi"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-url">Index URL</Label>
              <Input
                id="r-url"
                value={draft.indexUrl}
                onChange={(e) => setDraft({ ...draft, indexUrl: e.target.value })}
                placeholder="https://raw.githubusercontent.com/…/index.min.json"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Language</Label>
              <Select value={draft.language} onValueChange={(v) => setDraft({ ...draft, language: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_LANGS.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="r-active" className="text-sm font-medium">
                Active
              </Label>
              <Switch
                id="r-active"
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
              {draft.id ? 'Save changes' : 'Create repo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
