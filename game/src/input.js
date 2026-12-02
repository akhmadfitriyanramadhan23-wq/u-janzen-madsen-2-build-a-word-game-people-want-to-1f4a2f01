// Keyboard and mouse input for the forge: typing goes to the guess box, Enter forges,
// Escape clears, H reopens the rules, P pauses. Clicking an ore tile types its letter
// (a used-up letter still types, so the player can see why a word fails).
export function createInput(handlers) {
  const input = document.getElementById('guessInput');
  const forgeBtn = document.getElementById('forgeBtn');
  const clearBtn = document.getElementById('clearBtn');
  const tiles = document.getElementById('oreTiles');

  function submit() {
    const value = input.value;
    if (!value.trim()) return;
    handlers.onForge(value);
    input.value = '';
    input.focus();
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      input.value = '';
      handlers.onClear();
    }
  });
  input.addEventListener('input', () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '');
    handlers.onType(input.value);
  });
  forgeBtn.addEventListener('click', submit);
  clearBtn.addEventListener('click', () => {
    input.value = '';
    handlers.onClear();
    input.focus();
  });
  tiles.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (!tile) return;
    input.value = (input.value + tile.dataset.letter).slice(0, 10).toUpperCase();
    handlers.onType(input.value);
    input.focus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'h' || event.key === 'H') handlers.onHelp();
    else if (event.key === 'p' || event.key === 'P') handlers.onPause();
  });

  return {
    focus() {
      input.focus();
    },
    clear() {
      input.value = '';
    },
    value() {
      return input.value;
    },
  };
}
