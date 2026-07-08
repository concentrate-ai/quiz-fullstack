'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { api, ApiError } from '@/lib/api';
import type { AssignmentForStudent } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';

export default function StudentClassPage() {
  const params = useParams<{ id: string }>();
  const classId = params.id;
  const [assignments, setAssignments] = useState<AssignmentForStudent[]>([]);

  const load = useCallback(async () => {
    setAssignments(await api.listStudentAssignments(classId));
  }, [classId]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <DashboardShell role="student">
      <div className="space-y-6">
        <Link
          href="/student"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to classes
        </Link>
        <h1 className="text-2xl font-bold">Assignments</h1>
        <div className="space-y-4">
          {assignments.map((a) => (
            <AssignmentCard key={a.id} assignment={a} onSubmitted={load} />
          ))}
          {assignments.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No published assignments in this class yet.
            </p>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

function AssignmentCard({
  assignment,
  onSubmitted,
}: {
  assignment: AssignmentForStudent;
  onSubmitted: () => Promise<void>;
}) {
  const submission = assignment.submission;
  const graded = submission?.grade != null;
  const [content, setContent] = useState(submission?.content ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await api.submitAssignment(assignment.id, content);
      await onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          {assignment.title}
          {graded ? (
            <Badge variant="success">
              {submission?.grade}/{assignment.points_possible}
            </Badge>
          ) : submission ? (
            <Badge variant="secondary">Submitted</Badge>
          ) : (
            <Badge variant="outline">Not submitted</Badge>
          )}
        </CardTitle>
        {assignment.description && (
          <p className="text-muted-foreground text-sm">
            {assignment.description}
          </p>
        )}
        <p className="text-muted-foreground text-xs">
          Due {formatDate(assignment.due_at)} · {assignment.points_possible} pts
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {graded ? (
          <>
            <p className="bg-muted whitespace-pre-wrap rounded p-2 text-sm">
              {submission?.content}
            </p>
            {submission?.feedback && (
              <p className="text-muted-foreground text-sm italic">
                Feedback: {submission.feedback}
              </p>
            )}
          </>
        ) : (
          <>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Type your submission…"
              aria-label={`Submission for ${assignment.title}`}
            />
            {error && <p className="text-destructive text-sm">{error}</p>}
            <Button onClick={submit} disabled={saving || !content.trim()}>
              {submission ? 'Update submission' : 'Submit'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
