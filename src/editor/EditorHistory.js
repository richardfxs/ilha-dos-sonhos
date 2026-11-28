/**
 * Pilha de Desfazer / Refazer (Command Pattern) para o Editor de Mundo.
 */
export class EditorHistory {
  constructor(maxSteps = 100) {
    this.maxSteps = maxSteps;
    this.undoStack = [];
    this.redoStack = [];
    this._listeners = new Set();
    this._busy = false;
  }

  push(command) {
    if (!command || typeof command.undo !== 'function' || typeof command.redo !== 'function') {
      return;
    }
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxSteps) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
    this._notify();
  }

  async undo() {
    if (this._busy || this.undoStack.length === 0) return false;
    this._busy = true;
    try {
      const cmd = this.undoStack.pop();
      await cmd.undo();
      this.redoStack.push(cmd);
      this._notify();
      return true;
    } finally {
      this._busy = false;
    }
  }

  async redo() {
    if (this._busy || this.redoStack.length === 0) return false;
    this._busy = true;
    try {
      const cmd = this.redoStack.pop();
      await cmd.redo();
      this.undoStack.push(cmd);
      this._notify();
      return true;
    } finally {
      this._busy = false;
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  clear() {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this._notify();
  }

  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _notify() {
    const state = {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      undoLabel: this.undoStack.length ? this.undoStack[this.undoStack.length - 1].label : '',
      redoLabel: this.redoStack.length ? this.redoStack[this.redoStack.length - 1].label : ''
    };
    for (const fn of this._listeners) fn(state);
  }
}
