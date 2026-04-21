import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

window.addEventListener('error', (e) => {
    document.body.innerHTML = `<div style="padding: 20px; color: red; background: #fff; z-index: 9999; position: absolute; top:0; left:0; width: 100%; min-height: 100vh;">
        <h1>GLOBAL ERROR</h1>
        <h2>${e.message}</h2>
        <pre style="white-space: pre-wrap; font-size: 14px;">${e.error && e.error.stack}</pre>
    </div>`;
});

window.addEventListener('unhandledrejection', (e) => {
    document.body.innerHTML = `<div style="padding: 20px; color: red; background: #fff; z-index: 9999; position: absolute; top:0; left:0; width: 100%; min-height: 100vh;">
        <h1>PROMISE REJECTION</h1>
        <h2>${e.reason && e.reason.message ? e.reason.message : e.reason}</h2>
        <pre style="white-space: pre-wrap; font-size: 14px;">${e.reason && e.reason.stack}</pre>
    </div>`;
});

ReactDOM.createRoot(document.getElementById('root')).render(
    // <React.StrictMode>
        <App />
    // </React.StrictMode>,
)
