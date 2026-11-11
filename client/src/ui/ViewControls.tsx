import { Icon } from './icons';

interface ViewControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onHelp: () => void;
}

export function ViewControls({ zoom, onZoomIn, onZoomOut, onReset, onHelp }: ViewControlsProps) {
  return (
    <>
      <div className="zoom" role="group" aria-label="Zoom">
        <button type="button" className="chip-button" title="Zoom out (Ctrl+-)" onClick={onZoomOut}>
          <span aria-hidden="true">−</span>
          <span className="visually-hidden">Zoom out</span>
        </button>
        <button type="button" className="chip-button zoom-level" title="Reset to 100% (Ctrl+0)" onClick={onReset}>
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className="chip-button" title="Zoom in (Ctrl+=)" onClick={onZoomIn}>
          <span aria-hidden="true">+</span>
          <span className="visually-hidden">Zoom in</span>
        </button>
      </div>
      <button type="button" className="chip-button help-button" title="Keyboard shortcuts (?)" onClick={onHelp}>
        <Icon name="help" />
        <span className="visually-hidden">Keyboard shortcuts</span>
      </button>
    </>
  );
}
