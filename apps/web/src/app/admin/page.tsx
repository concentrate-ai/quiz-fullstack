'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus, Ban, CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { useAuth } from '@/components/auth-provider';
import { api, ApiError } from '@/lib/api';
import type { Role, TeacherGroup, User } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function AdminPage() {
  return (
    <DashboardShell role="admin">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold">Administration</h1>
          <p className="text-muted-foreground">
            Manage teacher groups and user accounts.
          </p>
        </div>
        <TeacherGroups />
        <Users />
      </div>
    </DashboardShell>
  );
}

function TeacherGroups() {
  const [groups, setGroups] = useState<TeacherGroup[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setGroups(await api.listTeacherGroups());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createTeacherGroup({ name });
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function remove(id: string) {
    await api.deleteTeacherGroup(id);
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teacher Groups</CardTitle>
        <CardDescription>Departments teachers belong to.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={create} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New group name"
            aria-label="New group name"
            required
          />
          <Button type="submit">Add</Button>
        </form>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <ul className="divide-y rounded-md border">
          {groups.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between px-3 py-2"
            >
              <span className="text-sm font-medium">{g.name}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => remove(g.id)}
                aria-label={`Delete ${g.name}`}
              >
                <Trash2 className="text-destructive h-4 w-4" />
              </Button>
            </li>
          ))}
          {groups.length === 0 && (
            <li className="text-muted-foreground px-3 py-4 text-sm">
              No groups yet.
            </li>
          )}
        </ul>
      </CardContent>
    </Card>
  );
}

const EMPTY_USER = {
  name: '',
  email: '',
  password: '',
  role: 'student' as Role,
};

function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [form, setForm] = useState(EMPTY_USER);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setUsers(await api.listUsers());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createUser({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
      });
      setForm(EMPTY_USER);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function toggleStatus(user: User) {
    setError(null);
    try {
      await api.setUserStatus(
        user.id,
        user.status === 'active' ? 'suspended' : 'active'
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await api.deleteUser(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <CardDescription>Create and manage all accounts.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form
          onSubmit={create}
          className="grid gap-3 rounded-md border p-4 md:grid-cols-5"
        >
          <div className="space-y-1">
            <Label htmlFor="u-name">Name</Label>
            <Input
              id="u-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="u-email">Email</Label>
            <Input
              id="u-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="u-password">Password</Label>
            <Input
              id="u-password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              minLength={8}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="u-role">Role</Label>
            <Select
              id="u-role"
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as Role })
              }
            >
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              <option value="admin">Admin</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              <UserPlus className="h-4 w-4" /> Add
            </Button>
          </div>
        </form>
        {error && <p className="text-destructive text-sm">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b text-left">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="border-b">
                    <td className="py-2 pr-4 font-medium">
                      {u.name}
                      {isSelf && (
                        <Badge variant="secondary" className="ml-2">
                          You
                        </Badge>
                      )}
                    </td>
                    <td className="text-muted-foreground py-2 pr-4">
                      {u.email}
                    </td>
                    <td className="py-2 pr-4 capitalize">{u.role}</td>
                    <td className="py-2 pr-4">
                      <Badge
                        variant={
                          u.status === 'active' ? 'success' : 'destructive'
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="flex gap-1 py-2 pr-4">
                      {/* No destructive actions on your own account, and
                          admins cannot be suspended. */}
                      {!isSelf && u.role !== 'admin' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleStatus(u)}
                          aria-label={
                            u.status === 'active'
                              ? `Suspend ${u.name}`
                              : `Reinstate ${u.name}`
                          }
                        >
                          {u.status === 'active' ? (
                            <Ban className="h-4 w-4 text-amber-600" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          )}
                        </Button>
                      )}
                      {!isSelf && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(u.id)}
                          aria-label={`Delete ${u.name}`}
                        >
                          <Trash2 className="text-destructive h-4 w-4" />
                        </Button>
                      )}
                      {isSelf && (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
