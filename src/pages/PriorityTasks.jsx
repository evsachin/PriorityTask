import { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/layout/Header';
import { TaskForm } from '../components/priority/TaskForm';
import { TaskColumn } from '../components/priority/TaskColumn';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function PriorityTasks() {
  const {
    importantTasks,
    unimportantTasks,
    priorityStats,
    addTask,
    toggleTask,
    updateTaskTitle,
    deleteTask,
    moveTaskToCategory,
    stepTaskInCategory,
  } = useApp();

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCategory, setDragOverCategory] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);

  const touchStateRef = useRef({
    active: false,
    taskId: null,
    ghostEl: null,
    offsetX: 0,
    offsetY: 0,
    overCategory: null,
    dropTarget: null,
  });

  const resetDragState = useCallback(() => {
    setDraggedTaskId(null);
    setDragOverCategory(null);
    setDropTarget(null);
  }, []);

  /* --- Desktop HTML5 Drag & Drop --- */
  const handleDragStart = (e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOverCard = (e, targetTaskId, category) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedTaskId || draggedTaskId === targetTaskId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';

    setDragOverCategory(category);
    setDropTarget({ taskId: targetTaskId, position });
  };

  const handleDragOverColumn = (e, category) => {
    e.preventDefault();
    if (!draggedTaskId) return;
    setDragOverCategory(category);
  };

  const handleDragLeaveColumn = (e, category) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    if (dragOverCategory === category) {
      setDragOverCategory(null);
      setDropTarget(null);
    }
  };

  const handleDropOnCard = (e, targetTaskId, category) => {
    e.preventDefault();
    e.stopPropagation();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (id && id !== targetTaskId) {
      const rect = e.currentTarget.getBoundingClientRect();
      const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      moveTaskToCategory(id, category, targetTaskId, position);
    }
    resetDragState();
  };

  const handleDropOnColumn = (e, category) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (id) {
      moveTaskToCategory(id, category, dropTarget?.taskId || null, dropTarget?.position || 'before');
    }
    resetDragState();
  };

  /* --- Mobile Touch Drag & Drop (via Drag Handle) --- */
  const handleTouchDragStart = (e, task) => {
    const touch = e.touches[0];
    if (!touch) return;
    const cardEl = e.currentTarget.closest('[data-task-id]');
    if (!cardEl) return;

    const rect = cardEl.getBoundingClientRect();
    const ghost = cardEl.cloneNode(true);
    ghost.classList.add('touch-drag-ghost');
    ghost.style.width = `${rect.width}px`;
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    document.body.appendChild(ghost);

    touchStateRef.current = {
      active: true,
      taskId: task.id,
      ghostEl: ghost,
      offsetX: touch.clientX - rect.left,
      offsetY: touch.clientY - rect.top,
      overCategory: task.category,
      dropTarget: null,
    };

    setDraggedTaskId(task.id);
    setDragOverCategory(task.category);
  };

  useEffect(() => {
    const handleTouchMove = (e) => {
      const state = touchStateRef.current;
      if (!state.active || !state.ghostEl) return;
      const touch = e.touches[0];
      if (!touch) return;

      e.preventDefault();
      state.ghostEl.style.left = `${touch.clientX - state.offsetX}px`;
      state.ghostEl.style.top = `${touch.clientY - state.offsetY}px`;

      const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
      const columnEl = elUnder?.closest('[data-column-category]');
      const cardEl = elUnder?.closest('[data-task-id]');

      const nextCategory = columnEl?.getAttribute('data-column-category') || null;
      let nextDropTarget = null;

      if (cardEl) {
        const targetId = cardEl.getAttribute('data-task-id');
        if (targetId && targetId !== state.taskId) {
          const rect = cardEl.getBoundingClientRect();
          const position = touch.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          nextDropTarget = { taskId: targetId, position };
        }
      }

      state.overCategory = nextCategory;
      state.dropTarget = nextDropTarget;
      setDragOverCategory(nextCategory);
      setDropTarget(nextDropTarget);
    };

    const handleTouchEnd = () => {
      const state = touchStateRef.current;
      if (!state.active) return;

      if (state.ghostEl && state.ghostEl.parentNode) {
        state.ghostEl.parentNode.removeChild(state.ghostEl);
      }

      if (state.overCategory && state.taskId) {
        moveTaskToCategory(
          state.taskId,
          state.overCategory,
          state.dropTarget?.taskId || null,
          state.dropTarget?.position || 'before'
        );
      }

      touchStateRef.current = {
        active: false,
        taskId: null,
        ghostEl: null,
        offsetX: 0,
        offsetY: 0,
        overCategory: null,
        dropTarget: null,
      };
      resetDragState();
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [moveTaskToCategory, resetDragState]);

  const subtitle =
    priorityStats.total === 0
      ? 'Organize your day. Focus on what matters.'
      : `${priorityStats.totalCompleted} of ${priorityStats.total} completed · Drag tasks between columns or use move buttons on mobile.`;

  return (
    <div>
      <Header
        title="Priority Tasks"
        subtitle={subtitle}
        centered
      />

      <TaskForm onAddTask={addTask} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <TaskColumn
          category="important"
          title="Important Tasks"
          tasks={importantTasks}
          isDragOver={dragOverCategory === 'important'}
          draggedTaskId={draggedTaskId}
          dropTarget={dragOverCategory === 'important' ? dropTarget : null}
          onToggle={toggleTask}
          onUpdateTitle={updateTaskTitle}
          onDelete={setTaskToDelete}
          onMoveCategory={moveTaskToCategory}
          onStep={stepTaskInCategory}
          onDragStart={handleDragStart}
          onDragOverCard={handleDragOverCard}
          onDragOverColumn={handleDragOverColumn}
          onDragLeaveColumn={handleDragLeaveColumn}
          onDragEnd={resetDragState}
          onDropOnCard={handleDropOnCard}
          onDropOnColumn={handleDropOnColumn}
          onTouchDragStart={handleTouchDragStart}
        />

        <TaskColumn
          category="unimportant"
          title="Unimportant Tasks"
          tasks={unimportantTasks}
          isDragOver={dragOverCategory === 'unimportant'}
          draggedTaskId={draggedTaskId}
          dropTarget={dragOverCategory === 'unimportant' ? dropTarget : null}
          onToggle={toggleTask}
          onUpdateTitle={updateTaskTitle}
          onDelete={setTaskToDelete}
          onMoveCategory={moveTaskToCategory}
          onStep={stepTaskInCategory}
          onDragStart={handleDragStart}
          onDragOverCard={handleDragOverCard}
          onDragOverColumn={handleDragOverColumn}
          onDragLeaveColumn={handleDragLeaveColumn}
          onDragEnd={resetDragState}
          onDropOnCard={handleDropOnCard}
          onDropOnColumn={handleDropOnColumn}
          onTouchDragStart={handleTouchDragStart}
        />
      </div>

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete task?"
        description={
          taskToDelete
            ? `Remove "${taskToDelete.title}" from your priority list?`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (taskToDelete) deleteTask(taskToDelete.id);
          setTaskToDelete(null);
        }}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
