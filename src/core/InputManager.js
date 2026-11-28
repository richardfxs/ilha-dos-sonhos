/**
 * Gerenciador de entrada focado exclusivamente em ponteiro/mouse/toque.
 * Não implementa movimentação por WASD conforme especificação do projeto.
 */
export class InputManager {
  constructor(domElement, bus) {
    this.dom = domElement;
    this.bus = bus;
    this.enabled = true;
    this.pointerNDC = { x: 0, y: 0 };
    this.isLeftDown = false;
    this.isRightDragging = false;
    this.isMiddleDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.dragDist = 0;
    this.activeTouches = new Map();
    this.lastPinchDist = null;
    this._moveHoldTimer = 0;

    this._bind();
  }

  _updateNDC(clientX, clientY) {
    const rect = this.dom.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  _bind() {
    this.dom.addEventListener('contextmenu', (e) => e.preventDefault());

    this.dom.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this._updateNDC(e.clientX, e.clientY);
      this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (e.pointerType === 'touch') {
        if (this.activeTouches.size === 1) {
          this.isLeftDown = true;
          this.lastX = e.clientX;
          this.lastY = e.clientY;
          this.dragDist = 0;
        } else if (this.activeTouches.size === 2) {
          this.isLeftDown = false;
          this.lastPinchDist = this._getPinchDist();
        }
        return;
      }

      if (e.button === 0) {
        this.isLeftDown = true;
        this.dragDist = 0;
        this.bus.emit('input:moveClick', { ...this.pointerNDC, continuous: false });
      } else if (e.button === 2) {
        this.isRightDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else if (e.button === 1) {
        this.isMiddleDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      this._updateNDC(e.clientX, e.clientY);

      if (e.pointerType === 'touch' && this.activeTouches.has(e.pointerId)) {
        const prev = this.activeTouches.get(e.pointerId);
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.activeTouches.size === 2) {
          const dist = this._getPinchDist();
          if (this.lastPinchDist !== null) {
            this.bus.emit('camera:zoom', (this.lastPinchDist - dist) * 0.06);
          }
          this.lastPinchDist = dist;
          this.bus.emit('camera:orbit', { dx: dx * 0.6, dy: dy * 0.6 });
          return;
        }
        this.dragDist += Math.hypot(dx, dy);
      }

      if (this.isRightDragging || this.isMiddleDragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.bus.emit('camera:orbit', { dx, dy });
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.enabled) return;
      this._updateNDC(e.clientX, e.clientY);
      if (e.pointerType === 'touch') {
        if (this.activeTouches.size === 1 && this.isLeftDown && this.dragDist < 12) {
          this.bus.emit('input:moveClick', { ...this.pointerNDC, continuous: false });
        }
        this.activeTouches.delete(e.pointerId);
        if (this.activeTouches.size < 2) this.lastPinchDist = null;
        this.isLeftDown = false;
        return;
      }

      if (e.button === 0) this.isLeftDown = false;
      if (e.button === 2) this.isRightDragging = false;
      if (e.button === 1) this.isMiddleDragging = false;
    });

    this.dom.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.bus.emit('camera:zoom', Math.sign(e.deltaY) * 2.0);
    }, { passive: false });

    // Atalhos utilitários e slots de habilidades Q/W/E/R (sem movimentação WASD)
    const skillKeyMap = { Q: 0, W: 1, E: 2, R: 3 };
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const upper = (e.key || '').toUpperCase();
      if (upper in skillKeyMap) {
        e.preventDefault();
        this.bus.emit('input:skillSlot', {
          slotIndex: skillKeyMap[upper],
          key: upper,
          pointerNDC: { ...this.pointerNDC }
        });
        return;
      }
      if (upper === 'C') this.bus.emit('camera:reset');
      if (upper === 'M') this.bus.emit('ui:toggleMinimap');
    });
  }

  _getPinchDist() {
    const pts = [...this.activeTouches.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  update(dt) {
    if (!this.enabled) {
      this.isLeftDown = false;
      this.isRightDragging = false;
      this.isMiddleDragging = false;
      this._moveHoldTimer = 0;
      return;
    }
    if (this.isLeftDown && this.activeTouches.size <= 1) {
      this._moveHoldTimer += dt;
      if (this._moveHoldTimer >= 0.12) {
        this._moveHoldTimer = 0;
        this.bus.emit('input:moveClick', { ...this.pointerNDC, continuous: true });
      }
    } else {
      this._moveHoldTimer = 0;
    }
  }
}
