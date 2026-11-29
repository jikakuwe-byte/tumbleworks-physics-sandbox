// The tools and the pointer: what each click does, and the keys. The game
// itself (main.js) owns what a tool does to the world; this file only owns
// which tool is picked and where the pointer is, in logical coordinates.

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1' },
  { id: 'ball', name: 'Ball', key: '2' },
  { id: 'bouncy', name: 'Bouncy', key: '3' },
  { id: 'crate', name: 'Crate', key: '4' },
  { id: 'plank', name: 'Plank', key: '5' },
  { id: 'wheel', name: 'Wheel', key: '6' },
  { id: 'bomb', name: 'Bomb', key: '7' },
  { id: 'heavy', name: 'Wrecking', key: '8' },
  { id: 'pin', name: 'Pin', key: '9' },
  { id: 'erase', name: 'Erase', key: '0' },
];

/**
 * Wire the canvas pointer and the keyboard to the game.
 * `actions` is what the game does with a pointer event:
 * pointerDown(tool, x, y), pointerMove(x, y, down), pointerUp(x, y),
 * keyPause(), keyClear(), keyReset(), keyMute(), onToolChange(tool).
 */
export function createInput(canvas, toLogical, actions) {
  let tool = 'grab';
  let down = false;

  function setTool(next) {
    if (!TOOLS.some((t) => t.id === next)) return;
    tool = next;
    if (typeof actions.onToolChange === 'function') actions.onToolChange(tool);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    down = true;
    const { x, y } = point(event);
    actions.pointerDown(tool, x, y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = point(event);
    actions.pointerMove(x, y, down);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!down) return;
    down = false;
    const { x, y } = point(event);
    actions.pointerUp(x, y);
  });
  canvas.addEventListener('pointercancel', () => {
    down = false;
    actions.pointerUp(0, 0);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const found = TOOLS.find((t) => t.key === event.key);
    if (found) {
      setTool(found.id);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      actions.keyPause();
    } else if (event.key === 'c' || event.key === 'C') actions.keyClear();
    else if (event.key === 'r' || event.key === 'R') actions.keyReset();
    else if (event.key === 'm' || event.key === 'M') actions.keyMute();
  });

  return {
    get tool() {
      return tool;
    },
    setTool,
  };
}
