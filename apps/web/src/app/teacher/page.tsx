'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { api, ApiError } from '@/lib/api';
import type { ClassRecord } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function TeacherPage() {
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setClasses(await api.listClasses());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createClass({ name, description: description || undefined });
      setName('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function remove(id: string) {
    await api.deleteClass(id);
    await load();
  }

  return (
    <DashboardShell role="teacher">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold">My Classes</h1>
          <p className="text-muted-foreground">
            Create classes, enroll students and grade submissions.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>New class</CardTitle>
          </CardHeader>
          <form onSubmit={create}>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="c-name">Name</Label>
                <Input
                  id="c-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="c-desc">Description</Label>
                <Textarea
                  id="c-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
            </CardContent>
            <CardFooter>
              <Button type="submit">Create class</Button>
            </CardFooter>
          </form>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="text-primary h-4 w-4" /> {c.name}
                </CardTitle>
                <CardDescription>
                  {c.description || 'No description'}
                </CardDescription>
              </CardHeader>
              <CardFooter className="justify-between">
                <Link href={`/teacher/classes/${c.id}`}>
                  <Button variant="secondary" size="sm">
                    Manage
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(c.id)}
                  aria-label={`Delete ${c.name}`}
                >
                  <Trash2 className="text-destructive h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
          {classes.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No classes yet — create your first one above.
            </p>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
