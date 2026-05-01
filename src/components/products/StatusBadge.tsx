import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  "In Stock": "bg-success/10 text-success border-success/20",
  "Reserved": "bg-warning/10 text-warning border-warning/20",
  "Sold": "bg-info/10 text-info border-info/20",
  "Archived": "bg-muted text-muted-foreground border-border",
};

export const StatusBadge = ({ status }: { status: string }) => (
  <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border", styles[status] ?? styles.Archived)}>
    {status}
  </span>
);
