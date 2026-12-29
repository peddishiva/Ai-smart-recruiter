import type { FormEvent } from 'react';
import type { Candidate } from '@/types';
import { Dialog } from './shared';

export type Contact = Record<'name' | 'email' | 'phone' | 'role' | 'location', string>;

type Props = {
  candidate: Candidate;
  saving: boolean;
  error?: string;
  onSave: (contact: Contact) => Promise<boolean>;
  onClose: () => void;
};

export function ContactEditor({ candidate, saving, error, onSave, onClose }: Props) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: keyof Contact) => String(data.get(key) ?? '').trim();
    const saved = await onSave({
      name: value('name'),
      email: value('email'),
      phone: value('phone'),
      role: value('role'),
      location: value('location'),
    });
    if (saved) onClose();
  }

  return (
    <Dialog name="Edit contact" onClose={onClose} busy={saving}>
      <form className="p-5" onSubmit={submit} autoComplete="off">
        <p className="muted mb-4 text-[13px]">
          Changes apply only to this application. The original résumé and match score stay the same.
        </p>
        <fieldset className="min-w-0 space-y-3.5" disabled={saving}>
          <label className="block">
            <span className="label">Name</span>
            <input
              className="field"
              name="name"
              required
              maxLength={100}
              pattern={'.*\\S.*'}
              title="Enter the candidate’s name."
              defaultValue={candidate.name === 'Name not detected' ? '' : candidate.name}
            />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input
              className="field"
              type="email"
              name="email"
              maxLength={254}
              defaultValue={candidate.email || ''}
            />
          </label>
          <label className="block">
            <span className="label">Phone</span>
            <input
              className="field"
              type="tel"
              name="phone"
              maxLength={50}
              defaultValue={candidate.phone || ''}
            />
          </label>
          <label className="block">
            <span className="label">Current role</span>
            <input
              className="field"
              name="role"
              maxLength={160}
              defaultValue={candidate.role === 'Role not specified' ? '' : candidate.role}
            />
          </label>
          <label className="block">
            <span className="label">Location</span>
            <input
              className="field"
              name="location"
              maxLength={160}
              defaultValue={candidate.location === 'Not specified' ? '' : candidate.location}
            />
          </label>
        </fieldset>
        {error && (
          <p className="mt-3 text-[13px] text-danger-fg" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save contact'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
