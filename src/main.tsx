import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { registerUnauthorizedHandler } from './services/api';
import { clearAuthSession } from './store/authSlice';
import { store } from './store/store';
import './styles/index.css';

registerUnauthorizedHandler(() => {
  store.dispatch(clearAuthSession());
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>
);
