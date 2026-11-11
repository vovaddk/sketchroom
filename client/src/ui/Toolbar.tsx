import { TOOLS, type Tool } from '../model/tools';
import { Icon } from './icons';

interface ToolbarProps {
  tool: Tool;
  onTool: (tool: Tool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  canDelete: boolean;
  onDelete: () => void;
}

/** The keycap slab: each tool is a key engraved with its shortcut. */
export function Toolbar({ tool, onTool, canUndo, canRedo, onUndo, onRedo, canDelete, onDelete }: ToolbarProps) {
  return (
    <nav className="slab" aria-label="Tools">
      <div className="slab-keys" role="radiogroup" aria-label="Drawing tool">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={tool === t.id}
            className="key"
            title={`${t.label} (${t.key})`}
            onClick={() => onTool(t.id)}
          >
            <Icon name={t.id} />
            <kbd className="key-legend" aria-hidden="true">{t.key}</kbd>
            <span className="visually-hidden">{t.label}</span>
          </button>
        ))}
      </div>
      <div className="slab-keys slab-actions">
        <button type="button" className="key key-action" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
          <Icon name="undo" />
          <span className="visually-hidden">Undo</span>
        </button>
        <button type="button" className="key key-action" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={onRedo}>
          <Icon name="redo" />
          <span className="visually-hidden">Redo</span>
        </button>
        <button type="button" className="key key-action" title="Delete selection (Del)" disabled={!canDelete} onClick={onDelete}>
          <Icon name="trash" />
          <span className="visually-hidden">Delete selection</span>
        </button>
      </div>
    </nav>
  );
}
