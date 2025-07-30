import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { useState } from 'react';
import { Home, MessageSquare, Mic, Leaf, BarChart3 } from 'lucide-react';

// Premium main button icon (minimal, crisp, elegant)
const MainButtonIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 48 48"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle cx="24" cy="24" r="18" fill="#6366f1" />
    <circle cx="24" cy="24" r="15" fill="#fff" fillOpacity="0.08" />
    <circle cx="24" cy="24" r="13" fill="#a78bfa" />
    <circle cx="24" cy="24" r="10" fill="#fff" fillOpacity="0.12" />
    <circle cx="24" cy="24" r="8" fill="#7c3aed" />
    <circle cx="24" cy="24" r="6" fill="#fff" fillOpacity="0.18" />
    <circle cx="24" cy="24" r="4" fill="#fff" />
    <circle cx="24" cy="24" r="18" stroke="#fff" strokeWidth="2" />
  </svg>
);

const navigationItems: { id: string; icon: React.ElementType; label: string }[] = [
  { id: 'home', icon: Home, label: 'Home' },
  { id: 'wall', icon: MessageSquare, label: 'Anonymous Wall' },
  { id: 'speech', icon: Mic, label: 'Speech-to-Speech' },
  { id: 'calm', icon: Leaf, label: 'Calm Sounds' },
  { id: 'checkins', icon: BarChart3, label: 'Emotion Check-ins' }
];

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const { state, dispatch } = useApp();

  const handleNavigation = (pageId: string) => {
    dispatch({ type: 'SET_PAGE', payload: pageId });
    setIsOpen(false);
  };

  return (
    <div className="fixed left-6 top-1/2 transform -translate-y-1/2 z-50">
      <motion.div
        className="relative"
        initial={false}
        animate={isOpen ? "open" : "closed"}
      >
        {/* Main Menu Button - fixed position, not draggable */}
        <motion.button
          className="w-16 h-16 bg-white/10 shadow-xl flex items-center justify-center text-white hover:shadow-blue-500/25 transition-all duration-300 backdrop-blur-md border border-white/30 rounded-full overflow-hidden"
          style={{}}
          onClick={() => setIsOpen(!isOpen)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.97 }}
        >
          <MainButtonIcon className="w-12 h-12" />
        </motion.button>

        {/* Semi-circle Navigation */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              className="absolute left-0 top-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {navigationItems.map((item: { id: string; icon: React.ElementType; label: string }, index: number) => {
                const angle = (index * 36) - 72; // -72 to 72 degrees for semi-circle
                const radius = 120;
                const x = radius * Math.cos((angle * Math.PI) / 180);
                const y = radius * Math.sin((angle * Math.PI) / 180);

                return (
                  <motion.button
                    key={item.id}
                    className={`absolute w-12 h-12 rounded-full shadow-xl flex items-center justify-center text-white transition-all duration-300 backdrop-blur-md border border-white/10 ${
                      state.currentPage === item.id
                        ? 'bg-gradient-to-br from-teal-500 to-blue-500 shadow-teal-500/25'
                        : 'bg-gradient-to-br from-gray-800 to-gray-900 hover:from-gray-700 hover:to-gray-800 hover:shadow-white/10'
                    }`}
                    style={{
                      left: x + 32 - 24, // Center the button
                      top: y + 32 - 24
                    }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ delay: index * 0.1, duration: 0.2 }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleNavigation(item.id)}
                    title={item.label}
                  >
                    <item.icon className="w-5 h-5" />
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}