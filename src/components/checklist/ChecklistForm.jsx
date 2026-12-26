import { useState, useEffect } from 'react';
import { Plus, Save, X, Clock, StickyNote, Repeat } from 'lucide-react';

export function ChecklistForm({
  categories,
  initialValues = null,
  defaultCategoryId = '',
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialValues);
  const [title, setTitle] = useState(initialValues?.title || '');
  const [categoryId, setCategoryId] = useState(
    initialValues?.categoryId || defaultCategoryId || categories[0]?.id || ''
  );
  const [time, setTime] = useState(initialValues?.time || '');
  const [notes, setNotes] = useState(initialValues?.notes || '');
  const [recurring, setRecurring] = useState(
    initialValues?.recurring !== undefined ? initialValues.recurring : true
  );
  const [showDetails, setShowDetails] = useState(
    Boolean(initialValues?.time || initialValues?.notes)
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!categoryId && categories[0]?.id) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a checklist item name.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }

    onSubmit({
      title: trimmed,
      categoryId,
      time,
      notes,
      recurring,
    });

    if (!isEditing) {
      setTitle('');
      setTime('');
      setNotes('');
      setRecurring(true);
      setShowDetails(false);
    }
    setError('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="ff-surface rounded-2xl p-4 sm:p-5"
      noValidate
    >
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          placeholder={isEditing ? 'Update item title...' : 'Add a daily habit or task...'}
          aria-label="Checklist item title"
          maxLength={160}
          className="ff-input flex-1 rounded-[11px] px-3.5 py-2.5 text-sm"
        />

        <div className="flex gap-2.5">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Checklist category"
            className="ff-input flex-1 sm:w-44 rounded-[11px] px-3 py-2.5 text-sm cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="ff-btn-primary inline-flex items-center justify-center gap-1.5 rounded-[11px] px-4 py-2.5 text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            {isEditing ? (
              <>
                <Save className="h-4 w-4" />
                <span>Save</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                <span>Add</span>
              </>
            )}
          </button>

          {isEditing && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="ff-btn-secondary inline-flex items-center justify-center rounded-[11px] px-3 py-2.5 text-sm cursor-pointer"
              aria-label="Cancel edit"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick toggles row */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: showDetails ? 'var(--unimportant-soft)' : 'var(--pill-bg)',
              color: showDetails ? 'var(--unimportant-accent)' : 'var(--text-secondary)',
              border: '1px solid var(--pill-border)',
            }}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{showDetails ? 'Hide time & notes' : 'Time & notes'}</span>
          </button>

          <button
            type="button"
            onClick={() => setRecurring((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: recurring ? 'var(--success-soft)' : 'var(--warning-soft)',
              color: recurring ? 'var(--success-accent)' : 'var(--warning-accent)',
              border: '1px solid var(--pill-border)',
            }}
            title={
              recurring
                ? 'Repeats automatically every day'
                : 'One-time item for today only'
            }
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>{recurring ? 'Daily recurring' : 'One-time (today only)'}</span>
          </button>
        </div>
      </div>

      {/* Optional Time & Notes fields */}
      {showDetails && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2.5 pt-3" style={{ borderTop: '1px solid var(--divider-subtle)' }}>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Clock className="h-3 w-3" /> Time (optional)
            </span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="ff-input rounded-[10px] px-3 py-2 text-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <StickyNote className="h-3 w-3" /> Notes (optional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Short note or reminder..."
              maxLength={300}
              className="ff-input rounded-[10px] px-3 py-2 text-sm"
            />
          </label>
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs font-medium" style={{ color: 'var(--important-accent)' }}>
          {error}
        </p>
      )}
    </form>
  );
}
