/**
 * Registro extensível de sistemas futuros (combate, inventário, missões, diálogo, áudio)
 * preparado para evolução do Action RPG sem acoplar o núcleo atual.
 */
export class SystemsRegistry {
  constructor(bus) {
    this.bus = bus;
    this.systems = new Map();
  }

  register(name, systemInstance) {
    this.systems.set(name, systemInstance);
    if (typeof systemInstance.init === 'function') {
      systemInstance.init(this.bus);
    }
  }

  get(name) {
    return this.systems.get(name);
  }

  update(dt, elapsed, ...args) {
    for (const sys of this.systems.values()) {
      if (typeof sys.update === 'function') sys.update(dt, elapsed, ...args);
    }
  }
}
