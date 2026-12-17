"use client";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/time";

export function JobDetails({ job, tzLabel }: { job: any; tzLabel: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">Employment type</p>
          <p className="mt-1 font-medium capitalize">{job.employment_type?.replace(/_/g, " ") ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">Work mode</p>
          <p className="mt-1 font-medium capitalize">{job.work_mode ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">Location</p>
          <p className="mt-1 font-medium">{job.location || "Remote / Unspecified"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">CTC range</p>
          <p className="mt-1 font-medium">
            {job.ctc_min_lpa != null || job.ctc_max_lpa != null ? `₹${job.ctc_min_lpa ?? 0} – ₹${job.ctc_max_lpa ?? "?"} LPA` : "Not specified"}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">Assessment type</p>
          <p className="mt-1 font-medium">{job.assessment_type || "None"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase">Apply deadline</p>
          <p className="mt-1 font-medium">{formatDateTime(job.apply_deadline, tzLabel)}</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Description</p>
        <p className="whitespace-pre-line text-sm text-foreground">{job.description || "No description provided."}</p>
      </div>

      <div className="rounded-xl border p-4 bg-muted/20">
        <p className="text-xs font-medium text-muted-foreground uppercase mb-3">Eligibility criteria</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <span className="text-muted-foreground">Min CGPA:</span> <span className="font-semibold">{job.min_cgpa ?? "Any"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Max Backlogs:</span> <span className="font-semibold">{job.max_backlogs ?? "Any"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Departments:</span> <span className="font-semibold">{job.allowed_departments?.length ? job.allowed_departments.join(", ") : "All"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Graduation Years:</span> <span className="font-semibold">{job.graduation_years?.length ? job.graduation_years.join(", ") : "All"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
