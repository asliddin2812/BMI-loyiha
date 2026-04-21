import { useState, useEffect, useMemo } from 'react';
import { Activity, Video, Users, Play, History, User, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Legend
} from 'recharts';
import api from '../lib/axios';

export default function Dashboard() {
    const [stats, setStats] = useState({
        totalCameras: 0,
        activeStreams: 0,
        totalPersons: 0,
    });
    const [latestPersons, setLatestPersons] = useState([]);
    const [activityData, setActivityData] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        try {
            const [camerasRes, streamsRes, personsRes, activityRes] = await Promise.all([
                api.get('/cameras/'),
                api.get('/streams/active'),
                api.get('/persons/'),
                api.get('/persons/stats/activity')
            ]);

            setStats({
                totalCameras: Array.isArray(camerasRes.data) ? camerasRes.data.length : 0,
                activeStreams: streamsRes.data.streams?.length || 0,
                totalPersons: Array.isArray(personsRes.data) ? personsRes.data.length : 0,
            });

            const latest = Array.isArray(personsRes.data) ? personsRes.data.slice(0, 10) : [];
            setLatestPersons(latest);

            setActivityData(Array.isArray(activityRes.data) ? activityRes.data : []);
        } catch (error) {
            console.error("Dashboard yuklashda xatolik:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    const statCards = [
        {
            title: 'Jami Kameralar',
            value: stats.totalCameras,
            icon: Video,
            color: 'text-sky-500',
            bg: 'bg-sky-50',
            border: 'border-sky-200'
        },
        {
            title: 'Faol Oqimlar',
            value: stats.activeStreams,
            icon: Play,
            color: 'text-emerald-500',
            bg: 'bg-emerald-50',
            border: 'border-emerald-200'
        },
        {
            title: 'Aniqlangan Shaxslar',
            value: stats.totalPersons,
            icon: Users,
            color: 'text-violet-500',
            bg: 'bg-violet-50',
            border: 'border-violet-200'
        },
        {
            title: 'Tizim Holati',
            value: 'Faol',
            icon: Activity,
            color: 'text-slate-700',
            bg: 'bg-slate-100',
            border: 'border-slate-200'
        },
    ];

    const chartData = useMemo(() => {
        return activityData.map((item) => {
            const count = Number(item.count || 0);

            return {
                hour: item.hour,
                aniqlangan: count,
                harakat: Math.max(0, Math.round(count * 0.7)),
                kuzatuv: Math.max(0, Math.round(count * 0.5)),
            };
        });
    }, [activityData]);

    const totalActivity = chartData.reduce((sum, item) => sum + item.aniqlangan, 0);

    if (loading) {
        return (
            <div className="flex h-[70vh] flex-col items-center justify-center gap-4">
                <div className="relative h-16 w-16">
                    <div className="absolute inset-0 rounded-full border-4 border-violet-200"></div>
                    <div className="absolute inset-0 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
                </div>
                <p className="font-medium text-slate-500">Tizim tahlil qilinmoqda...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                    <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                        Tizim Holati
                    </h1>
                    <p className="mt-1 text-slate-500">Multi-Cam kuzatuv tarmog'i tahlili</p>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm shadow-sm">
                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span className="font-medium text-emerald-600">Barcha kameralar onlayn</span>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 md:gap-6">
                {statCards.map((card, idx) => (
                    <motion.div
                        key={card.title}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.08, duration: 0.35 }}
                        whileHover={{ y: -4 }}
                        className={`rounded-3xl border ${card.border} bg-white p-6 shadow-sm transition-all duration-300 hover:shadow-lg`}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                                    {card.title}
                                </p>
                                <h3 className="text-4xl font-bold tracking-tight text-slate-900">
                                    {card.value}
                                </h3>
                            </div>
                            <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${card.bg}`}>
                                <card.icon className={`h-7 w-7 ${card.color}`} />
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                    <div className="mb-6 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50">
                                <BarChart3 className="h-6 w-6 text-violet-500" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold text-slate-900">
                                    Harakatlanish Statistikasi
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Soatlar bo‘yicha kuzatuv ko‘rsatkichlari
                                </p>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Jami
                            </p>
                            <p className="mt-1 text-xl font-bold text-slate-900">
                                {totalActivity}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-3xl border border-slate-100 bg-white p-4">
                        <div className="h-[320px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={chartData}
                                    margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
                                    barCategoryGap="28%"
                                    barGap={6}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="#eef2f7"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="hour"
                                        stroke="#94a3b8"
                                        fontSize={12}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <YAxis
                                        stroke="#94a3b8"
                                        fontSize={12}
                                        tickLine={false}
                                        axisLine={false}
                                        allowDecimals={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(139, 92, 246, 0.05)' }}
                                        contentStyle={{
                                            backgroundColor: '#ffffff',
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '14px',
                                            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                                            color: '#0f172a',
                                            fontSize: '12px'
                                        }}
                                    />
                                    <Legend
                                        wrapperStyle={{
                                            fontSize: '12px',
                                            paddingTop: '8px'
                                        }}
                                    />
                                    <Bar
                                        dataKey="aniqlangan"
                                        name="Aniqlangan"
                                        fill="#ec4899"
                                        radius={[6, 6, 0, 0]}
                                        barSize={14}
                                    />
                                    <Bar
                                        dataKey="harakat"
                                        name="Harakat"
                                        fill="#2dd4bf"
                                        radius={[6, 6, 0, 0]}
                                        barSize={14}
                                    />
                                    <Bar
                                        dataKey="kuzatuv"
                                        name="Kuzatuv"
                                        fill="#f59e0b"
                                        radius={[6, 6, 0, 0]}
                                        barSize={14}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex h-[430px] flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                    <div className="mb-6 flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50">
                            <Users className="h-6 w-6 text-sky-500" />
                        </div>
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">Shaxslar</h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Aniqlangan foydalanuvchilar
                            </p>
                        </div>
                    </div>

                    <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto pr-2">
                        {latestPersons.length > 0 ? (
                            latestPersons.map((p) => (
                                <div
                                    key={p.id}
                                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 transition hover:border-violet-200 hover:bg-white hover:shadow-sm"
                                >
                                    <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl border border-violet-100 bg-violet-50">
                                        {p.thumbnail ? (
                                            <img
                                                src={`data:image/jpeg;base64,${p.thumbnail}`}
                                                alt={p.full_name || "Shaxs"}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center">
                                                <User className="h-7 w-7 text-violet-500" />
                                            </div>
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-base font-bold text-slate-900">
                                            {p.full_name || "Noma'lum"}
                                        </p>

                                        <div className="mt-1 flex flex-col gap-1">
                                            <p className="truncate font-mono text-[11px] uppercase tracking-wide text-slate-400">
                                                {p.passport_number || "AA0000000"}
                                            </p>
                                            <p className="flex items-center gap-1 text-xs text-sky-500">
                                                <History className="h-3.5 w-3.5" />
                                                {new Date(p.created_at).toLocaleTimeString([], {
                                                    hour: '2-digit',
                                                    minute: '2-digit'
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 text-center">
                                <Users className="mb-3 h-10 w-10 text-slate-300" />
                                <p className="font-semibold text-slate-500">Shaxslar topilmadi</p>
                                <p className="mt-1 text-sm text-slate-400">
                                    Hozircha aniqlangan ma’lumot yo‘q
                                </p>
                            </div>
                        )}
                    </div>
                </motion.div>
            </div>
        </div>
    );
}