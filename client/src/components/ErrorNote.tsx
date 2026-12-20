import { CircleAlert } from 'lucide-react';

/** A message about something that went wrong, announced to screen readers. */
export function ErrorNote({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm font-medium text-red-800">
      <CircleAlert size={16} className="mt-0.5 shrink-0" />
      {children}
    </p>
  );
}
