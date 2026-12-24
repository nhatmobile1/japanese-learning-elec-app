import React from 'react';
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);

if (new URLSearchParams(location.search).get('ui') === 'next') {
  // New window. Its stylesheet must never load alongside styles.css.
  const [{ default: AppWindow }, { initAppearance }] = await Promise.all([
    import('./ui/AppWindow'),
    import('./ui/appearance'),
    import('./ui/ui.css'),
  ]);
  initAppearance();
  root.render(
    <React.StrictMode>
      <AppWindow />
    </React.StrictMode>,
  );
} else {
  const [{ default: App }] = await Promise.all([
    import('./App'),
    import('@fontsource/noto-sans-jp/400.css'),
    import('@fontsource/noto-sans-jp/600.css'),
    import('@fontsource/noto-sans-jp/700.css'),
    import('./styles.css'),
  ]);

  // index.html's paint guard serves the new window; the old UI paints its own background.
  document.documentElement.style.removeProperty('background');

  if (window.desktop) {
    document.body.classList.add('desktop');
    // Full-width drag band across the window top (hiddenInset titlebar area).
    // The in-column .app-header alone can't cover the traffic-light corner.
    const bar = document.createElement('div');
    bar.className = 'titlebar-drag';
    document.body.appendChild(bar);
  }

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
