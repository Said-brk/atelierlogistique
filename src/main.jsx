import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import { beforeSend } from './shared/analytics';
import { ErrorBoundary } from './shared/errors/ErrorBoundary.jsx';
import { installErrorReporting } from './shared/errors/report';
import { installDomGuard } from './shared/errors/domGuard';
import './index.css';

installDomGuard();
installErrorReporting();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary full name="app">
      <App />
    </ErrorBoundary>
    <Analytics beforeSend={beforeSend} />
  </StrictMode>
);
