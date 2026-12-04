import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'stay-picker/styles.css';
import './demo.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
