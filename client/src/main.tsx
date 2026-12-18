import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import '@fontsource-variable/inter';
import '@/styles/globals.css';
import '@/styles/app.css';
import { App } from './App';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Application root was not found');
}

createRoot(root).render(
  <StrictMode>
    <DirectionProvider locale="en-US">
      <App />
    </DirectionProvider>
  </StrictMode>
);
