export class InputHandler {
    constructor() {
        this.direction = { x: 0, y: 0 };
        this.nextDirection = { x: 0, y: 0 };
        this.gridSize = 20; // Default grid size
        // Predicate: is the sim live enough to accept steering? Set in init(); a
        // permissive default keeps unit tests that drive input directly working.
        this.canSteer = () => true;
    }

    init(gridSize, onFirstInput, onDialogAdvance, onAction, onSpeedChange, canSteer) {
        this.gridSize = gridSize;
        if (canSteer) this.canSteer = canSteer;
        window.addEventListener('keydown', (e) => this.handleKeyDown(e, onFirstInput, onDialogAdvance, onAction, onSpeedChange));
    }

    handleKeyDown(e, onFirstInput, onDialogAdvance, onAction, onSpeedChange) {
        // A Space/Enter that DISMISSES a dialog (or releases the terminal latch) is
        // consumed — it must not also fire the gameplay action on the same press. (That
        // auto-triggered 2-Bit's consent the instant you closed his offer.) The consumed
        // flag ALSO reaches onFirstInput: the same press must not requestSkip() the NEXT
        // queued log the release just started typing (a one-Space skip-through).
        //
        // AN AUTO-REPEAT IS NOT A PRESS. While a key is held the browser keeps firing
        // keydown (e.repeat === true), and every one of them used to count as a fresh
        // Space: a held key walked a whole dialog at one line per repeat and popped the
        // terminal's release latch the instant a log finished — "text stops the game"
        // only held if you happened to let go. Advancing text takes a NEW press.
        let consumed = false;
        if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) {
            if (onDialogAdvance) consumed = !!onDialogAdvance();
            if (!consumed && onAction) onAction();
        }

        // Wake/skip FIRST, so a key pressed on the START or DEAD screen flips the state
        // to PLAYING before the steering check below — otherwise that same press
        // couldn't also set the initial direction. The event rides along so the engine
        // can tell a real press from a held key's repeat (see GameEngine._continueKeyOk).
        if (onFirstInput) onFirstInput(consumed, e);

        // Steering + gear only while the sim is actually live. This drops keys pressed
        // during a dialog / pause / terminal print / module-install freeze, which used
        // to buffer silently and fire the instant play resumed (an unexpected turn or a
        // sneaked-through gear change).
        if (!this.canSteer()) return;

        // Normalize single-character keys so WASD works regardless of CapsLock / Shift
        // (arrow keys are multi-character and pass through unchanged).
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        switch (key) {
            case 'ArrowUp':
            case 'w':
                if (this.direction.y === 0) this.nextDirection = { x: 0, y: -this.gridSize };
                else if (this.direction.y < 0 && onSpeedChange) onSpeedChange(1);
                else if (this.direction.y > 0 && onSpeedChange) onSpeedChange(-1);
                break;
            case 'ArrowDown':
            case 's':
                if (this.direction.y === 0) this.nextDirection = { x: 0, y: this.gridSize };
                else if (this.direction.y > 0 && onSpeedChange) onSpeedChange(1);
                else if (this.direction.y < 0 && onSpeedChange) onSpeedChange(-1);
                break;
            case 'ArrowLeft':
            case 'a':
                if (this.direction.x === 0) this.nextDirection = { x: -this.gridSize, y: 0 };
                else if (this.direction.x < 0 && onSpeedChange) onSpeedChange(1);
                else if (this.direction.x > 0 && onSpeedChange) onSpeedChange(-1);
                break;
            case 'ArrowRight':
            case 'd':
                if (this.direction.x === 0) this.nextDirection = { x: this.gridSize, y: 0 };
                else if (this.direction.x > 0 && onSpeedChange) onSpeedChange(1);
                else if (this.direction.x < 0 && onSpeedChange) onSpeedChange(-1);
                break;
        }
    }

    updateDirection() {
        if (this.nextDirection.x !== 0 || this.nextDirection.y !== 0) {
            this.direction = { ...this.nextDirection };
            return true;
        }
        return false;
    }

    reset() {
        this.direction = {x: 0, y: 0};
        this.nextDirection = {x: 0, y: 0};
    }
}
