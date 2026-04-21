import { useState, useEffect, useRef, useCallback } from 'react';
import {
    Activity, Users, History, Search, Upload, MapPin,
    Edit, Check, X, Trash2, Plus, Camera,
    AlertTriangle, ShieldCheck, ShieldX, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/axios';
import Map from '../components/Map';
import { toast } from 'sonner';

// ─── Kichik komponentlar ──────────────────────────────────────────────────────

function LocationBadge({ text }) {
    if (!text) return null;
    return (
        <div className="mt-1 flex items-center gap-1.5 text-xs text-textMuted">
            <MapPin className="w-3 h-3 text-accent shrink-0" />
            <span className="truncate">{text}</span>
        </div>
    );
}

function StatCard({ icon: Icon, iconClass, value, valueClass, label }) {
    return (
        <div className="glass-panel p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass}`}>
                <Icon className="w-5 h-5" />
            </div>
            <div>
                <div className={`text-2xl font-bold ${valueClass || 'text-textMain'}`}>{value}</div>
                <div className="text-xs text-textMuted">{label}</div>
            </div>
        </div>
    );
}

function FormField({ label, children }) {
    return (
        <div>
            <label className="block text-sm font-medium text-textMuted mb-1">{label}</label>
            {children}
        </div>
    );
}

function ModalWrapper({ onClose, maxWidth = 'max-w-lg', zIndex = 'z-[60]', children }) {
    return (
        <div className={`fixed inset-0 ${zIndex} flex items-center justify-center p-4`}>
            <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={onClose}
                className="absolute inset-0 bg-textMain/20 backdrop-blur-sm"
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                className={`relative w-full ${maxWidth} glass-card p-6 bg-surface`}
            >
                {children}
            </motion.div>
        </div>
    );
}

function SpinnerBtn({ loading, loadingText, text, icon: Icon, className, disabled, type = 'submit' }) {
    return (
        <button type={type} disabled={disabled || loading} className={className}>
            {loading ? (
                <><Activity className="w-4 h-4 animate-spin" />{loadingText}</>
            ) : (
                <><Icon className="w-4 h-4" />{text}</>
            )}
        </button>
    );
}

// ─── Asosiy komponent ─────────────────────────────────────────────────────────

const EMPTY_ADD_FORM = { full_name: '', passport_number: '', pinfl: '', phone_number: '', file: null };
const EMPTY_EDIT_FORM = { full_name: '', passport_number: '', pinfl: '', phone_number: '', notes: '' };

export default function Persons() {
    const [persons, setPersons] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchLoading, setSearchLoading] = useState(false);
    const [selectedPerson, setSelectedPerson] = useState(null);
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [searchResults, setSearchResults] = useState(null);
    const [searchText, setSearchText] = useState('');
    const [previewImage, setPreviewImage] = useState(null);

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const [personToDelete, setPersonToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [adding, setAdding] = useState(false);

    const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
    const [addForm, setAddForm] = useState(EMPTY_ADD_FORM);

    const fileInputRef = useRef(null);
    const addFileInputRef = useRef(null);
    const searchTextRef = useRef(searchText);
    const selectedPersonRef = useRef(selectedPerson);
    const personsIntervalRef = useRef(null);
    const historyIntervalRef = useRef(null);

    useEffect(() => { searchTextRef.current = searchText; }, [searchText]);
    useEffect(() => { selectedPersonRef.current = selectedPerson; }, [selectedPerson]);

    const formatDate = (value) =>
        value ? new Date(value).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

    // ─── Fetch persons ───────────────────────────────────────────────────────

    const fetchPersons = useCallback(async (showLoading = false) => {
        if (showLoading) setLoading(true);
        try {
            const params = searchTextRef.current ? { search: searchTextRef.current } : {};
            const res = await api.get('/persons/', { params });
            setPersons(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Shaxslar ro'yxatini yuklashda xatolik:", err);
        } finally {
            if (showLoading) setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPersons(true);
        personsIntervalRef.current = setInterval(() => fetchPersons(false), 5000);
        return () => clearInterval(personsIntervalRef.current);
    }, [fetchPersons]);

    useEffect(() => {
        const t = setTimeout(() => fetchPersons(false), 400);
        return () => clearTimeout(t);
    }, [searchText, fetchPersons]);

    // ─── Fetch history ───────────────────────────────────────────────────────

    const fetchHistoryForPerson = useCallback(async (personId, showLoading = false) => {
        if (showLoading) setHistoryLoading(true);
        try {
            const res = await api.get(`/persons/${personId}/history`);
            const data = Array.isArray(res.data) ? res.data : [];
            setHistory(data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
        } catch (err) {
            console.error(`Tarixni yuklashda xatolik (Person ID: ${personId}):`, err);
        } finally {
            if (showLoading) setHistoryLoading(false);
        }
    }, []);

    useEffect(() => {
        clearInterval(historyIntervalRef.current);
        historyIntervalRef.current = null;

        if (!selectedPerson) { setHistory([]); return; }

        const id = selectedPerson.id;
        fetchHistoryForPerson(id, true);
        historyIntervalRef.current = setInterval(() => {
            if (selectedPersonRef.current?.id === id) fetchHistoryForPerson(id, false);
        }, 5000);

        return () => clearInterval(historyIntervalRef.current);
    }, [selectedPerson?.id, fetchHistoryForPerson]);

    // ─── Rasmli qidirish ─────────────────────────────────────────────────────

    const handleSearch = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSearchLoading(true);
        setSearchResults(null);

        const clearFileInput = () => { if (fileInputRef.current) fileInputRef.current.value = ''; };

        try {
            const formData = new FormData();
            formData.append('file', file);
            const { data: { task_id } } = await api.post('/persons/search', formData);

            toast.info("Yuz tahlil qilinmoqda...", { id: 'search-toast', duration: 30000 });
            let timeoutHit = false;

            const timeoutId = setTimeout(() => {
                timeoutHit = true;
                setSearchLoading(false);
                clearFileInput();
                toast.error("Qidirish uzoq ketdi. Qayta urinib ko'ring.", { id: 'search-toast' });
            }, 30000);

            const pollInterval = setInterval(async () => {
                if (timeoutHit) { clearInterval(pollInterval); return; }
                try {
                    const { data: { status, result, error } } = await api.get(`/persons/search/result/${task_id}`);
                    if (status === 'pending') return;

                    clearInterval(pollInterval);
                    clearTimeout(timeoutId);
                    setSearchLoading(false);
                    clearFileInput();

                    if (status === 'error') {
                        toast.error(error || "Qidirishda xatolik", { id: 'search-toast' });
                        setSearchResults([]);
                        return;
                    }

                    if (Array.isArray(result) && result.length > 0) {
                        const match = result[0];
                        toast.success(`Topildi! O'xshashlik: ${(match.score * 100).toFixed(1)}%`, { id: 'search-toast' });
                        setSearchResults(result);
                        if (match.trajectory?.length) {
                            setHistory(match.trajectory.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
                        }
                        setSelectedPerson(match.person);
                    } else {
                        toast.error("Hech qanday mos shaxs topilmadi.", { id: 'search-toast' });
                        setSearchResults([]);
                    }
                } catch (pollErr) {
                    clearInterval(pollInterval);
                    clearTimeout(timeoutId);
                    setSearchLoading(false);
                    clearFileInput();
                    toast.error("Xatolik: " + (pollErr.response?.data?.detail || pollErr.message), { id: 'search-toast' });
                }
            }, 1000);
        } catch (err) {
            setSearchLoading(false);
            clearFileInput();
            toast.error("Qidirishda xatolik: " + (err.response?.data?.detail || err.message));
        }
    };

    // ─── CRUD handlers ────────────────────────────────────────────────────────

    const openEditModal = () => {
        if (!selectedPerson) return;
        setEditForm({
            full_name: selectedPerson.full_name || '',
            passport_number: selectedPerson.passport_number || '',
            pinfl: selectedPerson.pinfl || '',
            phone_number: selectedPerson.phone_number || '',
            notes: selectedPerson.notes || '',
        });
        setIsEditModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await api.put(`/persons/${selectedPerson.id}`, editForm);
            toast.success("Ma'lumotlar muvaffaqiyatli saqlandi!");
            setSelectedPerson(res.data);
            setPersons(prev => prev.map(p => (p.id === res.data.id ? res.data : p)));
            setIsEditModalOpen(false);
        } catch (err) {
            toast.error("Saqlashda xatolik: " + (err.response?.data?.detail || err.message));
        } finally {
            setSaving(false);
        }
    };

    const handleAddImageChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setAddForm(prev => ({ ...prev, file }));
        const reader = new FileReader();
        reader.onloadend = () => setPreviewImage(reader.result);
        reader.readAsDataURL(file);
    };

    const handleAddPerson = async (e) => {
        e.preventDefault();
        if (!addForm.file) { toast.error("Iltimos, rasm yuklang!"); return; }

        setAdding(true);
        const formData = new FormData();
        formData.append('file', addForm.file);
        formData.append('full_name', addForm.full_name);
        if (addForm.passport_number) formData.append('passport_number', addForm.passport_number);
        if (addForm.pinfl) formData.append('pinfl', addForm.pinfl);
        if (addForm.phone_number) formData.append('phone_number', addForm.phone_number);

        try {
            const res = await api.post('/persons/add', formData);
            toast.success("Yangi shaxs muvaffaqiyatli qo'shildi!");
            setPersons(prev => [res.data, ...prev]);
            setSelectedPerson(res.data);
            setIsAddModalOpen(false);
            setAddForm(EMPTY_ADD_FORM);
            setPreviewImage(null);
        } catch (err) {
            toast.error("Qo'shishda xatolik: " + (err.response?.data?.detail || err.message));
        } finally {
            setAdding(false);
        }
    };

    const openDeleteModal = (e, person) => {
        e.stopPropagation();
        setPersonToDelete(person);
        setIsDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!personToDelete) return;
        setDeleting(true);
        try {
            await api.delete(`/persons/${personToDelete.id}`);
            toast.success("Shaxs muvaffaqiyatli o'chirildi!");
            setPersons(prev => prev.filter(p => p.id !== personToDelete.id));
            if (selectedPerson?.id === personToDelete.id) setSelectedPerson(null);
            setIsDeleteModalOpen(false);
        } catch {
            toast.error("O'chirishda xatolik yuz berdi");
        } finally {
            setDeleting(false);
            setPersonToDelete(null);
        }
    };

    // ─── Derived state ────────────────────────────────────────────────────────

    const detectedPersons = persons.filter(p => p.last_camera_id !== null);
    const displayedPersons = searchResults?.length > 0 ? searchResults.map(r => r.person) : detectedPersons;
    const registeredCount = displayedPersons.filter(p => p.is_registered).length;
    const unregisteredCount = displayedPersons.filter(p => !p.is_registered).length;
    const gpsPointsCount = history.filter(h => h.latitude && h.longitude).length;

    const makeFieldUpdater = (setter) => (field) => (e) =>
        setter(prev => ({ ...prev, [field]: e.target.value }));

    const updateEditField = makeFieldUpdater(setEditForm);
    const updateAddField = makeFieldUpdater(setAddForm);

    // ─── JSX ─────────────────────────────────────────────────────────────────

    return (
        <div className="h-full min-h-0 flex flex-col space-y-6 overflow-hidden animate-in fade-in duration-500">

            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
                <div>
                    <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-textMain font-display">
                        Kameraga Tushgan Shaxslar
                    </h1>
                    <p className="text-textMuted mt-1">
                        Kameralarda aniqlangan shaxslar va ularning bazadagi holati
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* Matn qidirish */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-textMuted" />
                        <input
                            type="text"
                            placeholder="F.I.SH/PINFL bo'yicha..."
                            value={searchText}
                            onChange={e => setSearchText(e.target.value)}
                            className="bg-surfaceLight border border-borderDark rounded-lg pl-9 pr-9 py-2 text-sm focus:outline-none focus:border-primary transition-colors text-textMain w-48 sm:w-56 placeholder-textMuted"
                        />
                        {searchText && (
                            <button onClick={() => setSearchText('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                                <X className="w-4 h-4 text-textMuted hover:text-textMain" />
                            </button>
                        )}
                    </div>

                    {/* Qo'shish */}
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="btn-primary flex items-center gap-2 !bg-success hover:!bg-emerald-600 shadow-[0_4px_15px_rgba(16,185,129,0.3)]"
                    >
                        <Plus className="w-5 h-5" />
                        <span className="hidden sm:inline">Qo'shish</span>
                    </button>

                    {/* Rasm bilan qidirish */}
                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleSearch} className="hidden" />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={searchLoading}
                        className="btn-primary flex items-center gap-2 group"
                    >
                        {searchLoading
                            ? <Activity className="w-5 h-5 animate-spin" />
                            : <Camera className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        }
                        <span className="hidden sm:inline">{searchLoading ? 'Izlanmoqda...' : 'Rasm bilan qidirish'}</span>
                    </button>
                </div>
            </div>

            {/* Statistika */}
            <div className="grid grid-cols-3 gap-4 shrink-0">
                <StatCard icon={Users} iconClass="bg-primary/10 text-primary" value={displayedPersons.length} label="Kameraga tushgan" />
                <StatCard icon={ShieldCheck} iconClass="bg-success/10 text-success" value={registeredCount} valueClass="text-success" label="Bazada ro'yxatdan o'tgan" />
                <StatCard icon={ShieldX} iconClass="bg-amber-500/10 text-amber-500" value={unregisteredCount} valueClass="text-amber-500" label="Noma'lum shaxslar" />
            </div>

            {/* Asosiy grid */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden">

                {/* Persons ro'yxati */}
                <div className="glass-card flex flex-col h-full min-h-0 lg:col-span-4 shadow-md bg-surface overflow-hidden">
                    <div className="p-5 border-b border-borderDark bg-surfaceLight/80 flex justify-between items-center shrink-0">
                        <h3 className="font-bold flex items-center gap-2 text-textMain font-display tracking-wide">
                            <Camera className="w-5 h-5 text-accent" />
                            {searchResults ? "Qidiruv natijasi:" : "Kameraga tushganlar:"}
                            <span className="text-accent">{displayedPersons.length}</span>
                        </h3>
                        {searchResults && (
                            <button
                                onClick={() => { setSearchResults(null); setSelectedPerson(null); }}
                                className="text-xs text-textMuted hover:text-textMain flex items-center gap-1"
                            >
                                <X className="w-3 h-3" /> Tozalash
                            </button>
                        )}
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-surfaceLight/30">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center h-40 gap-3">
                                <Activity className="w-8 h-8 text-primary animate-spin" />
                                <span className="text-textMuted text-sm animate-pulse">Ma'lumotlar yuklanmoqda...</span>
                            </div>
                        ) : displayedPersons.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-40 gap-3 border-2 border-dashed border-borderDark rounded-xl">
                                <Users className="w-10 h-10 text-textMuted opacity-50" />
                                <span className="text-textMuted text-sm">Hali hech kim aniqlanmadi</span>
                            </div>
                        ) : (
                            displayedPersons.map(p => (
                                <motion.div
                                    key={p.id}
                                    onClick={() => setSelectedPerson(p)}
                                    className={`relative p-4 rounded-2xl cursor-pointer transition-all duration-300 group overflow-hidden shrink-0 border ${selectedPerson?.id === p.id
                                        ? 'bg-primary/10 border-primary/30 shadow-sm'
                                        : 'glass-panel hover:bg-white border-borderDark hover:border-primary/20'
                                        }`}
                                    whileHover={{ scale: 1.01 }}
                                    whileTap={{ scale: 0.99 }}
                                >
                                    {selectedPerson?.id === p.id && (
                                        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary rounded-r-full" />
                                    )}
                                    <div className="flex justify-between items-start gap-2">
                                        <div className="flex gap-4 min-w-0">
                                            {/* Thumbnail */}
                                            <div className="relative w-16 h-16 rounded-xl bg-surfaceLight flex-shrink-0 overflow-hidden border border-borderDark">
                                                {p.thumbnail
                                                    ? <img src={`data:image/jpeg;base64,${p.thumbnail}`} alt="Person" className="w-full h-full object-cover" />
                                                    : <div className="w-full h-full flex items-center justify-center bg-surfaceLight text-textMuted uppercase text-[10px] font-bold">Rasm yo'q</div>
                                                }
                                                <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center shadow-sm ${p.is_registered ? 'bg-success' : 'bg-amber-500'}`}>
                                                    {p.is_registered
                                                        ? <ShieldCheck className="w-3 h-3 text-white" />
                                                        : <ShieldX className="w-3 h-3 text-white" />
                                                    }
                                                </div>
                                            </div>

                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="font-bold text-textMain text-sm truncate mb-0.5">
                                                    {p.full_name || <span className="text-amber-500 italic">Noma'lum shaxs</span>}
                                                </div>
                                                <div className="flex items-center gap-2 text-xs text-textMuted">
                                                    <History className="w-3.5 h-3.5" />
                                                    {formatDate(p.created_at)}
                                                </div>
                                                {p.cameras_detected?.length > 0 && (
                                                    <div className="flex items-center gap-1.5 mt-1.5">
                                                        <Camera className="w-3 h-3 text-accent" />
                                                        <span className="text-[10px] text-accent font-semibold">{p.cameras_detected.length} kamera</span>
                                                        <span className="text-[10px] text-textMuted truncate max-w-[110px]">
                                                            ({p.cameras_detected.slice(0, 2).join(', ')}{p.cameras_detected.length > 2 ? '...' : ''})
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            onClick={e => openDeleteModal(e, p)}
                                            className="p-2 text-textMuted hover:text-danger hover:bg-danger/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                                            title="O'chirish"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </motion.div>
                            ))
                        )}
                    </div>
                </div>

                {/* Detail panel */}
                <div className="glass-card flex flex-col h-full min-h-0 lg:col-span-8 overflow-hidden shadow-md bg-surface">
                    {!selectedPerson ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-textMuted p-6 h-full">
                            <div className="relative w-32 h-32 mb-6">
                                <div className="absolute inset-0 bg-primary/10 rounded-full blur-xl" />
                                <Activity className="w-full h-full opacity-20 drop-shadow-sm text-primary" />
                            </div>
                            <h3 className="text-2xl font-display font-bold text-textMain mb-2">Shaxs tanlanmadi</h3>
                            <p className="text-lg text-center max-w-md">
                                Tarix va harakat trayektoriyasini ko'rish uchun chap tomondagi ro'yxatdan shaxsni tanlang.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col h-full min-h-0 overflow-hidden">
                            {/* Selected person header */}
                            <div className="p-6 border-b border-borderDark bg-surfaceLight/80 shrink-0">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-5 min-w-0">
                                        {/* Avatar */}
                                        <div className="relative w-20 h-20 rounded-2xl bg-surfaceLight p-1 shadow-sm overflow-hidden border border-borderDark shrink-0">
                                            <div className="w-full h-full rounded-xl bg-surface flex items-center justify-center overflow-hidden">
                                                {selectedPerson.thumbnail
                                                    ? <img src={`data:image/jpeg;base64,${selectedPerson.thumbnail}`} alt="Person" className="w-full h-full object-cover" />
                                                    : <Users className="w-10 h-10 text-textMuted" />
                                                }
                                            </div>
                                            <div className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-md ${selectedPerson.is_registered ? 'bg-success' : 'bg-amber-500'}`}>
                                                {selectedPerson.is_registered
                                                    ? <ShieldCheck className="w-4 h-4 text-white" />
                                                    : <ShieldX className="w-4 h-4 text-white" />
                                                }
                                            </div>
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                <h2 className="text-2xl font-bold text-textMain font-display break-words">
                                                    {selectedPerson.full_name || <span className="text-amber-500">Noma'lum shaxs</span>}
                                                </h2>
                                                {selectedPerson.is_registered
                                                    ? <span className="badge badge-success text-[10px]">Bazada mavjud</span>
                                                    : <span className="badge text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/20">Noaniq</span>
                                                }
                                                <button onClick={openEditModal} className="p-1.5 text-textMuted hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                            </div>

                                            {selectedPerson.is_registered ? (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 mt-2">
                                                    {[
                                                        { label: 'Pasport:', value: selectedPerson.passport_number },
                                                        { label: 'PINFL:', value: selectedPerson.pinfl },
                                                        { label: 'Telefon:', value: selectedPerson.phone_number },
                                                    ].map(({ label, value }) => (
                                                        <div key={label} className="flex items-center gap-2">
                                                            <span className="text-xs text-textMuted w-16">{label}</span>
                                                            <span className="text-sm font-medium text-textMain font-mono">{value || '-'}</span>
                                                        </div>
                                                    ))}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-textMuted w-16">Tizim ID:</span>
                                                        <span className="text-xs font-medium text-textMuted bg-surfaceLight border border-borderDark px-1.5 py-1 rounded font-mono truncate max-w-[160px]">
                                                            {selectedPerson.external_id}
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="mt-2 flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                                                    <div>
                                                        <p className="text-sm font-semibold text-amber-700">Bazada bunday shaxs yo'q</p>
                                                        <p className="text-xs text-amber-600 mt-0.5">
                                                            Bu shaxs kameraga tushgan, ammo ma'lumotlar bazasida ro'yxatdan o'tmagan.
                                                            Ma'lumotlarini kiritish uchun "Tahrirlash" tugmasini bosing.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <button
                                        onClick={e => openDeleteModal(e, selectedPerson)}
                                        className="text-xs px-3 py-1.5 bg-danger/10 border border-danger/20 text-danger hover:bg-danger/20 rounded-xl transition-colors flex items-center gap-1 shadow-sm font-medium shrink-0"
                                    >
                                        <Trash2 className="w-3 h-3" /> O'chirish
                                    </button>
                                </div>
                            </div>

                            {/* History */}
                            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-surfaceLight/30 custom-scrollbar">
                                {historyLoading && history.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center h-full">
                                        <Activity className="w-12 h-12 text-primary animate-spin" />
                                        <p className="mt-4 text-lg font-medium text-textMain">Tarix yuklanmoqda...</p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-8">
                                        {history.length > 0 && gpsPointsCount > 0 ? (
                                            <motion.div
                                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                                className="w-full h-[420px] rounded-2xl relative overflow-hidden border border-borderDark shadow-sm shrink-0"
                                            >
                                                <Map key={selectedPerson.id} points={history} />
                                                <div className="absolute top-4 left-4 z-[1000] px-4 py-2 bg-white/90 backdrop-blur-md rounded-xl text-[11px] font-bold uppercase tracking-wide text-textMain flex items-center gap-2 border border-borderDark shadow-sm">
                                                    <MapPin className="w-4 h-4 text-accent" /> Harakat xaritasi
                                                </div>
                                            </motion.div>
                                        ) : history.length > 0 ? (
                                            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-700 text-sm flex items-center gap-2">
                                                <MapPin className="w-4 h-4" /> Ushbu shaxs uchun GPS ma'lumotlari mavjud emas.
                                            </div>
                                        ) : null}

                                        {history.length > 0 ? (
                                            <motion.div
                                                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                                className="glass-panel p-6 border-borderDark bg-surface"
                                            >
                                                <h3 className="text-lg font-bold flex items-center gap-3 mb-6 text-textMain font-display border-b border-borderDark pb-4">
                                                    <History className="w-5 h-5 text-accent" /> Harakatlar Xronologiyasi
                                                </h3>
                                                <div className="space-y-4">
                                                    {history.map((h, idx) => (
                                                        <div
                                                            key={`${h.camera_id || 'camera'}-${h.timestamp || idx}-${idx}`}
                                                            className="flex items-start gap-4 p-4 bg-surfaceLight rounded-xl border border-borderDark hover:bg-white transition-colors"
                                                        >
                                                            <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-xs font-bold text-textMuted border border-borderDark shadow-sm shrink-0">
                                                                {idx + 1}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="font-bold text-textMain text-sm">
                                                                    {h.camera_name || `Kamera #${h.camera_id}`}
                                                                </div>
                                                                <LocationBadge text={h.location} />
                                                                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-textMuted">
                                                                    <span className="inline-flex items-center gap-1">
                                                                        <Clock className="w-3 h-3" />
                                                                        {new Date(h.timestamp).toLocaleString('uz-UZ')}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            {h.latitude ? (
                                                                <div className="text-xs text-accent font-mono bg-accent/10 px-2 py-1 rounded-lg shrink-0">
                                                                    GPS: {Number(h.latitude).toFixed(4)}, {Number(h.longitude).toFixed(4)}
                                                                </div>
                                                            ) : (
                                                                <div className="text-xs text-textMuted font-mono bg-surface border border-borderDark px-2 py-1 rounded-lg shrink-0">
                                                                    No GPS
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </motion.div>
                                        ) : !historyLoading && (
                                            <div className="flex flex-col items-center justify-center py-16">
                                                <History className="w-12 h-12 text-textMuted opacity-50 mb-4" />
                                                <h3 className="text-xl font-bold text-textMain">Tarix topilmadi</h3>
                                                <p className="text-textMuted">Ushbu shaxs uchun harakatlar tarixi mavjud emas.</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ─── Modallar ─────────────────────────────────────────────────────── */}
            <AnimatePresence>

                {/* Add modal */}
                {isAddModalOpen && (
                    <ModalWrapper onClose={() => setIsAddModalOpen(false)}>
                        <h2 className="text-xl font-bold mb-4 text-textMain flex items-center gap-2">
                            <Plus className="w-5 h-5 text-success" /> Bazaga yangi shaxs qo'shish
                        </h2>
                        <form onSubmit={handleAddPerson} className="space-y-4">
                            {/* Rasm yuklash */}
                            <div className="flex flex-col items-center justify-center border-2 border-dashed border-borderDark rounded-xl p-4 bg-surfaceLight/50 hover:bg-surfaceLight transition-colors relative group">
                                <input
                                    type="file" accept="image/*" ref={addFileInputRef}
                                    onChange={handleAddImageChange} required
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                />
                                {previewImage ? (
                                    <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-primary shadow-md">
                                        <img src={previewImage} alt="Preview" className="w-full h-full object-cover" />
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center text-textMuted">
                                        <Upload className="w-8 h-8 mb-2 opacity-50 group-hover:text-primary transition-colors" />
                                        <span className="text-sm font-medium">Shaxs rasmini yuklang (yuzi aniq bo'lishi shart)</span>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <FormField label="F.I.SH. *">
                                    <input type="text" required value={addForm.full_name}
                                        onChange={updateAddField('full_name')}
                                        className="input-field" placeholder="Ism Familiya" />
                                </FormField>
                                <FormField label="Pasport">
                                    <input type="text" value={addForm.passport_number}
                                        onChange={updateAddField('passport_number')}
                                        className="input-field" placeholder="AA1234567" />
                                </FormField>
                                <FormField label="PINFL">
                                    <input type="text" value={addForm.pinfl}
                                        onChange={updateAddField('pinfl')}
                                        className="input-field" maxLength="14" placeholder="14 ta raqam" />
                                </FormField>
                                <FormField label="Telefon">
                                    <input type="text" value={addForm.phone_number}
                                        onChange={updateAddField('phone_number')}
                                        className="input-field" placeholder="+998..." />
                                </FormField>
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" className="btn-secondary"
                                    onClick={() => { setIsAddModalOpen(false); setPreviewImage(null); setAddForm(EMPTY_ADD_FORM); }}>
                                    Bekor qilish
                                </button>
                                <SpinnerBtn
                                    loading={adding} loadingText="Qo'shilmoqda..." text="Saqlash"
                                    icon={Check} disabled={!addForm.file}
                                    className="btn-primary !bg-success hover:!bg-emerald-600 flex items-center gap-2"
                                />
                            </div>
                        </form>
                    </ModalWrapper>
                )}

                {/* Edit modal */}
                {isEditModalOpen && (
                    <ModalWrapper onClose={() => setIsEditModalOpen(false)}>
                        <h2 className="text-xl font-bold mb-2 text-textMain flex items-center gap-2">
                            <Edit className="w-5 h-5 text-primary" /> Shaxs ma'lumotlarini tahrirlash
                        </h2>
                        {!selectedPerson?.is_registered && (
                            <p className="text-sm text-amber-600 mb-4 flex items-center gap-1.5 bg-amber-50 px-3 py-2 rounded-lg border border-amber-200">
                                <AlertTriangle className="w-4 h-4" />
                                Ma'lumotlarni to'ldiring va bu shaxs bazada ro'yxatdan o'tgan bo'ladi.
                            </p>
                        )}
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <FormField label="F.I.SH.">
                                    <input type="text" value={editForm.full_name}
                                        onChange={updateEditField('full_name')}
                                        className="input-field" placeholder="Masalan: Mamatov Asliddin" />
                                </FormField>
                                <FormField label="Pasport">
                                    <input type="text" value={editForm.passport_number}
                                        onChange={updateEditField('passport_number')}
                                        className="input-field" placeholder="AA1234567" />
                                </FormField>
                                <FormField label="PINFL (JShShIR)">
                                    <input type="text" value={editForm.pinfl}
                                        onChange={updateEditField('pinfl')}
                                        className="input-field" maxLength="14" placeholder="14 ta raqam" />
                                </FormField>
                                <FormField label="Telefon raqami">
                                    <input type="text" value={editForm.phone_number}
                                        onChange={updateEditField('phone_number')}
                                        className="input-field" placeholder="+998770000194" />
                                </FormField>
                            </div>
                            <FormField label="Izoh">
                                <textarea value={editForm.notes}
                                    onChange={updateEditField('notes')}
                                    className="input-field min-h-[80px] resize-none"
                                    placeholder="Qo'shimcha ma'lumotlar..." />
                            </FormField>
                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" className="btn-secondary" onClick={() => setIsEditModalOpen(false)}>
                                    Bekor qilish
                                </button>
                                <SpinnerBtn
                                    loading={saving} loadingText="Saqlanmoqda..." text="Saqlash"
                                    icon={Check}
                                    className="btn-primary flex items-center gap-2"
                                />
                            </div>
                        </form>
                    </ModalWrapper>
                )}

                {/* Delete modal */}
                {isDeleteModalOpen && (
                    <ModalWrapper onClose={() => setIsDeleteModalOpen(false)} maxWidth="max-w-md" zIndex="z-[70]">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center mb-4">
                                <Trash2 className="w-8 h-8 text-danger" />
                            </div>
                            <h2 className="text-xl font-bold mb-2 text-textMain">Shaxsni o'chirish</h2>
                            <p className="text-textMuted mb-6">
                                Siz rostdan ham{' '}
                                <span className="font-bold text-textMain">
                                    {personToDelete?.full_name || `#${personToDelete?.id}`}
                                </span>{' '}
                                ni bazadan o'chirib yubormoqchimisiz? Bu amalni ortga qaytarib
                                bo'lmaydi va unga tegishli barcha tarixiy ma'lumotlar o'chib ketadi.
                            </p>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setIsDeleteModalOpen(false)} className="btn-secondary flex-1">
                                    Bekor qilish
                                </button>
                                <button
                                    onClick={confirmDelete} disabled={deleting}
                                    className="btn-primary flex-1 !bg-danger hover:!bg-red-600 flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(239,68,68,0.3)]"
                                >
                                    {deleting ? (
                                        <><Activity className="w-4 h-4 animate-spin" /> O'chirilmoqda...</>
                                    ) : "Ha, o'chirish"}
                                </button>
                            </div>
                        </div>
                    </ModalWrapper>
                )}
            </AnimatePresence>
        </div>
    );
}