'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Trash2, UserPlus } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { api, ApiError } from '@/lib/api';
import type { Assignment, SubmissionWithStudent, User } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';

export default function ClassDetailPage() {
  const params = useParams<{ id: string }>();
  const classId = params.id;

  return (
    <DashboardShell role="teacher">
      <div className="space-y-6">
        <Link
          href="/teacher"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to classes
        </Link>
        <Tabs defaultValue="students">
          <TabsList>
            <TabsTrigger value="students">Students</TabsTrigger>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
          </TabsList>
          <TabsContent value="students">
            <StudentsTab classId={classId} />
          </TabsContent>
          <TabsContent value="assignments">
            <AssignmentsTab classId={classId} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}

function StudentsTab({ classId }: { classId: string }) {
  const [students, setStudents] = useState<User[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStudents(await api.listClassStudents(classId));
  }, [classId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function enroll(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.enrollStudent(classId, email);
      setEmail('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function remove(id: string) {
    await api.removeStudent(classId, id);
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enrolled students</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={enroll} className="flex gap-2">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@school.test"
            aria-label="Student email"
            required
          />
          <Button type="submit">
            <UserPlus className="h-4 w-4" /> Enroll
          </Button>
        </form>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <ul className="divide-y rounded-md border">
          {students.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between px-3 py-2"
            >
              <div>
                <div className="text-sm font-medium">{s.name}</div>
                <div className="text-muted-foreground text-xs">{s.email}</div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => remove(s.id)}
                aria-label={`Remove ${s.name}`}
              >
                <Trash2 className="text-destructive h-4 w-4" />
              </Button>
            </li>
          ))}
          {students.length === 0 && (
            <li className="text-muted-foreground px-3 py-4 text-sm">
              No students enrolled yet.
            </li>
          )}
        </ul>
      </CardContent>
    </Card>
  );
}

const EMPTY_ASSIGNMENT = {
  title: '',
  description: '',
  pointsPossible: 100,
  published: true,
};

function AssignmentsTab({ classId }: { classId: string }) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [form, setForm] = useState(EMPTY_ASSIGNMENT);
  const [error, setError] = useState<string | null>(null);
  const [grading, setGrading] = useState<Assignment | null>(null);

  const load = useCallback(async () => {
    setAssignments(await api.listClassAssignments(classId));
  }, [classId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createAssignment(classId, {
        title: form.title,
        description: form.description || undefined,
        pointsPossible: form.pointsPossible,
        published: form.published,
      });
      setForm(EMPTY_ASSIGNMENT);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  async function togglePublish(a: Assignment) {
    await api.updateAssignment(a.id, { published: !a.published });
    await load();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>New assignment</CardTitle>
        </CardHeader>
        <form onSubmit={create}>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="a-title">Title</Label>
              <Input
                id="a-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="a-desc">Description</Label>
              <Textarea
                id="a-desc"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-points">Points possible</Label>
              <Input
                id="a-points"
                type="number"
                min={1}
                value={form.pointsPossible}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pointsPossible: Number(e.target.value),
                  })
                }
              />
            </div>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) =>
                  setForm({ ...form, published: e.target.checked })
                }
              />
              Publish immediately
            </label>
            {error && (
              <p className="text-destructive text-sm md:col-span-2">{error}</p>
            )}
          </CardContent>
          <CardContent>
            <Button type="submit">Create assignment</Button>
          </CardContent>
        </form>
      </Card>

      <div className="space-y-3">
        {assignments.map((a) => (
          <Card key={a.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <div>
                <div className="flex items-center gap-2 font-medium">
                  {a.title}
                  <Badge variant={a.published ? 'success' : 'secondary'}>
                    {a.published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <div className="text-muted-foreground text-xs">
                  {a.points_possible} pts · created {formatDate(a.created_at)}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => togglePublish(a)}
                >
                  {a.published ? 'Unpublish' : 'Publish'}
                </Button>
                <Button
                  size="sm"
                  onClick={() => setGrading(grading?.id === a.id ? null : a)}
                >
                  {grading?.id === a.id ? 'Hide' : 'Grade'}
                </Button>
              </div>
            </CardContent>
            {grading?.id === a.id && <GradePanel assignment={a} />}
          </Card>
        ))}
        {assignments.length === 0 && (
          <p className="text-muted-foreground text-sm">No assignments yet.</p>
        )}
      </div>
    </div>
  );
}

function GradePanel({ assignment }: { assignment: Assignment }) {
  const [submissions, setSubmissions] = useState<SubmissionWithStudent[]>([]);

  const load = useCallback(async () => {
    setSubmissions(await api.listSubmissions(assignment.id));
  }, [assignment.id]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <CardContent className="border-t pt-4">
      {submissions.length === 0 ? (
        <p className="text-muted-foreground text-sm">No submissions yet.</p>
      ) : (
        <ul className="space-y-4">
          {submissions.map((s) => (
            <GradeRow
              key={s.id}
              submission={s}
              max={assignment.points_possible}
              onGraded={load}
            />
          ))}
        </ul>
      )}
    </CardContent>
  );
}

function GradeRow({
  submission,
  max,
  onGraded,
}: {
  submission: SubmissionWithStudent;
  max: number;
  onGraded: () => Promise<void>;
}) {
  const [grade, setGrade] = useState(
    submission.grade != null ? String(submission.grade) : ''
  );
  const [feedback, setFeedback] = useState(submission.feedback ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api.gradeSubmission(submission.id, {
        grade: Number(grade),
        feedback: feedback || undefined,
      });
      await onGraded();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-md border p-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium">{submission.student.name}</div>
        {submission.grade != null && (
          <Badge variant="success">
            {submission.grade}/{max}
          </Badge>
        )}
      </div>
      <p className="bg-muted my-2 whitespace-pre-wrap rounded p-2 text-sm">
        {submission.content}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor={`grade-${submission.id}`}>Grade (max {max})</Label>
          <Input
            id={`grade-${submission.id}`}
            type="number"
            min={0}
            max={max}
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-28"
          />
        </div>
        <div className="flex-1 space-y-1">
          <Label htmlFor={`fb-${submission.id}`}>Feedback</Label>
          <Input
            id={`fb-${submission.id}`}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
        </div>
        <Button onClick={save} disabled={saving || grade === ''}>
          Save
        </Button>
      </div>
      {error && <p className="text-destructive mt-1 text-sm">{error}</p>}
    </li>
  );
}
