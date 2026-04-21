import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Activity, Lock, User, UserPlus } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import bgImage from '../assets/login_bg_tatu.jpg';

export default function Register() {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // We get the functions and state from the store
    const register = useAuthStore((state) => state.register);
    const isLoading = useAuthStore((state) => state.isLoading);
    const clearError = useAuthStore((state) => state.clearError);

    const navigate = useNavigate();

    // Clear any previous errors when the component mounts
    useEffect(() => {
        clearError();
    }, [clearError]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await register({
            full_name: fullName,
            email: email,
            password: password
        });
        
        if (result.success) {
            toast.success("Muvaffaqiyatli ro'yxatdan o'tdingiz! Login qilishingiz mumkin.");
            setTimeout(() => navigate('/login'), 2000);
        } else {
            // If registration fails, the store now returns the error message
            toast.error(result.message);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-background" style={{ backgroundImage: `url(${bgImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>

            {/* Background elements */}
            <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
            <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-accent/10 blur-[120px] rounded-full pointer-events-none" />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-md"
            >
                <div className="glass-card p-8 sm:p-10 relative overflow-hidden bg-surface shadow-xl">

                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />

                    <div className="text-center mb-8">
                        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 shadow-sm flex items-center justify-center mb-6">
                            <UserPlus className="w-8 h-8 text-primary" />
                        </div>
                        <h2 className="text-2xl font-bold mb-2 text-textMain">Ro'yxatdan O'tish</h2>
                        <p className="text-textMuted text-sm">Yangi hisob yarating</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* We are now using toasts for errors, so this part can be removed or kept as a fallback */}

                        <div>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="w-5 h-5 text-textMuted" />
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="input-field pl-12 bg-surfaceLight"
                                    placeholder="Ism va Familiya"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="w-5 h-5 text-textMuted" />
                                </div>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="input-field pl-12 bg-surfaceLight"
                                    placeholder="Email manzilingiz"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="w-5 h-5 text-textMuted" />
                                </div>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input-field pl-12 bg-surfaceLight"
                                    placeholder="Parol"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="btn-primary w-full flex items-center justify-center gap-2 group"
                        >
                            {isLoading ? 'Yaratilmoqda...' : 'Hisob Yaratish'}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-sm text-textMuted">
                        Allaqachon hisobingiz bormi?{' '}
                        <Link to="/login" className="text-primary hover:text-primaryHover font-medium transition-colors">
                            Kirish
                        </Link>
                    </p>
                </div>
            </motion.div>
        </div>
    );
}
