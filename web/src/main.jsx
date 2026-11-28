import { createRoot } from 'react-dom/client';
import './app.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);

// B's assistant drawer (afi/static/js/chat.js), served by FastAPI; absent under the Vite dev server.
const chat = '/js/chat.js';  // a variable, so Rollup leaves the import to the browser
import(/* @vite-ignore */ chat).catch(() => {});
