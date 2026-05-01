import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ChecklistItem {
  label: string;
  complete: boolean;
}

interface Props {
  items: ChecklistItem[];
  showSeedAction: boolean;
  loading: boolean;
  onSeedDemoData: () => void;
}

export const TestingChecklist = ({
  items,
  showSeedAction,
  loading,
  onSeedDemoData,
}: Props) => (
  <Card className="space-y-4 p-5">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="font-semibold">Testing Checklist</h2>
        <p className="text-sm text-muted-foreground">
          Use this flow to verify the full QeraMobiShop demo works end to end.
        </p>
      </div>
      {showSeedAction && (
        <Button variant="outline" size="sm" onClick={onSeedDemoData} disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Load demo data
        </Button>
      )}
    </div>

    <ol className="space-y-3 text-sm">
      {items.map((item, index) => (
        <li key={item.label} className="flex items-start gap-3">
          {item.complete ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
          ) : (
            <Circle className="mt-0.5 h-4 w-4 text-muted-foreground" />
          )}
          <span>
            {index + 1}. {item.label}
          </span>
        </li>
      ))}
    </ol>
  </Card>
);
