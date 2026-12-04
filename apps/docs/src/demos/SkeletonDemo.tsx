import { Card, Skeleton } from "@acme/ui";
import { Column } from "./layout.tsx";

export function SkeletonDemo() {
  return (
    <Column>
      {/* The screen says that it is loading, once, since the placeholders say nothing. */}
      <Card flush>
        <div role="status" aria-label="Loading the report" className="flex flex-col">
          <Skeleton shape="rect" height={128} />
          <div className="flex items-center gap-3 p-4">
            <Skeleton shape="circle" width={40} />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton width="70%" />
              <Skeleton width="40%" />
            </div>
          </div>
        </div>
      </Card>
    </Column>
  );
}
