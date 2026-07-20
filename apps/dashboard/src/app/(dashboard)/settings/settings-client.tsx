'use client';

import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@chatbot-pro/ui';
import { Check, Copy, Loader2, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type Role = 'OWNER' | 'ADMIN' | 'MEMBER';

interface Member {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  lastLoginAt: string | null;
  hasPassword: boolean;
}
interface Provider {
  id: string;
  label: string;
  configured: boolean;
  primary: boolean;
}
interface Prefs {
  defaultModel: string;
  notifications: {
    emailOnNewConversation: boolean;
    emailOnFailedIngestion: boolean;
    weeklyDigest: boolean;
  };
  branding: { primaryColor: string; accentColor: string; logoUrl: string | null };
}
interface Settings {
  profile: { id: string; email: string; name: string | null; role: Role };
  workspace: {
    organizationId: string;
    name: string;
    slug: string;
    plan: string;
    storeName: string;
    storeDomain: string;
    storeEmail: string | null;
  };
  prefs: Prefs;
  providers: Provider[];
  members: Member[];
  roles: { role: Role; permissions: string[] }[];
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-5 p-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      {children}
    </Card>
  );
}

function Saved({ show }: { show: boolean }) {
  return show ? (
    <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
      <Check className="size-3.5" /> Saved
    </span>
  ) : null;
}

export function SettingsClient() {
  const [data, setData] = useState<Settings | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    if (res.ok) setData((await res.json()) as Settings);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const patch = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) setData((await res.json()) as Settings);
  }, []);

  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <Tabs defaultValue="profile" className="flex flex-col gap-6">
      <TabsList className="flex-wrap">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="workspace">Workspace</TabsTrigger>
        <TabsTrigger value="providers">AI Providers</TabsTrigger>
        <TabsTrigger value="members">Members</TabsTrigger>
        <TabsTrigger value="apikeys">API Keys</TabsTrigger>
        <TabsTrigger value="branding">Branding</TabsTrigger>
        <TabsTrigger value="notifications">Notifications</TabsTrigger>
        <TabsTrigger value="roles">Roles</TabsTrigger>
        <TabsTrigger value="security">Security</TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <ProfileSection data={data} onSave={(name) => void patch({ profile: { name } })} />
      </TabsContent>
      <TabsContent value="workspace">
        <WorkspaceSection data={data} onSave={(w) => void patch({ workspace: w })} />
      </TabsContent>
      <TabsContent value="providers">
        <ProvidersSection
          data={data}
          onSave={(defaultModel) => void patch({ prefs: { defaultModel } })}
        />
      </TabsContent>
      <TabsContent value="members">
        <MembersSection members={data.members} onChange={load} />
      </TabsContent>
      <TabsContent value="apikeys">
        <ApiKeysSection />
      </TabsContent>
      <TabsContent value="branding">
        <BrandingSection data={data} onSave={(branding) => void patch({ prefs: { branding } })} />
      </TabsContent>
      <TabsContent value="notifications">
        <NotificationsSection
          data={data}
          onSave={(notifications) => void patch({ prefs: { notifications } })}
        />
      </TabsContent>
      <TabsContent value="roles">
        <RolesSection roles={data.roles} />
      </TabsContent>
      <TabsContent value="security">
        <SecuritySection />
      </TabsContent>
    </Tabs>
  );
}

function ProfileSection({ data, onSave }: { data: Settings; onSave: (name: string) => void }) {
  const [name, setName] = useState(data.profile.name ?? '');
  const [saved, setSaved] = useState(false);
  return (
    <Section title="Profile" description="Your personal account details.">
      <div className="grid max-w-md gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="p-name">Name</Label>
          <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>Email</Label>
          <Input value={data.profile.email} disabled />
        </div>
        <div className="flex items-center gap-2">
          <Label>Role</Label>
          <Badge variant="secondary">{data.profile.role}</Badge>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              onSave(name);
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            Save changes
          </Button>
          <Saved show={saved} />
        </div>
      </div>
    </Section>
  );
}

function WorkspaceSection({
  data,
  onSave,
}: {
  data: Settings;
  onSave: (w: { name: string; storeName: string; storeEmail: string }) => void;
}) {
  const [name, setName] = useState(data.workspace.name);
  const [storeName, setStoreName] = useState(data.workspace.storeName);
  const [storeEmail, setStoreEmail] = useState(data.workspace.storeEmail ?? '');
  const [saved, setSaved] = useState(false);
  return (
    <Section title="Workspace" description="Your organization and connected store.">
      <div className="grid max-w-md gap-4">
        <div className="grid gap-1.5">
          <Label>Organization name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>Store name</Label>
          <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>Support email</Label>
          <Input type="email" value={storeEmail} onChange={(e) => setStoreEmail(e.target.value)} />
        </div>
        <div className="text-muted-foreground text-xs">
          Domain: {data.workspace.storeDomain} · Plan:{' '}
          <Badge variant="outline">{data.workspace.plan}</Badge>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              onSave({ name, storeName, storeEmail });
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            Save changes
          </Button>
          <Saved show={saved} />
        </div>
      </div>
    </Section>
  );
}

function ProvidersSection({ data, onSave }: { data: Settings; onSave: (model: string) => void }) {
  const [models, setModels] = useState<{ id: string; label: string; available: boolean }[]>([]);
  const [model, setModel] = useState(data.prefs.defaultModel);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    void fetch('/api/chat/models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { models: { id: string; label: string; available: boolean }[] }) =>
        setModels(d.models),
      )
      .catch(() => {});
  }, []);
  return (
    <Section
      title="AI Providers"
      description="Groq powers the assistant by default. Others activate when their key is set."
    >
      <div className="flex flex-col gap-3">
        {data.providers.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{p.label}</span>
              {p.primary ? <Badge variant="default">Primary</Badge> : null}
            </div>
            <Badge variant={p.configured ? 'success' : 'warning'}>
              {p.configured ? 'Configured' : 'Not configured'}
            </Badge>
          </div>
        ))}
      </div>
      <div className="grid max-w-md gap-1.5">
        <Label>Default model</Label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        >
          {(models.length ? models : [{ id: model, label: model, available: true }]).map((m) => (
            <option key={m.id} value={m.id} disabled={!m.available}>
              {m.label}
              {m.available ? '' : ' (needs key)'}
            </option>
          ))}
        </select>
        <div className="mt-2 flex items-center gap-3">
          <Button
            onClick={() => {
              onSave(model);
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            Save
          </Button>
          <Saved show={saved} />
        </div>
        <p className="text-muted-foreground text-xs">
          API keys are managed via environment variables and never stored in the app.
        </p>
      </div>
    </Section>
  );
}

function MembersSection({ members, onChange }: { members: Member[]; onChange: () => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('MEMBER');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const add = async (): Promise<void> => {
    setAdding(true);
    setError(null);
    const res = await fetch('/api/settings/members', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, name, role, password }),
    });
    if (res.ok) {
      setEmail('');
      setName('');
      setPassword('');
      onChange();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setError(d.error ?? 'Failed to add member.');
    }
    setAdding(false);
  };

  return (
    <Section title="Members" description="People with access to this workspace.">
      <div className="flex flex-col divide-y rounded-lg border">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 p-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{m.name ?? m.email}</span>
              <span className="text-muted-foreground truncate text-xs">{m.email}</span>
            </div>
            <select
              value={m.role}
              onChange={async (e) => {
                setError(null);
                const res = await fetch(`/api/settings/members/${m.id}`, {
                  method: 'PATCH',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ role: e.target.value }),
                });
                if (!res.ok) {
                  const d = (await res.json().catch(() => ({}))) as { error?: string };
                  setError(d.error ?? 'Failed to change role.');
                }
                onChange();
              }}
              className="border-input bg-background h-8 rounded-md border px-2 text-xs"
            >
              <option value="OWNER">Owner</option>
              <option value="ADMIN">Admin</option>
              <option value="MEMBER">Member</option>
            </select>
            <Button
              variant="ghost"
              size="icon"
              title="Remove"
              onClick={async () => {
                setError(null);
                const res = await fetch(`/api/settings/members/${m.id}`, { method: 'DELETE' });
                if (!res.ok) {
                  const d = (await res.json().catch(() => ({}))) as { error?: string };
                  setError(d.error ?? 'Failed to remove member.');
                }
                onChange();
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <span className="text-sm font-medium">Add a member</span>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            placeholder="Name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            placeholder="Temporary password (8+ chars)"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="MEMBER">Member</option>
            <option value="ADMIN">Admin</option>
            <option value="OWNER">Owner</option>
          </select>
        </div>
        {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}
        <Button onClick={() => void add()} disabled={adding} className="w-fit">
          {adding ? <Loader2 className="animate-spin" /> : <Plus />} Add member
        </Button>
      </div>
    </Section>
  );
}

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revoked: boolean;
}
function ApiKeysSection() {
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await fetch('/api/mcp/keys', { cache: 'no-store' });
    if (res.ok) setKeys(((await res.json()) as { keys: ApiKey[] }).keys.filter((k) => !k.revoked));
    else setKeys([]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <Section title="API Keys" description="Programmatic access to the MCP + public API.">
      {created ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
          <code className="truncate text-xs">{created}</code>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-xs">Copy it now — shown once.</span>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => void navigator.clipboard.writeText(created)}
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex gap-2">
        <Input placeholder="Key name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          onClick={async () => {
            const res = await fetch('/api/mcp/keys', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ name: name || 'API key' }),
            });
            if (res.ok) {
              const d = (await res.json()) as { key?: string };
              if (d.key) setCreated(d.key);
              setName('');
              void load();
            }
          }}
        >
          <Plus /> Create key
        </Button>
      </div>
      {keys === null ? (
        <Skeleton className="h-16 w-full" />
      ) : keys.length === 0 ? (
        <p className="text-muted-foreground text-sm">No API keys yet.</p>
      ) : (
        <div className="flex flex-col divide-y rounded-lg border">
          {keys.map((k) => (
            <div key={k.id} className="flex items-center gap-3 p-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{k.name}</span>
                <code className="text-muted-foreground text-xs">{k.prefix}</code>
              </div>
              <Button
                variant="ghost"
                size="icon"
                title="Revoke"
                onClick={async () => {
                  await fetch(`/api/mcp/keys/${k.id}`, { method: 'DELETE' });
                  void load();
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function BrandingSection({
  data,
  onSave,
}: {
  data: Settings;
  onSave: (b: Prefs['branding']) => void;
}) {
  const [b, setB] = useState(data.prefs.branding);
  const [saved, setSaved] = useState(false);
  return (
    <Section title="Branding" description="Colors used across your widget and emails.">
      <div className="grid max-w-md gap-4">
        {(['primaryColor', 'accentColor'] as const).map((key) => (
          <div key={key} className="flex items-center gap-3">
            <input
              type="color"
              value={b[key]}
              onChange={(e) => setB({ ...b, [key]: e.target.value })}
              className="size-9 cursor-pointer rounded border"
            />
            <div className="grid flex-1 gap-1">
              <Label className="capitalize">{key.replace('Color', ' color')}</Label>
              <Input value={b[key]} onChange={(e) => setB({ ...b, [key]: e.target.value })} />
            </div>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              onSave(b);
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            Save
          </Button>
          <Saved show={saved} />
        </div>
      </div>
    </Section>
  );
}

function NotificationsSection({
  data,
  onSave,
}: {
  data: Settings;
  onSave: (n: Prefs['notifications']) => void;
}) {
  const [n, setN] = useState(data.prefs.notifications);
  const [saved, setSaved] = useState(false);
  const rows: { key: keyof Prefs['notifications']; label: string }[] = [
    { key: 'emailOnNewConversation', label: 'Email me on new conversations' },
    { key: 'emailOnFailedIngestion', label: 'Email me when an ingestion fails' },
    { key: 'weeklyDigest', label: 'Weekly analytics digest' },
  ];
  return (
    <Section title="Notifications" description="Choose what you want to be emailed about.">
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center justify-between rounded-lg border p-3">
            <span className="text-sm">{r.label}</span>
            <Switch checked={n[r.key]} onCheckedChange={(v) => setN({ ...n, [r.key]: v })} />
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              onSave(n);
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            Save preferences
          </Button>
          <Saved show={saved} />
        </div>
      </div>
    </Section>
  );
}

function RolesSection({ roles }: { roles: { role: Role; permissions: string[] }[] }) {
  return (
    <Section title="Roles & permissions" description="What each role can do in the workspace.">
      <div className="flex flex-col gap-4">
        {roles.map((r) => (
          <div key={r.role} className="rounded-lg border p-4">
            <Badge variant="secondary" className="mb-2">
              {r.role}
            </Badge>
            <div className="flex flex-wrap gap-1.5">
              {r.permissions.map((p) => (
                <Badge key={p} variant="outline" className="text-xs">
                  {p}
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function SecuritySection() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <Section title="Security" description="Change your password.">
      <div className="grid max-w-md gap-4">
        <div className="grid gap-1.5">
          <Label>Current password</Label>
          <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>New password</Label>
          <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        {msg ? (
          <p
            className={`text-sm ${msg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
          >
            {msg.text}
          </p>
        ) : null}
        <Button
          className="w-fit"
          onClick={async () => {
            const res = await fetch('/api/auth/password', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ currentPassword: current, newPassword: next }),
            });
            const d = (await res.json().catch(() => ({}))) as { error?: string };
            if (res.ok) {
              setMsg({ ok: true, text: 'Password changed.' });
              setCurrent('');
              setNext('');
            } else setMsg({ ok: false, text: d.error ?? 'Failed to change password.' });
          }}
        >
          Update password
        </Button>
      </div>
    </Section>
  );
}
