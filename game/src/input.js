// Keyboard and mouse state. The game polls this each frame instead of
// listening for events inside its systems, which keeps every system testable
// and makes "pressed this frame" (for crafting keys) distinct from "held"
// (for gathering and sprinting).

export class Input {
  constructor() {
    this.held = new Set();
    this.pressedNow = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseHeld = false;
    this.mouseClicked = false;
    this.anyKey = false;
  }

  attach(canvas) {
    window.addEventListener('keydown', (event) => {
      if (!event.repeat) {
        this.pressedNow.add(event.code);
        this.anyKey = true;
      }
      this.held.add(event.code);
      // Keep the page from scrolling on the keys the game uses.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouseHeld = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = event.clientX - rect.left;
      this.mouseY = event.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouseHeld = true;
        this.mouseClicked = true;
        this.anyKey = true;
      }
    });
    // A right-click over the canvas should never tear the player out of the
    // game with a context menu mid-fight.
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouseHeld = false;
    });
  }

  down(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressedNow.has(code);
  }

  /** The WASD/arrows direction as a unit vector; {x:0,y:0} when still. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.down('ShiftLeft') || this.down('ShiftRight');
  }

  /** Clear the per-frame edges. Called once at the end of each frame. */
  endFrame() {
    this.pressedNow.clear();
    this.mouseClicked = false;
    this.anyKey = false;
  }
}
