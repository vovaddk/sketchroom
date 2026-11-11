import type { ReactNode } from 'react';
import type { Tool } from '../model/tools';

const paths: Record<Tool | 'undo' | 'redo' | 'trash' | 'link' | 'help', ReactNode> = {
  select: <path d="M5 3.5 16 10l-5 1.4L8.4 16z" strokeLinejoin="round" />,
  pen: <path d="M3.5 15.5c2.5-1 3.2-5.2 5.6-6.4 2.6-1.3 2.4 3.1 4.6 2.2 1.3-.5 1.8-2.4 2.8-3.8" />,
  rect: <rect x="3.5" y="5" width="13" height="10" rx="1" />,
  ellipse: <ellipse cx="10" cy="10" rx="6.5" ry="5" />,
  line: <path d="M4 16 16 4" />,
  arrow: <path d="M4 16 16 4m0 0H9m7 0v7" strokeLinejoin="round" />,
  text: <path d="M5 5h10M10 5v11M7.5 16h5" />,
  eraser: <path d="m8 16 8.2-8.2a1.6 1.6 0 0 0 0-2.3l-1.7-1.7a1.6 1.6 0 0 0-2.3 0L3.8 12.2a1.6 1.6 0 0 0 0 2.3L5.3 16zm-3.5-6.2 5 5M8 16h8.5" strokeLinejoin="round" />,
  undo: <path d="M7 5 3.5 8.5 7 12M4 8.5h7.5a4.5 4.5 0 0 1 0 9H9" strokeLinejoin="round" />,
  redo: <path d="M13 5l3.5 3.5L13 12m3-3.5H8.5a4.5 4.5 0 0 0 0 9H11" strokeLinejoin="round" />,
  trash: <path d="M4 6h12M8 6V4h4v2m-6 0 .8 10h6.4L14 6" strokeLinejoin="round" />,
  link: <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.9.9m-.7 5.9a3 3 0 0 0-4.2 0L2.7 14a3 3 0 0 0 4.2 4.2l.9-.9" transform="translate(1 -1.5)" />,
  help: <path d="M7.5 7.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4V12m0 3v.01" />,
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
