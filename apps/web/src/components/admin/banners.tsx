"use client";

import { adminBannerSchema, type BannerDto } from "@stakeclone/shared";
import { Alert, Badge, Button, Card, CardHeader, cx, EmptyState, Field, Input, PageHeader, Select, Skeleton } from "@stakeclone/ui";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useToast } from "@/providers/toast";
import { ACCENTS } from "../home/banners";
import { ConfirmButton } from "./common";

type Draft = Omit<BannerDto, "id" | "sortOrder"> & { sortOrder: string };
const EMPTY: Draft = { title: "", subtitle: "", ctaLabel: "Play now", ctaHref: "/casino", accent: "emerald", active: true, sortOrder: "100" };
const ACCENT_OPTIONS = ["emerald", "teal", "lime", "cyan"] as const;

function toDraft(b: BannerDto): Draft {
  return { title: b.title, subtitle: b.subtitle, ctaLabel: b.ctaLabel, ctaHref: b.ctaHref, accent: b.accent, active: b.active, sortOrder: String(b.sortOrder) };
}

function BannerEditor({ initial, id, onSaved, onCancel }: { initial: Draft; id: string | null; onSaved: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = adminBannerSchema.safeParse({ ...d, sortOrder: Number(d.sortOrder) });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api(id ? `/v1/admin/banners/${id}` : "/v1/admin/banners", { method: id ? "PUT" : "POST", body: parsed.data });
      toast({ tone: "success", title: id ? "Promotion updated" : "Promotion created" });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      toast({ tone: "error", title: "Couldn't save promotion", body: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader title={id ? "Edit promotion" : "New promotion"} description="Shown in the home page carousel while active. Links must be internal paths." />
      <form onSubmit={submit} className="grid gap-5 p-5 lg:grid-cols-2" noValidate>
        <div className="flex flex-col gap-3">
          <Field label="Title" htmlFor="b-title" error={errors.title}>
            <Input id="b-title" value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={80} />
          </Field>
          <Field label="Subtitle" htmlFor="b-sub" error={errors.subtitle}>
            <Input id="b-sub" value={d.subtitle} onChange={(e) => set("subtitle", e.target.value)} maxLength={200} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Button label" htmlFor="b-cta" error={errors.ctaLabel}>
              <Input id="b-cta" value={d.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} maxLength={30} />
            </Field>
            <Field label="Button link" htmlFor="b-href" error={errors.ctaHref}>
              <Input id="b-href" value={d.ctaHref} onChange={(e) => set("ctaHref", e.target.value)} placeholder="/casino/dice" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Accent" htmlFor="b-accent">
              <Select id="b-accent" value={d.accent} onChange={(e) => set("accent", e.target.value)}>
                {ACCENT_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Order" htmlFor="b-order" error={errors.sortOrder}>
              <Input id="b-order" inputMode="numeric" value={d.sortOrder} onChange={(e) => set("sortOrder", e.target.value.replace(/\D/g, ""))} />
            </Field>
            <label className="mt-6 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={d.active} onChange={(e) => set("active", e.target.checked)} className="size-4 accent-emerald-500" />
              Active
            </label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={busy}>
              {id ? "Save changes" : "Create promotion"}
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Preview</p>
          <div className={cx("flex min-h-40 flex-col justify-center gap-2 rounded-2xl border border-line bg-gradient-to-r p-6", ACCENTS[d.accent] ?? ACCENTS.emerald)}>
            <p className="text-xl font-extrabold">{d.title || "Promotion title"}</p>
            <p className="text-sm text-fg-muted">{d.subtitle || "A short line about the promotion."}</p>
            <span className="self-start rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink">{d.ctaLabel || "Button"}</span>
          </div>
        </div>
      </form>
    </Card>
  );
}

export function AdminBanners() {
  const toast = useToast();
  const { data, error, reload } = useApi<BannerDto[]>("/v1/admin/banners");
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function remove(b: BannerDto) {
    setDeleting(b.id);
    try {
      await api(`/v1/admin/banners/${b.id}`, { method: "DELETE" });
      toast({ tone: "success", title: "Promotion deleted" });
      if (editing?.id === b.id) setEditing(null);
      await reload();
    } catch (err) {
      toast({ tone: "error", title: "Couldn't delete promotion", body: errorMessage(err) });
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Promotions"
        description="Home page banners. Promotions are informational only: no deposit bonuses or real-money offers."
        action={
          editing ? null : (
            <Button size="sm" onClick={() => setEditing({ id: null, draft: EMPTY })}>
              New promotion
            </Button>
          )
        }
      />
      {editing ? (
        <BannerEditor
          key={editing.id ?? "new"}
          id={editing.id}
          initial={editing.draft}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
      {error ? <Alert tone="danger">{error.message}</Alert> : null}
      <Card className="overflow-hidden">
        {!data ? (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : data.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No promotions yet" />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cx("size-10 shrink-0 rounded-lg bg-gradient-to-br", ACCENTS[b.accent] ?? ACCENTS.emerald)} aria-hidden />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold">
                      {b.title} {b.active ? <Badge tone="brand">active</Badge> : <Badge>hidden</Badge>}
                    </p>
                    <p className="truncate text-xs text-fg-subtle">
                      #{b.sortOrder} · {b.subtitle} · → {b.ctaHref}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditing({ id: b.id, draft: toDraft(b) })}>
                    Edit
                  </Button>
                  <ConfirmButton confirmLabel="Confirm delete" onConfirm={() => void remove(b)} loading={deleting === b.id} disabled={deleting !== null}>
                    Delete
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
