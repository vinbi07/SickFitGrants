import { useEffect, useMemo, useState } from "react";
import type { Grant, GrantStatus } from "../types/grant";

type EditableGrant = Omit<Grant, "id">;

interface GrantModalProps {
  open: boolean;
  initialGrant?: Grant | null;
  onClose: () => void;
  onSave: (grant: EditableGrant) => void | Promise<void>;
}

const EMPTY_GRANT: EditableGrant = {
  name: "",
  amount: 0,
  status: "todo",
  applied: "",
  due: "",
  announce: "",
  user: "",
  pass: "",
  link: "",
  notes: "",
};

export function GrantModal({
  open,
  initialGrant,
  onClose,
  onSave,
}: GrantModalProps) {
  const [form, setForm] = useState<EditableGrant>(EMPTY_GRANT);

  const title = useMemo(
    () => (initialGrant ? "Edit Grant" : "Add New Grant"),
    [initialGrant],
  );

  useEffect(() => {
    if (!open) return;
    if (initialGrant) {
      const { id: _id, ...rest } = initialGrant;
      void _id;
      setForm(rest);
      return;
    }
    setForm(EMPTY_GRANT);
  }, [open, initialGrant]);

  if (!open) return null;

  function update<K extends keyof EditableGrant>(
    key: K,
    value: EditableGrant[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function submit() {
    if (!form.name.trim()) {
      alert("Grant name is required.");
      return;
    }
    void onSave({
      ...form,
      name: form.name.trim(),
      amount: Number(form.amount) || 0,
    });
  }

  return (
    <div
      className="modal-overlay open"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal">
        <h2>{title}</h2>
        <div className="form-grid">
          <div className="form-group full">
            <label>Grant Name</label>
            <input
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Amount</label>
            <input
              type="number"
              value={form.amount || ""}
              onChange={(e) => update("amount", Number(e.target.value) || 0)}
            />
          </div>
          <div className="form-group">
            <label>Status</label>
            <select
              value={form.status}
              onChange={(e) => update("status", e.target.value as GrantStatus)}
            >
              <option value="applied">Applied</option>
              <option value="pending">Pending</option>
              <option value="todo">To Do</option>
              <option value="won">Won</option>
              <option value="skip">Skip</option>
              <option value="recurring">Recurring</option>
            </select>
          </div>
          <div className="form-group">
            <label>Date Applied</label>
            <input
              type="date"
              value={form.applied}
              onChange={(e) => update("applied", e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Due Date</label>
            <input
              type="date"
              value={form.due}
              onChange={(e) => update("due", e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Announcement Date</label>
            <input
              type="date"
              value={form.announce}
              onChange={(e) => update("announce", e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Username</label>
            <input
              value={form.user}
              onChange={(e) => update("user", e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              value={form.pass}
              onChange={(e) => update("pass", e.target.value)}
            />
          </div>
          <div className="form-group full">
            <label>Link</label>
            <input
              value={form.link}
              onChange={(e) => update("link", e.target.value)}
            />
          </div>
          <div className="form-group full">
            <label>Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-accent" onClick={submit}>
            Save Grant
          </button>
        </div>
      </div>
    </div>
  );
}
