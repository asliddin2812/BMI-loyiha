import { useState, useEffect } from 'react';
import {
    Plus,
    Play,
    Square,
    Trash2,
    Edit2,
    Video,
    RefreshCw,
    MapPin,
    Navigation,
    Search,
    Radio,
    Link as LinkIcon,
    AlertTriangle,
    X,
    ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/axios';
import { toast } from 'sonner';

export default function Cameras() {
    const [cameras, setCameras] = useState([]);
    const [activeStreams, setActiveStreams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [togglingId, setTogglingId] = useState(null);

    const GOOGLE_API_KEY = "AIzaSyDo4_pU3tJvPwMEy9za3ngHKG6YziGmN6M";

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        url: '',
        latitude: '',
        longitude: '',
        location: ''
    });
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [gettingLocation, setGettingLocation] = useState(false);
    const [searchLoading, setSearchLoading] = useState(false);

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [cameraToDelete, setCameraToDelete] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const fetchData = async () => {
        try {
            const [camRes, strRes] = await Promise.all([
                api.get('/cameras/'),
                api.get('/streams/active')
            ]);
            setCameras(camRes.data || []);
            setActiveStreams((strRes.data.streams || []).map((s) => s.camera_id));
        } catch (error) {
            console.error(error);
            toast.error("Ma'lumotlarni olishda xatolik");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleSearchAddress = async () => {
        const address = formData.location;
        if (!address || address.length < 3) {
            toast.error("Iltimos, manzilni to'liqroq yozing");
            return;
        }

        setSearchLoading(true);
        try {
            const response = await fetch(
                `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_API_KEY}`
            );
            const data = await response.json();

            if (data.status === "OK" && data.results.length > 0) {
                const place = data.results[0];
                const lat = place.geometry.location.lat;
                const lon = place.geometry.location.lng;
                const formattedName = place.formatted_address;

                setFormData((prev) => ({
                    ...prev,
                    location: formattedName,
                    latitude: lat,
                    longitude: lon
                }));
                toast.success("Manzil aniqlandi");
            } else if (data.status === "ZERO_RESULTS") {
                toast.error("Bunday manzil topilmadi");
            } else if (data.status === "REQUEST_DENIED") {
                toast.error(`Google API rad etdi: ${data.error_message || 'API Key yoki Geocoding API yoqilmagan'}`);
            } else {
                toast.error(`Google Maps xatosi: ${data.status}`);
            }
        } catch (err) {
            toast.error("Tarmoq ulanishida xatolik yuz berdi");
        } finally {
            setSearchLoading(false);
        }
    };

    const getCurrentLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Brauzer geolokatsiyani qo'llab-quvvatlamaydi");
            return;
        }

        setGettingLocation(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;

                setFormData((prev) => ({
                    ...prev,
                    latitude: lat,
                    longitude: lon
                }));

                try {
                    const response = await fetch(
                        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${GOOGLE_API_KEY}`
                    );
                    const data = await response.json();

                    if (data.status === "OK" && data.results[0]) {
                        setFormData((prev) => ({
                            ...prev,
                            location: data.results[0].formatted_address
                        }));
                    }
                } catch (e) {}

                setGettingLocation(false);
                toast.success("Hozirgi joylashuv aniqlandi");
            },
            () => {
                setGettingLocation(false);
                toast.error("Joylashuvni olishga ruxsat berilmadi");
            }
        );
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);

        try {
            if (editingId) {
                await api.patch(`/cameras/${editingId}`, formData);
                toast.success("Kamera yangilandi");
            } else {
                await api.post('/cameras/', formData);
                toast.success("Yangi kamera qo'shildi");
            }

            setIsModalOpen(false);
            setEditingId(null);
            setFormData({
                name: '',
                url: '',
                latitude: '',
                longitude: '',
                location: ''
            });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.detail || "Saqlashda xatolik");
        } finally {
            setSaving(false);
        }
    };

    const openDeleteModal = (camera) => {
        setCameraToDelete(camera);
        setDeleteModalOpen(true);
    };

    const closeDeleteModal = () => {
        if (deletingId) return;
        setDeleteModalOpen(false);
        setCameraToDelete(null);
    };

    const confirmDelete = async () => {
        if (!cameraToDelete) return;

        setDeletingId(cameraToDelete.id);
        try {
            if (activeStreams.includes(cameraToDelete.id)) {
                await api.post(`/streams/stop?camera_id=${cameraToDelete.id}`);
            }

            await api.delete(`/cameras/${cameraToDelete.id}`);
            toast.success("Kamera o'chirildi");

            setDeleteModalOpen(false);
            setCameraToDelete(null);
            fetchData();
        } catch (error) {
            console.error(error);
            toast.error("O'chirishda xatolik");
        } finally {
            setDeletingId(null);
        }
    };

    const toggleStream = async (id, url, isActive) => {
        if (togglingId === id) return;

        setTogglingId(id);
        try {
            if (isActive) {
                await api.post(`/streams/stop?camera_id=${id}`);
                setActiveStreams((prev) => prev.filter((cid) => cid !== id));
                toast.success("Kamera to'xtatildi");
            } else {
                await api.post(`/streams/start?camera_id=${id}&url=${encodeURIComponent(url)}`);
                setActiveStreams((prev) => [...prev, id]);
                toast.success("Kamera oqimi boshlandi");
            }
            fetchData();
        } catch (error) {
            toast.error("Strim ulanishida xatolik");
        } finally {
            setTogglingId(null);
        }
    };

    const openCreateModal = () => {
        setFormData({
            name: '',
            url: '',
            latitude: '',
            longitude: '',
            location: ''
        });
        setEditingId(null);
        setIsModalOpen(true);
    };

    const openEditModal = (cam) => {
        setFormData({
            name: cam.name || '',
            url: cam.url || '',
            latitude: cam.latitude || '',
            longitude: cam.longitude || '',
            location: cam.location || ''
        });
        setEditingId(cam.id);
        setIsModalOpen(true);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Kameralar</h1>
                    <p className="mt-1 text-slate-500">Kamera oqimlarini boshqarish</p>
                </div>

                <button
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:bg-violet-700"
                >
                    <Plus className="h-5 w-5" />
                    Yangi qo'shish
                </button>
            </div>

            {loading && cameras.length === 0 ? (
                <div className="flex justify-center rounded-3xl border border-slate-200 bg-white p-12 shadow-sm">
                    <RefreshCw className="h-8 w-8 animate-spin text-violet-600" />
                </div>
            ) : cameras.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
                    <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100">
                        <Video className="h-10 w-10 text-slate-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-800">Kameralar mavjud emas</h3>
                    <p className="mt-2 text-sm text-slate-500">Yangi kamera qo'shib ishni boshlang</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {cameras.map((cam, idx) => {
                        const isActive = activeStreams.includes(cam.id);

                        return (
                            <motion.div
                                key={cam.id}
                                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.2, delay: idx * 0.03 }}
                                className="group overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                            >
                                <div
                                    className="border-b border-sky-200 px-3.5 pb-3 pt-3 bg-gradient-to-br from-sky-200 via-sky-100 to-sky-50"
                                >
                                    <div className="flex items-start justify-between gap-2.5">
                                        <div className="flex min-w-0 items-start gap-2.5">
                                            <div
                                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-1 ${
                                                    isActive
                                                        ? 'bg-emerald-100 text-emerald-600 ring-emerald-200'
                                                        : 'bg-red-100 text-red-500 ring-red-200'
                                                }`}
                                            >
                                                <Video className="h-5.5 w-5.5" />
                                            </div>

                                            <div className="min-w-0">
                                                <h3 className="truncate text-xl font-extrabold leading-tight text-slate-900">
                                                    {cam.name}
                                                </h3>

                                                <div className="mt-1.5">
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                                                            isActive
                                                                ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200'
                                                                : 'bg-red-100 text-red-700 ring-1 ring-red-200'
                                                        }`}
                                                    >
                                                        <Radio className="h-3 w-3" />
                                                        {isActive ? 'Aktiv' : 'Nofaol'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <button
                                                onClick={() => openEditModal(cam)}
                                                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/70 bg-white/90 text-slate-500 shadow-sm transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-600"
                                                title="Tahrirlash"
                                            >
                                                <Edit2 className="h-4 w-4" />
                                            </button>

                                            <button
                                                onClick={() => openDeleteModal(cam)}
                                                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/70 bg-white/90 text-slate-500 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                                                title="O‘chirish"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-3 rounded-2xl border border-white/70 bg-white/85 px-3 py-2.5 shadow-sm">
                                        <div className="flex items-start gap-2.5">
                                            <div
                                                className={`mt-0.5 flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-xl ${
                                                    isActive
                                                        ? 'bg-emerald-50 text-emerald-600'
                                                        : 'bg-red-50 text-red-500'
                                                }`}
                                            >
                                                <MapPin className="h-4 w-4" />
                                            </div>

                                            <div className="min-w-0">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                                    Joylashuv
                                                </p>
                                                <p className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-5 text-slate-700">
                                                    {cam.location || "Manzil kiritilmagan"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-3.5">
                                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5">
                                        <div className="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                            <LinkIcon className="h-3.5 w-3.5" />
                                            Kamera manzili
                                        </div>

                                        {cam.url ? (
                                            <p className="break-all text-[13px] font-medium leading-5 text-slate-700">
                                                {cam.url}
                                            </p>
                                        ) : (
                                            <p className="text-[13px] font-medium text-slate-400">URL yo‘q</p>
                                        )}
                                    </div>

                                    {(cam.latitude || cam.longitude) && (
                                        <div className="mt-2 px-1">
                                            <p className="text-[11px] font-medium leading-4 text-sky-600">
                                                <span>Lat: {Number(cam.latitude).toFixed(6)}</span>
                                                <span className="mx-3 inline-block">Long: {Number(cam.longitude).toFixed(6)}</span>
                                            </p>
                                        </div>
                                    )}

                                    <div className="mt-3 rounded-2xl bg-slate-50 p-1.5">
                                        <button
                                            onClick={() => toggleStream(cam.id, cam.url, isActive)}
                                            disabled={togglingId === cam.id}
                                            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
                                                isActive
                                                    ? 'bg-red-500 text-white hover:bg-red-600'
                                                    : 'bg-emerald-500 text-white hover:bg-emerald-600'
                                            } disabled:cursor-not-allowed disabled:opacity-70`}
                                        >
                                            {togglingId === cam.id ? (
                                                <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                                            ) : isActive ? (
                                                <Square className="h-4.5 w-4.5 fill-current" />
                                            ) : (
                                                <Play className="h-4.5 w-4.5 fill-current" />
                                            )}
                                            {isActive ? 'Stop' : 'Start'}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsModalOpen(false)}
                            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
                        />

                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
                        >
                            <h2 className="mb-5 text-xl font-bold text-slate-900">
                                {editingId ? 'Kamerani tahrirlash' : 'Yangi kamera'}
                            </h2>

                            <form onSubmit={handleSave} className="space-y-4">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-600">
                                        Kamera nomi
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                                        placeholder="Masalan: Asosiy kirish"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-600">
                                        Video manbasi (URL yoki ID)
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.url}
                                        onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                                        placeholder="rtsp://... yoki 0"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-600">
                                        Manzilni kiriting
                                    </label>

                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-500" />
                                            <input
                                                type="text"
                                                value={formData.location}
                                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleSearchAddress();
                                                    }
                                                }}
                                                className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                                                placeholder="Manzilni yozing..."
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleSearchAddress}
                                            disabled={searchLoading}
                                            title="Google orqali qidirish"
                                            className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-violet-600 transition hover:bg-violet-50"
                                        >
                                            {searchLoading ? (
                                                <RefreshCw className="h-5 w-5 animate-spin" />
                                            ) : (
                                                <Search className="h-5 w-5" />
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={getCurrentLocation}
                                            disabled={gettingLocation}
                                            title="GPS orqali aniqlash"
                                            className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-violet-600 transition hover:bg-violet-50"
                                        >
                                            {gettingLocation ? (
                                                <RefreshCw className="h-5 w-5 animate-spin" />
                                            ) : (
                                                <Navigation className="h-5 w-5" />
                                            )}
                                        </button>
                                    </div>

                                    {formData.latitude && formData.longitude && (
                                        <div className="mt-2 rounded-2xl border border-violet-100 bg-violet-50 px-3 py-2 text-[13px] text-violet-700">
                                            <span>Lat: {Number(formData.latitude).toFixed(6)}</span>
                                            <span className="ml-4">Long: {Number(formData.longitude).toFixed(6)}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-600 transition hover:bg-slate-50"
                                    >
                                        Bekor qilish
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={saving || searchLoading}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-70"
                                    >
                                        {saving && <RefreshCw className="h-4 w-4 animate-spin" />}
                                        Saqlash
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {deleteModalOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        {/* Kuchaytirilgan fon blur effekti */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={closeDeleteModal}
                            className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
                        />

                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="relative w-full max-w-[440px] overflow-hidden rounded-[32px] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/20"
                        >
                            {/* Yuqori xavf indikatori */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-500 via-rose-500 to-red-600" />
                            
                            <div className="p-8">
                                <div className="flex flex-col items-center text-center">
                                    <motion.div 
                                        initial={{ scale: 0.5, rotate: -15 }}
                                        animate={{ scale: 1, rotate: 0 }}
                                        className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500 ring-8 ring-red-50/50"
                                    >
                                        <ShieldAlert className="h-10 w-10" />
                                    </motion.div>

                                    <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                                        Kamerani o‘chirish?
                                    </h3>
                                    <p className="mt-3 text-base leading-relaxed text-slate-500">
                                        Siz haqiqatdan ham ushbu kamerani tizimdan butunlay o‘chirib tashlamoqchimisiz? Bu amalni ortga qaytarib bo‘lmaydi.
                                    </p>
                                </div>

                                <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-5">
                                    <div className="flex items-center gap-4">
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm border border-slate-100">
                                            <Video className="h-6 w-6 text-slate-400" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Tanlangan ob'ekt</p>
                                            <p className="truncate text-lg font-bold text-slate-800">
                                                {cameraToDelete?.name || "Noma'lum kamera"}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-8 grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={closeDeleteModal}
                                        disabled={!!deletingId}
                                        className="flex h-14 items-center justify-center rounded-2xl border-2 border-slate-100 bg-white text-base font-bold text-slate-600 transition hover:bg-slate-50 hover:border-slate-200 active:scale-95 disabled:opacity-50"
                                    >
                                        Bekor qilish
                                    </button>

                                    <button
                                        type="button"
                                        onClick={confirmDelete}
                                        disabled={!!deletingId}
                                        className="group relative flex h-14 items-center justify-center overflow-hidden rounded-2xl bg-red-500 text-base font-bold text-white shadow-lg shadow-red-200 transition-all hover:bg-red-600 active:scale-95 disabled:opacity-70"
                                    >
                                        {deletingId ? (
                                            <RefreshCw className="h-5 w-5 animate-spin" />
                                        ) : (
                                            <span className="flex items-center gap-2">
                                                <Trash2 className="h-5 w-5" />
                                                Ha, o‘chirish
                                            </span>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Yopish tugmasi */}
                            <button
                                onClick={closeDeleteModal}
                                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}