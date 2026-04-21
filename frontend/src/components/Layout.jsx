import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import cameraLogo from '../assets/camera_logo.png';
import { useAuthStore } from '../store/authStore';
import {
    LayoutDashboard,
    Video,
    Activity,
    Users,
    LogOut,
    Menu,
    X,
    Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const navigation = [
    { name: 'Xulosa paneli', href: '/', icon: LayoutDashboard },
    { name: 'Kameralar', href: '/cameras', icon: Video },
    { name: 'Jonli Kuzatuv', href: '/live', icon: Activity },
    { name: 'Shaxslar', href: '/persons', icon: Users },
];

export default function Layout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-transparent text-textMain flex flex-col md:flex-row relative">

            {/* Mobile Header */}
            <div className="md:hidden flex items-center justify-between p-4 glass-card rounded-none border-t-0 border-l-0 border-r-0 border-b-borderDark sticky top-0 z-30 shadow-md bg-surface">
                <div className="flex items-center gap-2">
                    <Shield className="text-primary w-6 h-6" />
                    <span className="font-bold text-lg tracking-wide font-display text-textMain">Tracker<span className="text-primary">AI</span></span>
                </div>
                <button onClick={() => setSidebarOpen(true)} className="p-2 text-textMuted hover:text-textMain transition-colors bg-surfaceLight/50 rounded-lg">
                    <Menu className="w-6 h-6" />
                </button>
            </div>

            {/* Mobile Sidebar Overlay */}
            <AnimatePresence>
                {sidebarOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-textMain/20 backdrop-blur-sm z-40 md:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}
            </AnimatePresence>

            {/* Sidebar Navigation */}
            <div
                className={`fixed inset-y-0 left-0 z-50 w-72 bg-surface border-r border-borderDark flex flex-col transition-transform duration-300 ease-in-out shadow-[4px_0_24px_rgba(0,0,0,0.05)] ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
            >
                <div className="flex items-center justify-between p-6 h-24 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 border border-primary/20">
                            <Shield className="text-primary w-6 h-6 z-10" />
                        </div>
                        <span className="font-bold text-2xl tracking-wide font-display text-textMain">Tracker<span className="text-primary">AI</span></span>
                    </div>
                    <button onClick={() => setSidebarOpen(false)} className="md:hidden p-2 text-textMuted hover:text-textMain hover:bg-surfaceLight rounded-lg transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 px-4 py-2 space-y-2 overflow-y-auto custom-scrollbar relative z-20">
                    <p className="px-4 text-xs font-semibold text-textMuted uppercase tracking-wider mb-4">Asosiy Menyu</p>
                    {navigation.map((item) => (
                        <NavLink
                            key={item.name}
                            to={item.href}
                            end={item.href === '/'}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) => `
                                relative flex items-center gap-3 px-4 py-3.5 rounded-xl font-medium transition-all duration-300 group overflow-hidden
                                ${isActive
                                    ? 'text-primary bg-primary/10 shadow-sm'
                                    : 'text-textMuted hover:text-textMain hover:bg-surfaceLight'
                                }
                            `}
                        >
                            {({ isActive }) => (
                                <div className="contents">
                                    <item.icon className={`w-5 h-5 flex-shrink-0 relative z-10 transition-colors duration-300 ${isActive ? 'text-primary' : 'group-hover:text-primary/70'}`} />
                                    <span className="relative z-10">{item.name}</span>

                                    {isActive && (
                                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-primary rounded-r-full shadow-[0_0_10px_rgba(139,92,246,0.4)] z-10"></div>
                                    )}
                                </div>
                            )}
                        </NavLink>
                    ))}
                </div>

                <div className="p-5 mt-auto bg-surfaceLight/50 border-t border-borderDark">
                    <div className="flex items-center gap-3 px-3 py-3 mb-3 rounded-xl bg-surface border border-borderDark shadow-sm">
                        <div className="relative w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                            {(user?.full_name || user?.email || 'U').charAt(0).toUpperCase()}
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-success rounded-full border-2 border-surface"></div>
                        </div>
                        <div className="overflow-hidden flex-1">
                            <p className="text-sm font-semibold text-textMain truncate">{user?.full_name || user?.email || 'Admin User'}</p>
                            <p className="text-xs text-textMuted truncate">{user?.role === 'admin' ? 'Tizim Administratori' : 'Kuzatuvchi'}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium text-danger hover:bg-danger/10 hover:border-danger/20 border border-transparent transition-all duration-300"
                    >
                        <LogOut className="w-4 h-4 flex-shrink-0" />
                        Tizimdan chiqish
                    </button>
                </div>
            </div>

            {/* Empty spacer for desktop sidebar */}
            <div className="hidden md:block w-72 flex-shrink-0" />

            {/* Main Content Area */}
            <main className="flex-1 flex flex-col md:min-h-screen w-full overflow-y-auto custom-scrollbar relative z-10">
                {/* TATU Logo Background Watermark */}
                <div className="pointer-events-none fixed inset-0 left-72 flex items-center justify-center z-0 hidden md:flex">
                    <img
                        src={cameraLogo}
                        alt=""
                        className="w-[480px] max-w-[50vw] opacity-[0.40] select-none"
                        style={{ filter: 'none' }}
                    />
                </div>
                <div className="w-full max-w-[1600px] mx-auto p-4 md:p-8 flex flex-col flex-1 h-full min-h-[500px] relative z-10">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}