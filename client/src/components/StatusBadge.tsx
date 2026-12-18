import { Chip, type ChipColor } from '@/components/base/badges/chip';
import type { Monitor } from '../api/monitorApi';

const statusStyles: Record<Monitor['lastStatus'], { label: string; color: ChipColor }> = {
  up: { label: 'Up', color: 'lime' },
  down: { label: 'Down', color: 'rose' },
  pending: { label: 'Pending', color: 'neutral' },
};

export function StatusBadge({ status }: { status: Monitor['lastStatus'] }) {
  const { label, color } = statusStyles[status];
  return <Chip color={color} variant="caption">{label}</Chip>;
}
