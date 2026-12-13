import { createRoot } from 'react-dom/client';
import './index.css';
import './legacy.css';  // the old stylesheets, scoped under .legacy, for the components still on their old markup
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
