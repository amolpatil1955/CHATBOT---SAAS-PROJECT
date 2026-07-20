'use client';

import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Switch,
} from '@chatbot-pro/ui';
import { Check, Loader2, Plus, Trash2, Workflow, X, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type Trigger = 'message.received' | 'conversation.created' | 'conversation.resolved';
type Field = 'message' | 'conversation_title';
type Op = 'contains' | 'not_contains' | 'equals' | 'starts_with' | 'regex' | 'any';
type ActionType = 'add_tag' | 'archive' | 'mark_unread' | 'add_note';

interface Condition {
  field: Field;
  op: Op;
  value: string;
}
interface Action {
  type: ActionType;
  value?: string;
}
interface Automation {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  trigger: Trigger;
  matchType: 'all' | 'any';
  conditions: Condition[];
  actions: Action[];
  runCount: number;
  matchCount: number;
  lastRunAt: string | null;
  createdAt: string;
}
interface RunView {
  id: string;
  status: 'matched' | 'skipped' | 'error';
  trigger: string;
  message: string | null;
  conversationId: string | null;
  createdAt: string;
}

const TRIGGERS: { id: Trigger; label: string }[] = [
  { id: 'message.received', label: 'A customer sends a message' },
  { id: 'conversation.created', label: 'A new conversation starts' },
  { id: 'conversation.resolved', label: 'A conversation is resolved' },
];
const FIELDS: { id: Field; label: string }[] = [
  { id: 'message', label: 'Message text' },
  { id: 'conversation_title', label: 'Conversation title' },
];
const OPS: { id: Op; label: string; needsValue: boolean }[] = [
  { id: 'contains', label: 'contains', needsValue: true },
  { id: 'not_contains', label: 'does not contain', needsValue: true },
  { id: 'equals', label: 'equals', needsValue: true },
  { id: 'starts_with', label: 'starts with', needsValue: true },
  { id: 'regex', label: 'matches regex', needsValue: true },
  { id: 'any', label: 'anything (always)', needsValue: false },
];
const ACTIONS: { id: ActionType; label: string; needsValue: boolean; placeholder?: string }[] = [
  { id: 'add_tag', label: 'Add tag', needsValue: true, placeholder: 'e.g. refund' },
  { id: 'add_note', label: 'Add internal note', needsValue: true, placeholder: 'Note text…' },
  { id: 'archive', label: 'Archive conversation', needsValue: false },
  { id: 'mark_unread', label: 'Flag as unread', needsValue: false },
];

const triggerLabel = (t: Trigger): string => TRIGGERS.find((x) => x.id === t)?.label ?? t;
const actionLabel = (t: ActionType): string => ACTIONS.find((x) => x.id === t)?.label ?? t;

function fmt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const selectClass = 'border-input bg-background h-9 rounded-md border px-2 text-sm';

export function AutomationClient() {
  const [items, setItems] = useState<Automation[] | null>(null);
  const [editing, setEditing] = useState<Automation | 'new' | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/automations', { cache: 'no-store' });
    if (res.ok) setItems(((await res.json()) as { automations: Automation[] }).automations);
    else setItems([]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (a: Automation): Promise<void> => {
    await fetch(`/api/automations/${a.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: !a.enabled }),
    });
    void load();
  };

  const remove = async (a: Automation): Promise<void> => {
    await fetch(`/api/automations/${a.id}`, { method: 'DELETE' });
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          Rules run automatically against live conversations.{' '}
          {items?.filter((i) => i.enabled).length ?? 0} active.
        </p>
        <Button onClick={() => setEditing('new')}>
          <Plus /> New automation
        </Button>
      </div>

      {items === null ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <div className="bg-muted flex size-12 items-center justify-center rounded-full">
            <Workflow className="size-6" />
          </div>
          <div>
            <h3 className="font-semibold">No automations yet</h3>
            <p className="text-muted-foreground mx-auto max-w-sm text-sm">
              Build a rule that reacts to conversations — tag refund requests, escalate angry
              customers, or leave a note for your team.
            </p>
          </div>
          <Button onClick={() => setEditing('new')}>
            <Zap /> Create your first automation
          </Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((a) => (
            <Card key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center gap-2">
                  <button
                    className="truncate text-left text-sm font-semibold hover:underline"
                    onClick={() => setEditing(a)}
                  >
                    {a.name}
                  </button>
                  {a.enabled ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="outline">Paused</Badge>
                  )}
                </div>
                <p className="text-muted-foreground truncate text-xs">
                  When {triggerLabel(a.trigger).toLowerCase()} →{' '}
                  {a.actions.map((x) => actionLabel(x.type)).join(', ') || 'no actions'}
                </p>
                <p className="text-muted-foreground text-xs">
                  {a.matchCount} match{a.matchCount === 1 ? '' : 'es'} of {a.runCount} run
                  {a.runCount === 1 ? '' : 's'}
                  {a.lastRunAt ? ` · last ${fmt(a.lastRunAt)}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={a.enabled} onCheckedChange={() => void toggle(a)} />
                <Button variant="outline" size="sm" onClick={() => setEditing(a)}>
                  Edit
                </Button>
                <Button variant="ghost" size="icon" title="Delete" onClick={() => void remove(a)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {editing ? (
            <AutomationEditor
              key={editing === 'new' ? 'new' : editing.id}
              initial={editing === 'new' ? null : editing}
              onSaved={() => {
                void load();
                setEditing(null);
              }}
              onClose={() => setEditing(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function AutomationEditor({
  initial,
  onSaved,
  onClose,
}: {
  initial: Automation | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [trigger, setTrigger] = useState<Trigger>(initial?.trigger ?? 'message.received');
  const [matchType, setMatchType] = useState<'all' | 'any'>(initial?.matchType ?? 'all');
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [conditions, setConditions] = useState<Condition[]>(
    initial?.conditions ?? [{ field: 'message', op: 'contains', value: '' }],
  );
  const [actions, setActions] = useState<Action[]>(
    initial?.actions ?? [{ type: 'add_tag', value: '' }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [runs, setRuns] = useState<RunView[]>([]);
  const [sample, setSample] = useState('');
  const [testResult, setTestResult] = useState<{ matched: boolean; wouldRun: string[] } | null>(
    null,
  );
  const [testing, setTesting] = useState(false);

  const loadRuns = useCallback(async () => {
    if (!initial) return;
    const res = await fetch(`/api/automations/${initial.id}`, { cache: 'no-store' });
    if (res.ok) setRuns(((await res.json()) as { runs: RunView[] }).runs);
  }, [initial]);
  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const setCond = (i: number, patch: Partial<Condition>): void =>
    setConditions((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const setAct = (i: number, patch: Partial<Action>): void =>
    setActions((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));

  const save = async (): Promise<void> => {
    setSaving(true);
    setError(null);
    const payload = { name, description, trigger, matchType, enabled, conditions, actions };
    const res = await fetch(initial ? `/api/automations/${initial.id}` : '/api/automations', {
      method: initial ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.ok) onSaved();
    else setError(d.error ?? 'Failed to save.');
    setSaving(false);
  };

  const runTest = async (): Promise<void> => {
    if (!initial) return;
    setTesting(true);
    const res = await fetch(`/api/automations/${initial.id}/test`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: sample }),
    });
    if (res.ok) setTestResult((await res.json()) as { matched: boolean; wouldRun: string[] });
    setTesting(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <SheetHeader className="px-0">
        <SheetTitle>{initial ? 'Edit automation' : 'New automation'}</SheetTitle>
        <SheetDescription>Run actions on conversations when your rule matches.</SheetDescription>
      </SheetHeader>

      <div className="grid gap-1.5">
        <Label>Name</Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Escalate refund requests"
        />
      </div>
      <div className="grid gap-1.5">
        <Label>Description (optional)</Label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does this rule do?"
        />
      </div>

      <div className="grid gap-1.5">
        <Label>Trigger — run this when…</Label>
        <select
          className={selectClass}
          value={trigger}
          onChange={(e) => setTrigger(e.target.value as Trigger)}
        >
          {TRIGGERS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Conditions */}
      <div className="flex flex-col gap-2 rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <Label>Conditions</Label>
          <div className="flex items-center gap-1 text-xs">
            <span className="text-muted-foreground">match</span>
            <select
              className="border-input bg-background h-7 rounded border px-1 text-xs"
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as 'all' | 'any')}
            >
              <option value="all">all</option>
              <option value="any">any</option>
            </select>
          </div>
        </div>
        {conditions.map((c, i) => {
          const op = OPS.find((o) => o.id === c.op);
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                className={selectClass}
                value={c.field}
                onChange={(e) => setCond(i, { field: e.target.value as Field })}
              >
                {FIELDS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <select
                className={selectClass}
                value={c.op}
                onChange={(e) => setCond(i, { op: e.target.value as Op })}
              >
                {OPS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              {op?.needsValue ? (
                <Input
                  className="h-9 flex-1"
                  value={c.value}
                  onChange={(e) => setCond(i, { value: e.target.value })}
                  placeholder="value"
                />
              ) : null}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setConditions((p) => p.filter((_, idx) => idx !== i))}
              >
                <X className="size-4" />
              </Button>
            </div>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() =>
            setConditions((p) => [...p, { field: 'message', op: 'contains', value: '' }])
          }
        >
          <Plus className="size-3" /> Add condition
        </Button>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 rounded-lg border p-3">
        <Label>Actions — then…</Label>
        {actions.map((a, i) => {
          const def = ACTIONS.find((x) => x.id === a.type);
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                className={selectClass}
                value={a.type}
                onChange={(e) => setAct(i, { type: e.target.value as ActionType })}
              >
                {ACTIONS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
              {def?.needsValue ? (
                <Input
                  className="h-9 flex-1"
                  value={a.value ?? ''}
                  onChange={(e) => setAct(i, { value: e.target.value })}
                  placeholder={def.placeholder}
                />
              ) : null}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setActions((p) => p.filter((_, idx) => idx !== i))}
              >
                <X className="size-4" />
              </Button>
            </div>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setActions((p) => [...p, { type: 'add_tag', value: '' }])}
        >
          <Plus className="size-3" /> Add action
        </Button>
      </div>

      <div className="flex items-center justify-between rounded-lg border p-3">
        <span className="text-sm">Enabled</span>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

      <div className="flex items-center gap-2">
        <Button onClick={() => void save()} disabled={saving || !name}>
          {saving ? <Loader2 className="animate-spin" /> : <Check />}{' '}
          {initial ? 'Save changes' : 'Create automation'}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>

      {/* Test + run history (existing automations only) */}
      {initial ? (
        <>
          <div className="flex flex-col gap-2 rounded-lg border p-3">
            <Label>Test against a sample message</Label>
            <div className="flex gap-2">
              <Input
                value={sample}
                onChange={(e) => setSample(e.target.value)}
                placeholder="I want a refund for my order"
              />
              <Button variant="outline" onClick={() => void runTest()} disabled={testing}>
                {testing ? <Loader2 className="animate-spin" /> : <Zap />} Test
              </Button>
            </div>
            {testResult ? (
              <p
                className={`text-sm ${testResult.matched ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}
              >
                {testResult.matched
                  ? `✓ Would match → ${testResult.wouldRun.join(', ') || 'no actions'}`
                  : '✗ Would not match this message.'}
              </p>
            ) : null}
            <p className="text-muted-foreground text-xs">
              Testing never changes real conversations.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold">Run history</h4>
            {runs.length === 0 ? (
              <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-xs">
                No runs yet. When this rule matches a live conversation it will appear here.
              </p>
            ) : (
              <ScrollArea className="max-h-60 rounded-lg border">
                <ul className="divide-y">
                  {runs.map((r) => (
                    <li key={r.id} className="flex items-start gap-2 p-3 text-xs">
                      {r.status === 'matched' ? (
                        <Check className="mt-0.5 size-3.5 text-emerald-500" />
                      ) : r.status === 'error' ? (
                        <X className="mt-0.5 size-3.5 text-red-500" />
                      ) : (
                        <span className="bg-muted-foreground/40 mt-1 block size-2 rounded-full" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{r.message ?? r.status}</p>
                        <p className="text-muted-foreground">{fmt(r.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
