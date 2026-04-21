import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Radio, VideoOff, Maximize2, Settings2, Focus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/axios';

export default function LiveTracking() {
    const [activeCameras, setActiveCameras] = useState([]);
    const [loading, setLoading] = useState(true);
    const [layout, setLayout] = useState('grid'); // 'grid' or 'focus'
    const [focusedCam, setFocusedCam] = useState(null);
    const token = localStorage.getItem('auth_token');

    useEffect(() => {
        const fetchActive = async () => {
            try {
                const [camsRes, activeRes] = await Promise.all([
                    api.get('/cameras/'),
                    api.get('/streams/active')
                ]);

                const activeIds = (activeRes.data.streams || []).map(s => s.camera_id);
                const activeDetails = camsRes.data.filter(c => activeIds.includes(c.id));
                
                console.log("Live Tracking Data:", { activeIds, allCams: camsRes.data, activeDetails });
                
                setActiveCameras(activeDetails);
                
                // If focus mode and focused cam is gone, reset
                if (focusedCam && !activeIds.includes(focusedCam.id)) {
                    setFocusedCam(null);
                    setLayout('grid');
                }
            } catch (err) {
                console.error("Xatolik kameralarni yuklashda:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchActive();
        const interval = setInterval(fetchActive, 5000);
        return () => clearInterval(interval);
    }, [focusedCam]);

    const handleFocusCamera = (cam) => {
        if (focusedCam?.id === cam.id) {
            setFocusedCam(null);
            setLayout('grid');
        } else {
            setFocusedCam(cam);
            setLayout('focus');
        }
    };

    return (
        <div className="space-y-6 h-full flex flex-col animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-textMain font-display flex items-center gap-3">
                        <span className="relative flex h-4 w-4">
                            {activeCameras.length > 0 && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"></span>}
                            <span className={`relative inline-flex rounded-full h-4 w-4 ${activeCameras.length > 0 ? 'bg-danger' : 'bg-textMuted'}`}></span>
                        </span>
                        Jonli Kuzatuv
                    </h1>
                    <p className="text-textMuted mt-1">Real vaqt rejimida video tahlil va monitoring</p>
                </div>
                
                <div className="flex items-center gap-3 bg-surfaceLight p-1.5 rounded-2xl border border-borderDark backdrop-blur-md">
                    <button 
                        onClick={() => { setLayout('grid'); setFocusedCam(null); }}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${layout === 'grid' ? 'bg-surface text-textMain shadow-sm border border-borderDark' : 'text-textMuted hover:text-textMain hover:bg-surface/50'}`}
                    >
                        Tarmoq
                    </button>
                    <button 
                        onClick={() => activeCameras.length > 0 && handleFocusCamera(activeCameras[0])}
                        disabled={activeCameras.length === 0}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${layout === 'focus' ? 'bg-surface text-textMain shadow-sm border border-borderDark' : 'text-textMuted hover:text-textMain hover:bg-surface/50 disabled:opacity-50 disabled:hover:bg-transparent'}`}
                    >
                        Fokus
                    </button>
                    
                    <div className="w-px h-6 bg-borderDark mx-1"></div>
                    
                    <div className="flex items-center gap-2 bg-danger/10 text-danger px-4 py-2 rounded-xl border border-danger/20 font-mono text-sm uppercase tracking-wider font-bold">
                        <Radio className="w-4 h-4 animate-pulse" />
                        {activeCameras.length} ta faol
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden relative rounded-3xl border border-borderDark bg-surfaceLight/50 custom-scrollbar">
                
                {loading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface/50 backdrop-blur-sm z-50">
                        <div className="relative">
                            <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                            <Activity className="w-6 h-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                        </div>
                        <p className="mt-4 text-textMuted font-medium animate-pulse tracking-widest uppercase text-sm">Oqimlar ulanmoqda...</p>
                    </div>
                ) : activeCameras.length === 0 ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center opacity-80">
                        <div className="w-32 h-32 rounded-full bg-surface flex items-center justify-center mb-6 border border-borderDark shadow-sm relative">
                            <div className="absolute inset-0 rounded-full border border-danger/20 animate-ping"></div>
                            <VideoOff className="w-14 h-14 text-textMuted opacity-50" />
                        </div>
                        <h3 className="text-2xl font-bold text-textMain mb-3 font-display">Jonli oqimlar mavjud emas</h3>
                        <p className="text-textMuted max-w-md text-lg">Kameralar bo'limiga o'tib, ob'ektlarni kuzatish uchun oqimni boshlang yoki kameralarni sozlang.</p>
                        <Link to="/cameras" className="btn-secondary mt-8 flex items-center gap-2 bg-surface">
                            <Settings2 className="w-5 h-5" /> Kameralarni sozlash
                        </Link>
                    </div>
                ) : (
                    <div className="absolute inset-0 p-4 sm:p-6 overflow-y-auto custom-scrollbar">
                        <AnimatePresence mode="popLayout">
                            {layout === 'grid' ? (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6"
                                >
                                    {activeCameras.map((cam, idx) => (
                                        <motion.div 
                                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            transition={{ delay: idx * 0.1, duration: 0.4 }}
                                            key={cam.id} 
                                            className="group relative overflow-hidden glass-card aspect-video flex flex-col shadow-md border-borderDark hover:border-primary/50 transition-colors duration-500 rounded-2xl bg-black"
                                        >
                                            {/* Scanning Line Effect */}
                                            <div className="absolute left-0 right-0 h-[2px] bg-primary/80 shadow-[0_0_10px_rgba(139,92,246,0.8)] z-30 animate-scan"></div>
                                            
                                            {/* Live MJPEG Feed */}
                                            <img
                                                src={`http://localhost:8000/streams/${cam.id}/feed?token=${token}`}
                                                className="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-1000 group-hover:scale-105"
                                                alt={`Camera ${cam.name}`}
                                                onError={(e) => { 
                                                    e.target.style.display = 'none'; 
                                                    e.target.nextElementSibling.style.display = 'flex';
                                                }}
                                            />
                                            
                                            {/* Error Fallback */}
                                            <div className="absolute inset-0 bg-surface/90 backdrop-blur-md z-0 hidden flex-col items-center justify-center text-textMuted border-2 border-dashed border-danger/30">
                                                <VideoOff className="w-10 h-10 mb-2 opacity-50 text-danger" />
                                                <span className="text-sm font-medium">Ulanish uzildi</span>
                                            </div>

                                            {/* Top Overlay */}
                                            <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/70 to-transparent flex justify-between items-start z-20 pointer-events-none">
                                                <div className="flex flex-col gap-1">
                                                    <span className="font-bold text-white text-lg tracking-wide drop-shadow-md flex items-center gap-2">
                                                        {cam.name}
                                                    </span>
                                                    <span className="text-xs text-white/80 font-mono">
                                                        ID: {cam.id} • {cam.url ? (cam.url.split('@')[1] || cam.url.substring(0,25)+'...') : 'No URL'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs bg-danger/90 text-white px-2.5 py-1 rounded-md font-bold animate-pulse flex items-center gap-1.5 backdrop-blur-sm shadow-sm">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-white"></div>
                                                        REC
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Bottom Overlay & Controls */}
                                            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/70 to-transparent flex justify-between items-end z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-[10px] text-white/70 uppercase font-bold tracking-wider">AI Holati</span>
                                                        <span className="text-xs text-primary-light font-medium flex items-center gap-1 text-primary">
                                                            <Activity className="w-3 h-3" /> Faol tahlil
                                                        </span>
                                                    </div>
                                                </div>
                                                
                                                <div className="flex items-center gap-2">
                                                    <button 
                                                        onClick={() => handleFocusCamera(cam)}
                                                        className="p-2.5 bg-black/50 hover:bg-primary backdrop-blur-md rounded-xl text-white transition-all hover:scale-110 active:scale-95 border border-white/20 shadow-sm"
                                                        title="Fokus rejimi"
                                                    >
                                                        <Maximize2 className="w-4 h-4" />
                                                    </button>
                                                    <Link 
                                                        to="/cameras"
                                                        className="p-2.5 bg-black/50 hover:bg-white/20 backdrop-blur-md rounded-xl text-white transition-all hover:scale-110 active:scale-95 border border-white/20 shadow-sm"
                                                        title="Sozlamalar"
                                                    >
                                                        <Settings2 className="w-4 h-4" />
                                                    </Link>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </motion.div>
                            ) : (
                                <motion.div 
                                    initial={{ opacity: 0, scale: 1.05 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="h-full flex flex-col lg:flex-row gap-6"
                                >
                                    {/* Main Focus View */}
                                    <div className="lg:w-3/4 relative overflow-hidden glass-card flex flex-col shadow-lg border-primary/30 rounded-3xl group bg-black">
                                        <div className="absolute inset-0 border-2 border-primary/20 rounded-3xl z-40 pointer-events-none"></div>
                                        
                                        {/* Smart Corners */}
                                        <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-primary z-40 opacity-70"></div>
                                        <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-primary z-40 opacity-70"></div>
                                        <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-primary z-40 opacity-70"></div>
                                        <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-primary z-40 opacity-70"></div>
                                        
                                        <img
                                            src={`http://localhost:8000/streams/${focusedCam?.id}/feed?token=${token}`}
                                            className="absolute inset-0 w-full h-full object-cover z-10"
                                            alt={`Camera ${focusedCam?.name}`}
                                        />
                                        
                                        {/* Overlay Header */}
                                        <div className="absolute top-0 left-0 right-0 p-6 bg-gradient-to-b from-black/70 to-transparent flex justify-between items-start z-30 pointer-events-none">
                                            <div className="flex items-center gap-4">
                                                <button 
                                                    onClick={() => setLayout('grid')}
                                                    className="p-2.5 bg-black/50 backdrop-blur-md rounded-xl text-white border border-white/10 hover:bg-white/20 pointer-events-auto transition-colors"
                                                >
                                                    <Focus className="w-5 h-5" />
                                                </button>
                                                <div>
                                                    <h2 className="text-2xl font-bold text-white tracking-wide">{focusedCam?.name}</h2>
                                                    <p className="text-sm text-white/80 font-mono mt-1">ID: {focusedCam?.id} • {focusedCam?.url || 'Asosiy Oqim'}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                <span className="text-sm bg-danger/90 text-white px-3 py-1.5 rounded-lg font-bold animate-pulse flex items-center gap-2 backdrop-blur-md shadow-sm">
                                                    <div className="w-2 h-2 rounded-full bg-white"></div>
                                                    LIVE TRACKING
                                                </span>
                                                <Link 
                                                    to="/cameras"
                                                    className="p-2.5 bg-black/50 backdrop-blur-md rounded-xl text-white border border-white/10 hover:bg-white/20 pointer-events-auto transition-colors flex items-center gap-2 text-sm"
                                                >
                                                    <Settings2 className="w-4 h-4" /> Sozlamalar
                                                </Link>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Sidebar for other cameras */}
                                    <div className="lg:w-1/4 flex flex-col gap-4 overflow-y-auto custom-scrollbar bg-surfaceLight p-4 rounded-3xl border border-borderDark">
                                        <h3 className="text-sm font-bold text-textMuted uppercase tracking-widest pl-2 mb-2">Boshqa Kameralar</h3>
                                        {activeCameras.filter(c => c.id !== focusedCam?.id).map((cam) => (
                                            <div 
                                                key={cam.id} 
                                                onClick={() => handleFocusCamera(cam)}
                                                className="relative overflow-hidden glass-card aspect-video border-borderDark hover:border-primary/50 cursor-pointer transition-all rounded-xl shadow-sm opacity-80 hover:opacity-100 group bg-black"
                                            >
                                                <img
                                                    src={`http://localhost:8000/streams/${cam.id}/feed?token=${token}`}
                                                    className="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-500 group-hover:scale-110"
                                                    alt={`Camera ${cam.name}`}
                                                />
                                                <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent z-20">
                                                    <span className="font-bold text-white text-sm truncate block">{cam.name}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </div>
        </div>
    );
}