import { useState } from 'react';
import { AlertDialog } from '@/components/base/modal/modal';
import { ApiError } from '../api/axiosClient';

interface ConfirmDialogProps {
  name: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDialog({ name, onClose, onConfirm }: ConfirmDialogProps) {
  const [message, setMessage] = useState('');

  async function confirm() {
    setMessage('');
    try {
      await onConfirm();
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Unable to delete monitor');
      throw error;
    }
  }

  return (
    <AlertDialog
      isOpen
      onOpenChange={(open) => { if (!open) onClose(); }}
      title="Delete monitor?"
      description={<>Delete <bdi>{name}</bdi> and its check history?</>}
      onConfirm={confirm}
      confirmLabel="Delete monitor"
      pendingLabel="Deleting..."
    >
      {message && <p role="alert" className="text-body-regular text-text-error-primary">{message}</p>}
    </AlertDialog>
  );
}
