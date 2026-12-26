import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, History, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/layout/Header';
import { DailyProgress } from '../components/checklist/DailyProgress';
import { ChecklistForm } from '../components/checklist/ChecklistForm';
import { ChecklistCategory } from '../components/checklist/ChecklistCategory';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { getGreeting, formatDisplayDate } from '../utils/dateUtils';

export function DailyChecklist() {
  const { checklist } = useApp();
  const {
    todayKey,
    categories,
    todayItems,
    todayCompletedIds,
    todayStats,
    toggleItemCompletion,
    addChecklistItem,
    updateChecklistItem,
    deleteChecklistItem,
    moveChecklistItem,
    reorderChecklistItem,
    addCategory,
    updateCategory,
    deleteCategory,
    resetToDefaultChecklist,
  } = checklist;

  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [categoryError, setCategoryError] = useState('');
  const [selectedCategoryForForm, setSelectedCategoryForForm] = useState('');
  const [itemToDelete, setItemToDelete] = useState(null);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);

  // Drag & drop state
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverCategoryId, setDragOverCategoryId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);

  const completedSet = useMemo(() => new Set(todayCompletedIds), [todayCompletedIds]);

  const itemsByCategory = useMemo(() => {
    const map = {};
    categories.forEach((cat) => {
      map[cat.id] = [];
    });
    todayItems.forEach((item) => {
      if (!map[item.categoryId]) {
        map[item.categoryId] = [];
      }
      map[item.categoryId].push(item);
    });
    return map;
  }, [categories, todayItems]);

  const handleAddCategory = (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError('Enter a category name.');
      return;
    }
    const created = addCategory(trimmed);
    if (created) {
      setSelectedCategoryForForm(created.id);
    }
    setNewCategoryName('');
    setCategoryError('');
    setShowAddCategory(false);
  };

  /* --- Drag & Drop Handlers --- */
  const resetDrag = () => {
    setDraggedId(null);
    setDragOverCategoryId(null);
    setDropTarget(null);
  };

  const handleDragStart = (e, id) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragOverItem = (e, targetItemId, categoryId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedId || draggedId === targetItemId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDragOverCategoryId(categoryId);
    setDropTarget({ itemId: targetItemId, position });
  };

  const handleDragOverCategory = (e, categoryId) => {
    e.preventDefault();
    if (!draggedId) return;
    setDragOverCategoryId(categoryId);
  };

  const handleDropOnItem = (e, targetItemId, categoryId) => {
    e.preventDefault();
    e.stopPropagation();
    const id = draggedId || e.dataTransfer.getData('text/plain');
    if (id && id !== targetItemId) {
      const rect = e.currentTarget.getBoundingClientRect();
      const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      reorderChecklistItem(id, targetItemId, categoryId, position);
    }
    resetDrag();
  };

  const handleDropOnCategory = (e, categoryId) => {
    e.preventDefault();
    const id = draggedId || e.dataTransfer.getData('text/plain');
    if (id) {
      reorderChecklistItem(
        id,
        dropTarget?.itemId || null,
        categoryId,
        dropTarget?.position || 'before'
      );
    }
    resetDrag();
  };

  const eyebrow = `${getGreeting()} · ${formatDisplayDate(todayKey)}`;

  return (
    <div>
      <Header
        eyebrow={eyebrow}
        title="Daily Checklist"
        subtitle="Small actions. Consistent progress."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowAddCategory((prev) => !prev)}
              className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>New Category</span>
            </button>
            <Link
              to="/history"
              className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium no-underline"
            >
              <History className="h-3.5 w-3.5" />
              <span>History</span>
            </Link>
          </>
        }
      />

      <DailyProgress
        completed={todayStats.completed}
        total={todayStats.total}
        percentage={todayStats.percentage}
      />

      {/* Add Category inline form */}
      {showAddCategory && (
        <form
          onSubmit={handleAddCategory}
          className="ff-surface rounded-2xl p-4 mb-5"
          noValidate
        >
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => {
                setNewCategoryName(e.target.value);
                if (categoryError) setCategoryError('');
              }}
              placeholder="Category name (e.g. Fitness, Reading)..."
              maxLength={60}
              autoFocus
              className="ff-input flex-1 rounded-[10px] px-3.5 py-2 text-sm"
              aria-label="New category name"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="ff-btn-primary rounded-[10px] px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddCategory(false);
                  setNewCategoryName('');
                  setCategoryError('');
                }}
                className="ff-btn-secondary rounded-[10px] px-3.5 py-2 text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
          {categoryError && (
            <p className="mt-2 text-xs font-medium" style={{ color: 'var(--important-accent)' }}>
              {categoryError}
            </p>
          )}
        </form>
      )}

      {/* Add Checklist Item Form */}
      <div className="mb-6" id="checklist-add-form">
        <ChecklistForm
          key={selectedCategoryForForm || 'default'}
          categories={categories}
          defaultCategoryId={selectedCategoryForForm}
          onSubmit={(values) => {
            addChecklistItem(values);
          }}
        />
      </div>

      {/* Category Lists */}
      {todayItems.length === 0 && categories.length <= 1 ? (
        <EmptyState
          icon={RotateCcw}
          title="Your daily checklist is empty"
          description="Add your own habits above, or load the starter routine template to customize."
          action={
            <button
              type="button"
              onClick={() => setShowRestoreConfirm(true)}
              className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Load sample routine</span>
            </button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {categories.map((category) => (
            <ChecklistCategory
              key={category.id}
              category={category}
              items={itemsByCategory[category.id] || []}
              allCategories={categories}
              completedSet={completedSet}
              canDeleteCategory={categories.length > 1}
              draggedId={draggedId}
              dropTarget={dropTarget}
              isCategoryDragOver={dragOverCategoryId === category.id && draggedId !== null}
              onToggleItem={(itemId) => toggleItemCompletion(itemId, todayKey)}
              onUpdateItem={updateChecklistItem}
              onDeleteItem={setItemToDelete}
              onMoveItem={moveChecklistItem}
              onRenameCategory={updateCategory}
              onDeleteCategory={setCategoryToDelete}
              onQuickAdd={(catId) => {
                setSelectedCategoryForForm(catId);
                document
                  .getElementById('checklist-add-form')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onDragStart={handleDragStart}
              onDragOverItem={handleDragOverItem}
              onDragOverCategory={handleDragOverCategory}
              onDragEnd={resetDrag}
              onDropOnItem={handleDropOnItem}
              onDropOnCategory={handleDropOnCategory}
            />
          ))}
        </div>
      )}

      {/* Delete Item Confirmation */}
      <ConfirmDialog
        open={Boolean(itemToDelete)}
        title="Delete checklist item?"
        description={
          itemToDelete
            ? `Remove "${itemToDelete.title}" from your checklist? Previous days' history will be kept.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (itemToDelete) deleteChecklistItem(itemToDelete.id);
          setItemToDelete(null);
        }}
        onCancel={() => setItemToDelete(null)}
      />

      {/* Delete Category Confirmation */}
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Delete category?"
        description={
          categoryToDelete
            ? `Delete "${categoryToDelete.name}" and all items inside it? Past history snapshots remain safe.`
            : ''
        }
        confirmLabel="Delete category"
        danger
        onConfirm={() => {
          if (categoryToDelete) deleteCategory(categoryToDelete.id);
          setCategoryToDelete(null);
        }}
        onCancel={() => setCategoryToDelete(null)}
      />

      {/* Restore sample checklist confirmation */}
      <ConfirmDialog
        open={showRestoreConfirm}
        title="Load sample routine?"
        description="This will replace your current checklist template with the sample Morning, Work & Learning, Health, and Evening categories."
        confirmLabel="Load sample"
        danger={false}
        onConfirm={() => {
          resetToDefaultChecklist();
          setShowRestoreConfirm(false);
        }}
        onCancel={() => setShowRestoreConfirm(false)}
      />
    </div>
  );
}
