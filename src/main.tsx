import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AuthProvider} from './context/AuthContext.tsx';
import {SavedProvider} from './context/SavedContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <SavedProvider>
      <App />
    </SavedProvider>
  </AuthProvider>
);
