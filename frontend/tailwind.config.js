/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "#f8fafc", // Light gray background
                surface: "#ffffff",    // White surface
                surfaceLight: "#f1f5f9", // Lighter surface for hover/active
                primary: "#8b5cf6",    // Vibrant purple
                primaryHover: "#7c3aed",
                accent: "#0ea5e9",     // Vibrant blue accent
                success: "#10b981",    // Neon green
                danger: "#ef4444",     // Neon red
                textMain: "#0f172a",   // Dark text
                textMuted: "#64748b",  // Muted gray text
                borderDark: "#e2e8f0"  // Light border
            },
            fontFamily: {
                sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                display: ['Outfit', 'Inter', 'sans-serif'],
            },
            animation: {
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'float': 'float 6s ease-in-out infinite',
                'glow': 'glow 2s ease-in-out infinite alternate',
            },
            keyframes: {
                float: {
                    '0%, 100%': { transform: 'translateY(0)' },
                    '50%': { transform: 'translateY(-10px)' },
                },
                glow: {
                    '0%': { boxShadow: '0 0 10px rgba(139, 92, 246, 0.2)' },
                    '100%': { boxShadow: '0 0 20px rgba(139, 92, 246, 0.6)' },
                }
            },
            backgroundImage: {
                'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
                'glass-gradient': 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.6) 100%)',
            }
        },
    },
    plugins: [],
}