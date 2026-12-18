import { RiArrowLeftLine } from '@remixicon/react';
import { Link } from 'react-router-dom';
import { buttonStyles } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';
import { directionalIconClass } from '@/utils/directional-icon';

export function BackToDashboard() {
  return (
    <Link
      to="/"
      className={cx(
        buttonStyles.base,
        buttonStyles.size.medium,
        buttonStyles.variant.secondary,
        'min-h-11 self-start gap-1 rounded-full px-3'
      )}
    >
      <RiArrowLeftLine
        aria-hidden
        className={cx(buttonStyles.icon.medium, directionalIconClass(RiArrowLeftLine))}
      />
      <span className={buttonStyles.label.medium}>Back to Dashboard</span>
    </Link>
  );
}
