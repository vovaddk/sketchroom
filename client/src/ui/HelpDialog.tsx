import { useEffect, useRef } from 'react';
import { TOOLS } from '../model/tools';

const OTHER_SHORTCUTS: [string, string][] = [
  ['Space + drag, middle mouse', 'Pan'],
  ['Wheel, pinch', 'Zoom at pointer'],
  ['Shift + wheel', 'Pan sideways'],
  ['Ctrl + = / Ctrl + - / Ctrl + 0', 'Zoom in / out / reset'],
  ['1 – 6', 'Pick ink'],
  ['Shift + drag', 'Square or circle'],
  ['Shift + click', 'Add to selection'],
  ['Ctrl + A', 'Select all'],
  ['Delete', 'Delete selection'],
  ['Ctrl + Z / Ctrl + Shift + Z', 'Undo / redo your edits'],
  ['Double-click text', 'Edit text'],
  ['Esc', 'Clear selection, finish text'],
];

/** Native modal dialog: focus trapping and Esc-to-close come from the platform. */
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="help"
      aria-labelledby="help-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="help-body">
        <h2 id="help-title">Keyboard shortcuts</h2>
        <div className="help-columns">
          <dl>
            {TOOLS.map((t) => (
              <div key={t.id} className="help-row">
                <dt>
                  <kbd>{t.key}</kbd>
                </dt>
                <dd>{t.label}</dd>
              </div>
            ))}
          </dl>
          <dl>
            {OTHER_SHORTCUTS.map(([keys, action]) => (
              <div key={keys} className="help-row">
                <dt>
                  <kbd>{keys}</kbd>
                </dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
        </div>
        <button type="button" className="pill-button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
