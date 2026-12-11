'use client';

const STATUS_STYLES: Record<string, string> = {
  Submitted: 'bg-blue-50 text-blue-800 border-blue-200',
  'Under Review': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Sourcing: 'bg-amber-50 text-amber-800 border-amber-200',
  'Quotation Sent': 'bg-purple-50 text-purple-800 border-purple-200',
  Converted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Sent: 'bg-blue-50 text-blue-800 border-blue-200',
  Viewed: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Partially Accepted': 'bg-teal-50 text-teal-800 border-teal-200',
  'Revision Requested': 'bg-amber-50 text-amber-800 border-amber-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
  Expired: 'bg-slate-100 text-slate-600 border-slate-200',
  Confirmed: 'bg-blue-50 text-blue-800 border-blue-200',
  'In Production': 'bg-amber-50 text-amber-800 border-amber-200',
  'QC Scheduled': 'bg-purple-50 text-purple-800 border-purple-200',
  'QC Passed': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Ready for Dispatch': 'bg-teal-50 text-teal-800 border-teal-200',
  Shipped: 'bg-sky-50 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function StatusBadge({ status }: { status: string }) {
  const classes =
    STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}
    >
      {status}
    </span>
  );
}
