// [MÔN 1: FRONT-END IN4529] Điểm khởi động React 18 & nạp 5-File CSS qua main.css
import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/main.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
