'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, GraduationCap } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { api } from '@/lib/api';
import type { GradeEntry, StudentClass } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function StudentPage() {
  const [classes, setClasses] = useState<StudentClass[]>([]);
  const [grades, setGrades] = useState<GradeEntry[]>([]);

  useEffect(() => {
    void api.listEnrolledClasses().then(setClasses);
    void api.listGrades().then(setGrades);
  }, []);

  return (
    <DashboardShell role="student">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold">My Classes</h1>
          <p className="text-muted-foreground">
            View your classes, submit assignments and track your grades.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="text-primary h-4 w-4" /> {c.name}
                </CardTitle>
                <CardDescription>Taught by {c.teacher.name}</CardDescription>
              </CardHeader>
              <CardFooter>
                <Link href={`/student/classes/${c.id}`}>
                  <Button variant="secondary" size="sm">
                    Open class
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
          {classes.length === 0 && (
            <p className="text-muted-foreground text-sm">
              You are not enrolled in any classes yet.
            </p>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="text-primary h-5 w-5" /> Grades
            </CardTitle>
            <CardDescription>Your graded submissions.</CardDescription>
          </CardHeader>
          <CardContent>
            {grades.length === 0 ? (
              <p className="text-muted-foreground text-sm">No grades yet.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {grades.map((g) => (
                  <li
                    key={g.submission.id}
                    className="flex items-center justify-between px-3 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        {g.assignment.title}
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {g.className}
                      </div>
                      {g.submission.feedback && (
                        <p className="text-muted-foreground mt-1 text-xs italic">
                          “{g.submission.feedback}”
                        </p>
                      )}
                    </div>
                    <Badge variant="success">
                      {g.submission.grade}/{g.assignment.points_possible}
                      {g.percentage != null && ` · ${g.percentage}%`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
