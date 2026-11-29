import { createRoot } from 'react-dom/client';
import './app.css';
import App from './App.jsx';
import './v3.css';  // after App: its rules override app.css and agent.css

createRoot(document.getElementById('root')).render(<App />);

