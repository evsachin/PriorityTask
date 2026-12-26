import { TaskCard } from './TaskCard';
import { EmptyState } from '../common/EmptyState';
import { Inbox } from 'lucide-react';

export function TaskColumn({
  category,
  title,
  tasks,
  isDragOver,
  draggedTaskId,
  dropTarget,
  onToggle,
  onUpdateTitle,
  onDelete,
  onMoveCategory,
  onStep,
  onDragStart,
  onDragOverCard,
  onDragOverColumn,
  onDragLeaveColumn,
  onDragEnd,
  onDropOnCard,
  onDropOnColumn,
  onTouchDragStart,
}) {
  const isImportant = category === 'important';
  const remainingCount = tasks.filter((t) => !t.completed).length;

  return (
    <section
      data-column-category={category}
      onDragOver={(e) => onDragOverColumn?.(e, category)}
      onDragLeave={(e) => onDragLeaveColumn?.(e, category)}
      onDrop={(e) => onDropOnColumn?.(e, category)}
      className={`flex flex-col rounded-2xl p-4 sm:p-5 min-h-[240px] md:min-h-[380px] transition-colors duration-150 ${
        isImportant ? 'important-column' : 'unimportant-column'
      } ${isDragOver ? 'drag-over' : ''}`}
      aria-labelledby={`${category}-heading`}
    >
      {/* Column Header */}
      <div
        className="flex items-center justify-between mb-4 pb-3"
        style={{ borderBottom: '1px solid var(--divider-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{
              backgroundColor: isImportant
                ? 'var(--important-accent)'
                : 'var(--unimportant-accent)',
            }}
            aria-hidden="true"
          />
          <h2
            id={`${category}-heading`}
            className="text-[1.02rem] font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {tasks.length > 0 && remainingCount !== tasks.length && (
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {remainingCount} left
            </span>
          )}
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
            style={{
              backgroundColor: 'var(--pill-bg)',
              border: '1px solid var(--pill-border)',
              color: 'var(--text-secondary)',
            }}
          >
            {tasks.length}
          </span>
        </div>
      </div>

      {/* Task List */}
      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col justify-center">
          <EmptyState
            icon={Inbox}
            compact
            title={`No ${isImportant ? 'important' : 'unimportant'} tasks`}
            description={
              isImportant
                ? 'Add a task above or drag one here to prioritize it.'
                : 'Drop lower-priority tasks here to stay focused.'
            }
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5 flex-1 min-h-[140px]">
          {tasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              isFirst={idx === 0}
              isLast={idx === tasks.length - 1}
              isDragging={draggedTaskId === task.id}
              isDropBefore={
                dropTarget?.taskId === task.id && dropTarget?.position === 'before'
              }
              isDropAfter={
                dropTarget?.taskId === task.id && dropTarget?.position === 'after'
              }
              onToggle={onToggle}
              onUpdateTitle={onUpdateTitle}
              onDelete={onDelete}
              onMoveCategory={onMoveCategory}
              onStep={onStep}
              onDragStart={onDragStart}
              onDragOver={onDragOverCard}
              onDragEnd={onDragEnd}
              onDrop={onDropOnCard}
              onTouchDragStart={onTouchDragStart}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
