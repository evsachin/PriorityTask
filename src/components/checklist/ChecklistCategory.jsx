import { useState } from 'react';
import { Pencil, Trash2, Check, X, Plus } from 'lucide-react';
import { ChecklistItem } from './ChecklistItem';
import { ProgressBar } from '../common/ProgressBar';

export function ChecklistCategory({
  category,
  items,
  allCategories,
  completedSet,
  canDeleteCategory,
  draggedId,
  dropTarget,
  isCategoryDragOver,
  onToggleItem,
  onUpdateItem,
  onDeleteItem,
  onMoveItem,
  onRenameCategory,
  onDeleteCategory,
  onQuickAdd,
  onDragStart,
  onDragOverItem,
  onDragOverCategory,
  onDragEnd,
  onDropOnItem,
  onDropOnCategory,
}) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(category.name);

  const completedCount = items.filter((item) => completedSet.has(item.id)).length;
  const totalCount = items.length;
  const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== category.name) {
      onRenameCategory(category.id, trimmed);
    } else {
      setDraftName(category.name);
    }
    setRenaming(false);
  };

  return (
    <section
      onDragOver={(e) => onDragOverCategory?.(e, category.id)}
      onDrop={(e) => onDropOnCategory?.(e, category.id)}
      className="ff-surface rounded-2xl p-4 sm:p-5 transition-colors"
      style={
        isCategoryDragOver
          ? {
              borderColor: 'var(--unimportant-accent)',
              backgroundColor: 'var(--unimportant-drop-bg)',
            }
          : undefined
      }
    >
      {/* Category Header */}
      <div
        className="flex items-center justify-between gap-2 pb-3 mb-3"
        style={{ borderBottom: '1px solid var(--divider-subtle)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {renaming ? (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') {
                    setDraftName(category.name);
                    setRenaming(false);
                  }
                }}
                maxLength={60}
                autoFocus
                className="ff-input rounded-lg px-2.5 py-1 text-sm font-semibold flex-1 min-w-0"
              />
              <button
                type="button"
                onClick={commitRename}
                className="ff-icon-btn h-7 w-7"
                style={{ color: 'var(--success-accent)' }}
                aria-label="Save category name"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(category.name);
                  setRenaming(false);
                }}
                className="ff-icon-btn h-7 w-7"
                aria-label="Cancel renaming"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <h2
                className="text-[1.02rem] font-semibold truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {category.name}
              </h2>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shrink-0"
                style={{
                  backgroundColor:
                    totalCount > 0 && completedCount === totalCount
                      ? 'var(--success-soft)'
                      : 'var(--pill-bg)',
                  color:
                    totalCount > 0 && completedCount === totalCount
                      ? 'var(--success-accent)'
                      : 'var(--text-secondary)',
                  border: '1px solid var(--pill-border)',
                }}
              >
                {completedCount}/{totalCount}
              </span>
            </>
          )}
        </div>

        {!renaming && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onQuickAdd?.(category.id)}
              className="ff-icon-btn h-7 w-7"
              title="Add item to this category"
              aria-label={`Add item to ${category.name}`}
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftName(category.name);
                setRenaming(true);
              }}
              className="ff-icon-btn h-7 w-7"
              title="Rename category"
              aria-label={`Rename ${category.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {canDeleteCategory && (
              <button
                type="button"
                onClick={() => onDeleteCategory(category)}
                className="ff-icon-btn ff-icon-btn-danger h-7 w-7"
                title="Delete category"
                aria-label={`Delete ${category.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {totalCount > 0 && (
        <div className="mb-3">
          <ProgressBar
            value={percentage}
            height="h-1.5"
            label={`${category.name} progress`}
          />
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="rounded-[11px] border border-dashed px-4 py-6 text-center text-xs"
          style={{
            borderColor: 'var(--empty-border)',
            color: 'var(--text-muted)',
          }}
        >
          No items in this category yet.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item, idx) => (
            <ChecklistItem
              key={item.id}
              item={item}
              completed={completedSet.has(item.id)}
              categories={allCategories}
              isFirst={idx === 0}
              isLast={idx === items.length - 1}
              isDragging={draggedId === item.id}
              isDropBefore={
                dropTarget?.itemId === item.id && dropTarget?.position === 'before'
              }
              isDropAfter={
                dropTarget?.itemId === item.id && dropTarget?.position === 'after'
              }
              onToggle={onToggleItem}
              onUpdate={onUpdateItem}
              onDelete={onDeleteItem}
              onMove={onMoveItem}
              onDragStart={onDragStart}
              onDragOver={onDragOverItem}
              onDragEnd={onDragEnd}
              onDrop={onDropOnItem}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
