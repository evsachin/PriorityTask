import { useState, useRef, useEffect } from 'react';
import {
  GripVertical,
  Pencil,
  Trash2,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
} from 'lucide-react';

export function TaskCard({
  task,
  isFirst,
  isLast,
  isDragging,
  isDropBefore,
  isDropAfter,
  onToggle,
  onUpdateTitle,
  onDelete,
  onMoveCategory,
  onStep,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
  onTouchDragStart,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const inputRef = useRef(null);

  useEffect(() => {
    setDraft(task.title);
  }, [task.title]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const commitEdit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== task.title) {
      onUpdateTitle(task.id, trimmed);
    } else {
      setDraft(task.title);
    }
    setEditing(false);
  };

  const cancelEdit = () => {
    setDraft(task.title);
    setEditing(false);
  };

  const otherCategory = task.category === 'important' ? 'unimportant' : 'important';
  const accentColor =
    task.category === 'important'
      ? 'var(--important-accent)'
      : 'var(--unimportant-accent)';

  return (
    <li
      data-task-id={task.id}
      data-category={task.category}
      draggable={!editing}
      onDragStart={(e) => onDragStart?.(e, task.id)}
      onDragOver={(e) => onDragOver?.(e, task.id, task.category)}
      onDragEnd={onDragEnd}
      onDrop={(e) => onDrop?.(e, task.id, task.category)}
      className={`group relative flex items-center gap-2 rounded-[11px] px-2.5 py-2.5 transition-all select-none ${
        isDragging ? 'opacity-40' : ''
      } ${!editing ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Drop position indicator line */}
      {isDropBefore && (
        <span
          className="pointer-events-none absolute -top-[4px] left-2 right-2 h-[2px] rounded-full"
          style={{ backgroundColor: accentColor }}
        />
      )}
      {isDropAfter && (
        <span
          className="pointer-events-none absolute -bottom-[4px] left-2 right-2 h-[2px] rounded-full"
          style={{ backgroundColor: accentColor }}
        />
      )}

      {/* Drag Handle (desktop & smooth mobile touch dragging) */}
      <button
        type="button"
        onTouchStart={(e) => onTouchDragStart?.(e, task)}
        className="inline-flex items-center justify-center p-1 -ml-0.5 rounded touch-none cursor-grab shrink-0"
        style={{ color: 'var(--text-muted)' }}
        aria-label="Drag to reorder task"
        title="Drag to reorder or move category"
        tabIndex={-1}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Checkbox */}
      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
        className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded"
        style={{ accentColor }}
      />

      {/* Text or inline edit input */}
      {editing ? (
        <div className="flex flex-1 items-center gap-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') cancelEdit();
            }}
            onBlur={commitEdit}
            maxLength={200}
            className="ff-input flex-1 min-w-0 rounded-[7px] px-2 py-1 text-[0.94rem]"
            aria-label="Edit task title"
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={commitEdit}
            className="ff-icon-btn h-7 w-7 shrink-0"
            style={{ color: 'var(--success-accent)' }}
            aria-label="Save task title"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={cancelEdit}
            className="ff-icon-btn h-7 w-7 shrink-0"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <span
          onClick={() => setEditing(true)}
          title="Click to edit"
          className={`flex-1 min-w-0 break-words rounded-[7px] px-1.5 py-0.5 text-[0.94rem] cursor-text transition-colors hover:bg-[var(--icon-hover-bg)] ${
            task.completed ? 'line-through' : ''
          }`}
          style={{
            color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
          }}
        >
          {task.title}
        </span>
      )}

      {/* Action Buttons */}
      {!editing && (
        <div className="flex items-center gap-0.5 shrink-0">
          {/* Touch-friendly reorder buttons (visible on mobile & hover on desktop) */}
          <button
            type="button"
            onClick={() => onStep(task.id, 'up')}
            disabled={isFirst}
            className="ff-icon-btn h-7 w-7 sm:hidden disabled:opacity-30"
            aria-label="Move task up"
            title="Move up"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onStep(task.id, 'down')}
            disabled={isLast}
            className="ff-icon-btn h-7 w-7 sm:hidden disabled:opacity-30"
            aria-label="Move task down"
            title="Move down"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>

          {/* Switch category button (great for mobile & keyboard users) */}
          <button
            type="button"
            onClick={() => onMoveCategory(task.id, otherCategory)}
            className="ff-icon-btn h-7 w-7"
            aria-label={`Move to ${otherCategory} tasks`}
            title={`Move to ${otherCategory === 'important' ? 'Important' : 'Unimportant'}`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setEditing(true)}
            className="ff-icon-btn h-7 w-7"
            aria-label={`Edit "${task.title}"`}
            title="Edit task"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task)}
            className="ff-icon-btn ff-icon-btn-danger h-7 w-7"
            aria-label={`Delete "${task.title}"`}
            title="Delete task"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </li>
  );
}
