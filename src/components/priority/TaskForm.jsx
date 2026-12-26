import { useState } from 'react';
import { Plus } from 'lucide-react';

export function TaskForm({ onAddTask }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('important');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a task title.');
      return;
    }
    onAddTask(trimmed, category);
    setTitle('');
    setError('');
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto mb-7" noValidate>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          placeholder="Enter task name..."
          aria-label="Enter task name"
          maxLength={200}
          className="ff-input flex-1 rounded-[11px] px-4 py-3 text-[0.95rem]"
        />

        <div className="flex gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Task category"
            className="ff-input flex-1 sm:flex-none rounded-[11px] px-3 py-3 text-sm font-medium cursor-pointer"
          >
            <option value="important">Important</option>
            <option value="unimportant">Unimportant</option>
          </select>

          <button
            type="submit"
            className="ff-btn-primary inline-flex items-center justify-center gap-1.5 rounded-[11px] px-5 py-3 text-[0.95rem] font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium" style={{ color: 'var(--important-accent)' }}>
          {error}
        </p>
      )}
    </form>
  );
}
