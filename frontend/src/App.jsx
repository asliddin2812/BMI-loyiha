import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useEffect } from 'react';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Cameras from './pages/Cameras';
import LiveTracking from './pages/LiveTracking';
import Persons from './pages/Persons';

// Components
import Layout from './components/Layout';
import { Toaster } from 'sonner';

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('auth_token');
    
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    return children;
};

// Public Route Wrapper
const PublicRoute = ({ children }) => {
    const token = localStorage.getItem('auth_token');
    
    if (token) {
        return <Navigate to="/" replace />;
    }
    return children;
};

function App() {
    const fetchUser = useAuthStore(state => state.fetchUser);

    useEffect(() => {
        const token = localStorage.getItem('auth_token');
        if (token) {
            fetchUser();
        }
    }, [fetchUser]);

    return (
        <Router>
            <Toaster richColors position="top-right" />
            <Routes>
                <Route path="/login" element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                } />
                <Route path="/register" element={
                    <PublicRoute>
                        <Register />
                    </PublicRoute>
                } />
                {/* Main Application with Layout Container */}
                <Route path="/" element={
                    <ProtectedRoute>
                        <Layout />
                    </ProtectedRoute>
                }>
                    <Route index element={<Dashboard />} />
                    <Route path="cameras" element={<Cameras />} />
                    <Route path="live" element={<LiveTracking />} />
                    <Route path="persons" element={<Persons />} />
                </Route>
            </Routes>
        </Router>
    );
}

export default App;
