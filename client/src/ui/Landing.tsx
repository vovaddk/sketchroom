import { penPath } from '../model/freehand';

// A hand-drawn underline, rendered with the same pen pipeline the board uses.
const UNDERLINE = penPath(
  Array.from({ length: 40 }, (_, i): [number, number] => [8 + i * 14, 18 + Math.sin(i / 5) * 6 - i * 0.12]),
  5,
);

export function Landing({ onNewBoard }: { onNewBoard: () => void }) {
  return (
    <main className="landing">
      <div className="landing-inner">
        <h1 className="landing-mark">
          sketchroom
          <svg className="landing-underline" viewBox="0 0 570 40" aria-hidden="true">
            <path d={UNDERLINE} />
          </svg>
        </h1>
        <p className="landing-lede">
          A shared whiteboard for thinking out loud. Open a board, send the link, and sketch together in real time.
        </p>
        <button type="button" className="landing-cta" onClick={onNewBoard}>
          <kbd className="key-legend" aria-hidden="true">N</kbd>
          New board
        </button>
        <p className="landing-note">No sign-up. Boards are saved on the server and open to anyone with the link.</p>
      </div>
    </main>
  );
}
