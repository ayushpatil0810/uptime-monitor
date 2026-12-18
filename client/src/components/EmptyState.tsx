import { RiAddLine, RiPulseLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';

export function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-3xl border border-border-button-default bg-background-primary-default px-6 py-12 text-center">
      <div className="rounded-xl bg-background-secondary-default p-3 text-foreground-icon-primary">
        <RiPulseLine className="size-6" aria-hidden />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-title-3-semibold">No monitors yet</h2>
        <p className="text-body-regular text-text-secondary">
          Add your first website or API to start tracking uptime.
        </p>
      </div>
      <Button leadingIcon={RiAddLine} onClick={onAdd}>Add Monitor</Button>
    </section>
  );
}
