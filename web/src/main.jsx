import { createRoot } from 'react-dom/client';
import './app.css';
import App from './App.jsx';
import './v3.css';  // after App: its rules override app.css and agent.css
import './v31.css';  // the v3.1 layout
import './theme.css';  // last: the v4 look (sidebar, Amine panel, cards)

createRoot(document.getElementById('root')).render(<App />);

