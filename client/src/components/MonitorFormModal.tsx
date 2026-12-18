import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { Select, SelectItem } from '@/components/base/select/select';
import { Switch } from '@/components/base/switch/switch';
import { ApiError } from '../api/axiosClient';
import type { Monitor, MonitorInput } from '../api/monitorApi';

const INTERVALS = [1, 5, 10, 30] as const;
type FieldErrors = Record<string, string>;

interface MonitorFormProps {
  monitor?: Monitor;
  onClose: () => void;
  onSave: (input: MonitorInput) => Promise<void>;
}

function validate({ name, url }: MonitorInput): FieldErrors {
  const errors: FieldErrors = {};
  if (name.length < 2 || name.length > 100) {
    errors.name = 'Name must be 2 to 100 characters';
  }
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url) || url.length > 2048) {
    errors.url = 'Enter a valid HTTP or HTTPS URL of at most 2048 characters';
  }
  return errors;
}

export function MonitorFormModal({ monitor, onClose, onSave }: MonitorFormProps) {
  const formId = useId();
  const [name, setName] = useState(monitor?.name ?? '');
  const [url, setUrl] = useState(monitor?.url ?? '');
  const [intervalMinutes, setIntervalMinutes] = useState(monitor?.intervalMinutes ?? 5);
  const [isActive, setIsActive] = useState(monitor?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const input = { name: name.trim(), url: url.trim(), intervalMinutes, isActive };
    const validation = validate(input);
    setErrors(validation);
    setMessage('');
    if (Object.keys(validation).length) return;

    setSaving(true);
    try {
      await onSave(input);
      onClose();
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Unable to save monitor');
      if (error instanceof ApiError) {
        setErrors(Object.fromEntries(error.errors.map(({ field, message }) => [field, message])));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      isDismissable={!saving}
      isKeyboardDismissDisabled={saving}
      onOpenChange={(open) => { if (!open && !saving) onClose(); }}
    >
      <ModalHeader title={monitor ? 'Edit monitor' : 'Add monitor'} showCloseButton={!saving} />
      <ModalBody>
        <form id={formId} className="flex flex-col gap-4" noValidate onSubmit={submit}>
          {message && <p role="alert" className="text-body-regular text-text-error-primary">{message}</p>}
          <Input label="Name" autoFocus isRequired value={name} onChange={setName}
            isInvalid={Boolean(errors.name)} errorMessage={errors.name} />
          <Input label="URL" type="url" isRequired inputDir="ltr" value={url} onChange={setUrl}
            isInvalid={Boolean(errors.url)} errorMessage={errors.url} />
          <div className="flex flex-col gap-1">
            <Select label="Check interval" selectedKey={intervalMinutes} onSelectionChange={(key) => {
              const interval = INTERVALS.find((item) => item === key);
              if (interval !== undefined) setIntervalMinutes(interval);
            }}>
              {INTERVALS.map((minutes) => (
                <SelectItem key={minutes} id={minutes} textValue={`${minutes} min`}>
                  {minutes} min
                </SelectItem>
              ))}
            </Select>
            {errors.intervalMinutes && <p className="text-caption-1-medium text-text-error-primary">{errors.intervalMinutes}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <Switch isSelected={isActive} onChange={setIsActive}>Active</Switch>
            {errors.isActive && <p className="text-caption-1-medium text-text-error-primary">{errors.isActive}</p>}
          </div>
        </form>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" form={formId} disabled={saving}>
          {saving ? 'Saving...' : monitor ? 'Save changes' : 'Create monitor'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
