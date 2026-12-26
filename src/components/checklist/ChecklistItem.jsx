import { useState } from 'react';
import {
  GripVertical,
  Clock,
  StickyNote,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { formatTimeString } from '../../utils/dateUtils';
import { ChecklistForm } from './ChecklistForm';

export function ChecklistItem({
  item,
  completed,
  categories,
  isFirst,
  isLast,
  isDragging,
  isDropBefore,
  isDropAfter,
  onToggle,
  onUpdate,
  onDelete,
  onMove,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="list-none">
        <ChecklistForm
          categories={categories}
          initialValues={item}
          onSubmit={(values) => {
            onUpdate(item.id, values);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li
      data-checklist-id={item.id}
      draggable
      onDragStart={(e) => onDragStart?.(e, item.id)}
      onDragOver={(e) => onDragOver?.(e, item.id, item.categoryId)}
      onDragEnd={onDragEnd}
      onDrop={(e) => onDrop?.(e, item.id, item.categoryId)}
      className={`group relative flex items-start gap-2.5 rounded-[11px] px-3 py-2.5 transition-all ${
        isDragging ? 'opacity-40' : ''
      }`}
      style={{
        backgroundColor: completed ? 'var(--bg-input)' : 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        boxShadow: completed ? 'none' : 'var(--shadow-sm)',
      }}
    >
      {isDropBefore && (
        <span
          className="pointer-events-none absolute -top-[4px] left-2 right-2 h-[2px] rounded-full"
          style={{ backgroundColor: 'var(--unimportant-accent)' }}
        />
      )}
      {isDropAfter && (
        <span
          className="pointer-events-none absolute -bottom-[4px] left-2 right-2 h-[2px] rounded-full"
          style={{ backgroundColor: 'var(--unimportant-accent)' }}
        />
      )}

      {/* Drag handle */}
      <span
        className="hidden sm:inline-flex items-center justify-center pt-0.5 cursor-grab active:cursor-grabbing shrink-0"
        style={{ color: 'var(--text-muted)' }}
        title="Drag to reorder"
        aria-hidden="true"
      >
        <GripVertical className="h-4 w-4" />
      </span>

      {/* Checkbox */}
      <input
        type="checkbox"
        checked={completed}
        onChange={() => onToggle(item.id)}
        aria-label={`Mark "${item.title}" as ${completed ? 'incomplete' : 'complete'}`}
        className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded"
        style={{ accentColor: 'var(--success-accent)' }}
      />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            onClick={() => onToggle(item.id)}
            className={`text-left text-[0.94rem] break-words cursor-pointer bg-transparent border-none p-0 ${
              completed ? 'line-through' : ''
            }`}
            style={{
              color: completed ? 'var(--text-muted)' : 'var(--text-primary)',
            }}
          >
            {item.title}
          </button>

          {!item.recurring && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none"
              style={{
                backgroundColor: 'var(--warning-soft)',
                color: 'var(--warning-accent)',
              }}
            >
              One-time
            </span>
          )}
        </div>

        {(item.time || item.notes) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {item.time && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3 w-3" />
                {formatTimeString(item.time)}
              </span>
            )}
            {item.notes && (
              <span className="inline-flex items-center gap-1 break-words">
                <StickyNote className="h-3 w-3 shrink-0" />
                {item.notes}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onMove(item.id, 'up')}
          disabled={isFirst}
          className="ff-icon-btn h-7 w-7 disabled:opacity-30"
          aria-label="Move item up"
          title="Move up"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onMove(item.id, 'down')}
          disabled={isLast}
          className="ff-icon-btn h-7 w-7 disabled:opacity-30"
          aria-label="Move item down"
          title="Move down"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="ff-icon-btn h-7 w-7"
          aria-label={`Edit "${item.title}"`}
          title="Edit item"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          className="ff-icon-btn ff-icon-btn-danger h-7 w-7"
          aria-label={`Delete "${item.title}"`}
          title="Delete item"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}
