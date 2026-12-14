import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { EvoErrorBoundary } from './components/common/EvoErrorBoundary';
import { EvoAuthProvider } from './auth/EvoAuthProvider';
import '@fontsource-variable/epilogue';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/jetbrains-mono/800.css';
import './index.css';
import './design-system/evoPlatform.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EvoErrorBoundary>
      <EvoAuthProvider>
        <App />
      </EvoAuthProvider>
    </EvoErrorBoundary>
  </StrictMode>,
);

