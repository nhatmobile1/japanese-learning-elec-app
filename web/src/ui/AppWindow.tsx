import type { JSX } from 'react';
import { usePrefs } from './appearance';

/** The three-pane window frame: sidebar | toolbar over list and detail. */
export default function AppWindow(): JSX.Element {
  const { sidebar } = usePrefs();
  return (
    <div className={sidebar ? 'win' : 'win side-hidden'}>
      <nav className="sidebar" />
      <div className="main">
        <header className="toolbar" />
        <div className="body">
          <section className="listpane" />
          <main className="detail" />
        </div>
      </div>
    </div>
  );
}
