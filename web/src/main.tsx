import React from 'react';
import { createRoot } from 'react-dom/client';
import AppWindow from './ui/AppWindow';
import { initAppearance } from './ui/appearance';
import './ui/ui.css';

initAppearance();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppWindow />
  </React.StrictMode>,
);
