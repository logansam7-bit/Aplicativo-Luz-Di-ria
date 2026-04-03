import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { signIn, logOut, db, testConnection, handleFirestoreError, OperationType } from './lib/firebase';
import { Book, Heart, Home, Settings, Play, Pause, CheckCircle, Calendar, LogIn, LogOut, Loader2, ChevronRight, Volume2, Share2, X, MessageSquare, Bell, Trophy, Save, Moon, Sun, Instagram, Copy, Facebook, Twitter, Search, Maximize2, Minimize2, BookOpen, PenTool, Sliders, Monitor, Leaf } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, isYesterday, isToday, parseISO } from 'date-fns';
import { BIBLE_PLAN, BibleDay } from './lib/biblePlan';
import { ptBR } from 'date-fns/locale';
import { doc, getDoc, setDoc, updateDoc, collection, onSnapshot, getDocs, query, where } from 'firebase/firestore';
import { generateDailyDevotional, generateAudio, searchBible } from './lib/gemini';
import ReactMarkdown from 'react-markdown';

// --- Components ---

const Logo = ({ className = "", showText = true, size = 48 }: { className?: string, showText?: boolean, size?: number }) => (
  <div className={`flex flex-col items-center gap-2 ${className}`}>
    <div className="relative" style={{ width: size, height: size }}>
      {/* Book base */}
      <svg 
        viewBox="0 0 100 60" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full text-charcoal"
      >
        <path 
          d="M50 55C50 55 20 50 5 55V15C20 10 50 15 50 15M50 55C50 55 80 50 95 55V15C80 10 50 15 50 15" 
          stroke="currentColor" 
          strokeWidth="4" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        />
        <path 
          d="M50 15V55" 
          stroke="currentColor" 
          strokeWidth="2" 
          strokeLinecap="round"
        />
        {/* Book pages detail */}
        <path 
          d="M10 20C25 15 50 20 50 20M90 20C75 15 50 20 50 20" 
          stroke="currentColor" 
          strokeWidth="1" 
          strokeLinecap="round"
        />
      </svg>
      {/* Light rays */}
      <div className="absolute -top-[60%] left-1/2 -translate-x-1/2 flex gap-1 w-full justify-center">
        {[...Array(5)].map((_, i) => (
          <motion.div 
            key={i} 
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className="w-1 bg-gradient-to-t from-gold-primary to-transparent rounded-full origin-bottom"
            style={{ 
              height: i === 2 ? '40px' : i === 1 || i === 3 ? '30px' : '20px',
              transform: `rotate(${(i - 2) * 25}deg)` 
            }}
          />
        ))}
      </div>
    </div>
    {showText && (
      <h1 className="text-2xl font-display font-medium text-charcoal dark:text-dark-text tracking-tight mt-2">Luz diária</h1>
    )}
  </div>
);

const Sidebar = ({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (tab: string) => void }) => {
  const { user, profile, updateProfile } = useAuth();
  
  const tabs = [
    { id: 'home', icon: Home, label: 'Início' },
    { id: 'reading', icon: BookOpen, label: 'Leitura' },
    { id: 'journal', icon: PenTool, label: 'Diário' },
    { id: 'plans', icon: Calendar, label: 'Planos' },
  ];

  const toggleDarkMode = () => {
    const currentMode = profile?.theme?.mode || 'light';
    const newMode = currentMode === 'light' ? 'dark' : 'light';
    updateProfile({ theme: { ...profile?.theme, mode: newMode } });
  };

  return (
    <div className="fixed bottom-0 left-0 w-full bg-white/80 dark:bg-dark-card/80 backdrop-blur-xl border-t border-gold-light dark:border-dark-border flex justify-around py-4 md:relative md:w-64 md:h-screen md:flex-col md:justify-start md:border-r md:border-t-0 md:px-4 md:py-8 z-50 transition-all duration-300">
      <div className="hidden md:flex mb-12 px-2">
        <Logo size={40} />
      </div>

      <nav className="flex md:flex-col gap-2 w-full max-w-md md:max-w-none px-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col md:flex-row items-center gap-1 md:gap-4 px-4 py-3 rounded-[1.5rem] transition-all flex-1 md:flex-none ${
              activeTab === tab.id 
                ? 'text-gold-primary bg-gold-light/20 dark:bg-gold-primary/10' 
                : 'text-charcoal/40 dark:text-dark-muted hover:text-charcoal dark:hover:text-dark-text'
            }`}
          >
            <tab.icon size={22} strokeWidth={activeTab === tab.id ? 2.5 : 2} />
            <span className="text-[10px] md:text-sm font-display font-bold uppercase tracking-[0.15em] md:tracking-normal md:capitalize">{tab.label}</span>
          </button>
        ))}
        <button
          onClick={() => setActiveTab('settings')}
          className={`hidden md:flex items-center gap-4 px-4 py-3 rounded-[1.5rem] transition-all ${
            activeTab === 'settings' 
              ? 'text-gold-primary bg-gold-light/20 dark:bg-gold-primary/10' 
              : 'text-charcoal/40 dark:text-dark-muted hover:text-charcoal dark:hover:text-dark-text'
          }`}
        >
          <Settings size={22} strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
          <span className="text-sm font-display font-bold uppercase tracking-normal">Ajustes</span>
        </button>
      </nav>

      <div className="hidden md:mt-auto md:flex flex-col gap-4">
        <button 
          onClick={toggleDarkMode}
          className="flex items-center gap-3 px-4 py-2 text-charcoal/60 dark:text-dark-muted hover:text-gold-primary dark:hover:text-gold-primary hover:bg-gold-light/10 dark:hover:bg-dark-border/50 rounded-xl transition-all"
        >
          {profile?.theme?.mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          <span className="font-medium">{profile?.theme?.mode === 'dark' ? 'Modo Claro' : 'Modo Escuro'}</span>
        </button>

        {user ? (
          <button 
            onClick={logOut}
            className="flex items-center gap-3 px-4 py-2 text-charcoal/60 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
          >
            <LogOut size={20} />
            <span className="font-medium">Sair</span>
          </button>
        ) : (
          <button 
            onClick={signIn}
            className="flex items-center gap-3 px-4 py-2 bg-gold-primary text-white rounded-xl hover:bg-gold-dark transition-all shadow-md"
          >
            <LogIn size={20} />
            <span className="font-medium">Entrar</span>
          </button>
        )}
      </div>
    </div>
  );
};

const LoadingScreen = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-parchment dark:bg-dark-bg transition-colors duration-300">
    <motion.div
      animate={{ scale: [1, 1.05, 1] }}
      transition={{ repeat: Infinity, duration: 3 }}
    >
      <Logo size={120} showText={false} />
    </motion.div>
    <h2 className="text-3xl font-display font-medium text-charcoal dark:text-dark-text mt-8">Luz diária</h2>
    <p className="text-gold-primary font-bold tracking-widest uppercase text-xs animate-pulse mt-2">Preparando seu momento sagrado...</p>
  </div>
);

const ShareModal = ({ 
  isOpen, 
  onClose, 
  initialText, 
  shareUrl, 
  title 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  initialText: string, 
  shareUrl: string, 
  title: string 
}) => {
  const [text, setText] = useState(initialText);

  useEffect(() => {
    if (isOpen) setText(initialText);
  }, [initialText, isOpen]);

  const handlePlatformShare = async (platform: string) => {
    const fullText = `${text}\n\n${shareUrl}`;
    const encodedText = encodeURIComponent(fullText);
    const encodedUrl = encodeURIComponent(shareUrl);

    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodedText}`, '_blank');
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, '_blank');
    } else if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodedUrl}`, '_blank');
    } else if (platform === 'instagram') {
      try {
        await navigator.clipboard.writeText(fullText);
        alert("Texto copiado! Agora você pode colar no seu Instagram.");
        window.open('https://www.instagram.com/', '_blank');
      } catch (err) {
        console.error("Error copying:", err);
      }
    } else if (platform === 'copy') {
      try {
        await navigator.clipboard.writeText(fullText);
        alert("Copiado para a área de transferência!");
      } catch (err) {
        console.error("Error copying:", err);
      }
    } else if (platform === 'native' && navigator.share) {
      try {
        await navigator.share({
          title: title,
          text: text,
          url: shareUrl
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error("Error sharing:", err);
        }
      }
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-6 bg-charcoal/40 dark:bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white dark:bg-dark-card w-full max-w-lg rounded-[2.5rem] overflow-hidden shadow-2xl border border-gold-light dark:border-dark-border"
      >
        <div className="bg-gold-primary p-6 text-white flex items-center justify-between">
          <h3 className="font-display font-black uppercase tracking-widest text-sm">Personalizar Compartilhamento</h3>
          <button onClick={onClose} className="hover:bg-white/20 p-2 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-8 space-y-6">
          <div>
            <label className="block text-[10px] font-black text-charcoal/30 dark:text-dark-muted uppercase tracking-widest mb-3">Sua Mensagem</label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-48 bg-gold-light/5 dark:bg-dark-bg/50 border border-gold-light dark:border-dark-border rounded-2xl p-4 text-sm text-charcoal dark:text-dark-text focus:outline-none focus:border-gold-primary resize-none font-medium italic"
              placeholder="Escreva algo inspirador..."
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <button 
              onClick={() => handlePlatformShare('whatsapp')}
              className="flex flex-col items-center gap-2 p-4 bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/20 rounded-2xl hover:bg-green-100 dark:hover:bg-green-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                <MessageSquare size={20} />
              </div>
              <span className="text-[10px] font-black text-green-700 dark:text-green-400 uppercase tracking-widest">WhatsApp</span>
            </button>

            <button 
              onClick={() => handlePlatformShare('facebook')}
              className="flex flex-col items-center gap-2 p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20 rounded-2xl hover:bg-blue-100 dark:hover:bg-blue-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                <Facebook size={20} />
              </div>
              <span className="text-[10px] font-black text-blue-700 dark:text-blue-400 uppercase tracking-widest">Facebook</span>
            </button>

            <button 
              onClick={() => handlePlatformShare('twitter')}
              className="flex flex-col items-center gap-2 p-4 bg-sky-50 dark:bg-sky-900/10 border border-sky-100 dark:border-sky-900/20 rounded-2xl hover:bg-sky-100 dark:hover:bg-sky-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                <Twitter size={20} />
              </div>
              <span className="text-[10px] font-black text-sky-700 dark:text-sky-400 uppercase tracking-widest">Twitter</span>
            </button>

            <button 
              onClick={() => handlePlatformShare('instagram')}
              className="flex flex-col items-center gap-2 p-4 bg-purple-50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-900/20 rounded-2xl hover:bg-purple-100 dark:hover:bg-purple-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                <Instagram size={20} />
              </div>
              <span className="text-[10px] font-black text-purple-700 dark:text-purple-400 uppercase tracking-widest">Instagram</span>
            </button>

            <button 
              onClick={() => handlePlatformShare('copy')}
              className="flex flex-col items-center gap-2 p-4 bg-charcoal/5 dark:bg-dark-muted/10 border border-charcoal/10 dark:border-dark-muted/20 rounded-2xl hover:bg-charcoal/10 dark:hover:bg-dark-muted/20 transition-all group"
            >
              <div className="w-10 h-10 bg-charcoal/10 dark:bg-dark-muted/20 rounded-xl flex items-center justify-center text-charcoal dark:text-dark-text shadow-sm group-hover:scale-110 transition-transform">
                <Copy size={20} />
              </div>
              <span className="text-[10px] font-black text-charcoal/50 dark:text-dark-muted uppercase tracking-widest">Copiar</span>
            </button>

            {navigator.share && (
              <button 
                onClick={() => handlePlatformShare('native')}
                className="flex flex-col items-center gap-2 p-4 bg-gold-light/10 dark:bg-gold-primary/5 border border-gold-light dark:border-gold-primary/10 rounded-2xl hover:bg-gold-light/20 dark:hover:bg-gold-primary/10 transition-all group"
              >
                <div className="w-10 h-10 bg-gold-primary/10 rounded-xl flex items-center justify-center text-gold-primary shadow-sm group-hover:scale-110 transition-transform">
                  <Share2 size={20} />
                </div>
                <span className="text-[10px] font-black text-gold-primary uppercase tracking-widest">Outros</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const ReadingMode = ({ 
  isOpen, 
  onClose, 
  title, 
  content, 
  verse, 
  reference 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  title: string, 
  content: string, 
  verse?: string, 
  reference?: string 
}) => {
  const [fontSize, setFontSize] = useState(20);
  const [bgColor, setBgColor] = useState('parchment'); // parchment, white, dark, sepia

  const bgStyles: Record<string, string> = {
    parchment: 'bg-[#FDFBF7] text-charcoal',
    white: 'bg-white text-charcoal',
    dark: 'bg-[#121212] text-gray-200',
    sepia: 'bg-[#F4ECD8] text-[#5B4636]'
  };

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`fixed inset-0 z-[200] overflow-y-auto transition-colors duration-500 ${bgStyles[bgColor]}`}
    >
      <div className="max-w-3xl mx-auto px-8 py-20 relative">
        <div className="fixed top-8 right-8 flex flex-wrap justify-end items-center gap-4 z-[210]">
          <div className="flex bg-black/5 dark:bg-white/5 backdrop-blur-md rounded-2xl p-1 border border-black/10 dark:border-white/10">
            {['parchment', 'white', 'dark', 'sepia'].map((color) => (
              <button
                key={color}
                onClick={() => setBgColor(color)}
                className={`w-8 h-8 rounded-xl border-2 transition-all ${
                  bgColor === color ? 'border-gold-primary scale-110' : 'border-transparent opacity-50'
                }`}
                style={{ backgroundColor: color === 'parchment' ? '#FDFBF7' : color === 'white' ? '#FFFFFF' : color === 'dark' ? '#121212' : '#F4ECD8' }}
                title={color === 'parchment' ? 'Pergaminho' : color === 'white' ? 'Branco' : color === 'dark' ? 'Escuro' : 'Sépia'}
              />
            ))}
          </div>
          <div className="flex bg-black/5 dark:bg-white/5 backdrop-blur-md rounded-2xl p-1 border border-black/10 dark:border-white/10">
            <button 
              onClick={() => setFontSize(Math.max(14, fontSize - 2))} 
              className="w-10 h-10 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 rounded-xl transition-all"
              title="Diminuir Fonte"
            >
              <span className="text-xs font-bold">A-</span>
            </button>
            <button 
              onClick={() => setFontSize(Math.min(32, fontSize + 2))} 
              className="w-10 h-10 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 rounded-xl transition-all"
              title="Aumentar Fonte"
            >
              <span className="text-lg font-bold">A+</span>
            </button>
          </div>
          <button 
            onClick={onClose}
            className="w-12 h-12 bg-black/5 dark:bg-white/5 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 transition-all border border-black/10 dark:border-white/10"
            title="Sair do Modo Leitura"
          >
            <Minimize2 size={24} />
          </button>
        </div>

        <header className="text-center mb-16 space-y-6">
          <h1 className="text-4xl md:text-5xl font-display font-black italic leading-tight">{title}</h1>
          {reference && <p className="text-gold-primary font-display font-bold tracking-widest text-sm uppercase">{reference}</p>}
          {verse && (
            <div className="sacred-text text-2xl opacity-80 leading-relaxed max-w-2xl mx-auto italic">
              "{verse}"
            </div>
          )}
        </header>

        <div 
          className="prose prose-stone dark:prose-invert max-w-none leading-loose font-medium"
          style={{ fontSize: `${fontSize}px` }}
        >
          <ReactMarkdown>{content}</ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
};

const Footer = () => {
  const { profile } = useAuth();
  
  return (
    <footer className="mt-20 pt-20 border-t border-gold-light dark:border-dark-border pb-10">
      {!profile?.newsletterSubscribed && (
        <div className="mb-20">
          <NewsletterSignup source="footer" />
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-16">
        <div className="space-y-6">
          <Logo size={40} className="!items-start" />
          <p className="text-charcoal/50 dark:text-dark-muted text-sm leading-relaxed max-w-xs">
            Iluminando seu caminho diário com a sabedoria das escrituras e momentos de paz.
          </p>
          <div className="flex gap-4">
            <button className="w-10 h-10 bg-gold-light/20 dark:bg-dark-border/50 rounded-full flex items-center justify-center text-gold-primary hover:bg-gold-primary hover:text-white transition-all">
              <Instagram size={18} />
            </button>
            <button className="w-10 h-10 bg-gold-light/20 dark:bg-dark-border/50 rounded-full flex items-center justify-center text-gold-primary hover:bg-gold-primary hover:text-white transition-all">
              <Facebook size={18} />
            </button>
            <button className="w-10 h-10 bg-gold-light/20 dark:bg-dark-border/50 rounded-full flex items-center justify-center text-gold-primary hover:bg-gold-primary hover:text-white transition-all">
              <Twitter size={18} />
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <h4 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Navegação</h4>
          <ul className="space-y-3">
            {['Início', 'Leitura', 'Diário', 'Planos', 'Ajustes'].map((item) => (
              <li key={item}>
                <button className="text-sm font-medium text-charcoal/60 dark:text-dark-muted hover:text-gold-primary transition-colors">
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-6">
          <h4 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Recursos</h4>
          <ul className="space-y-3">
            {['Devocionais', 'Bíblia Online', 'Planos de Estudo', 'Comunidade'].map((item) => (
              <li key={item}>
                <button className="text-sm font-medium text-charcoal/60 dark:text-dark-muted hover:text-gold-primary transition-colors">
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-10 border-t border-gold-light/30 dark:border-dark-border/30">
        <p className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/30 dark:text-dark-muted">
          © {new Date().getFullYear()} Luz Diária. Todos os direitos reservados.
        </p>
        <div className="flex gap-8">
          <button className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/30 dark:text-dark-muted hover:text-gold-primary transition-colors">Privacidade</button>
          <button className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/30 dark:text-dark-muted hover:text-gold-primary transition-colors">Termos</button>
        </div>
      </div>
    </footer>
  );
};

const NewsletterSignup = ({ source = 'general', onSubscribed }: { source?: string, onSubscribed?: () => void }) => {
  const { user, profile, updateProfile } = useAuth();
  const [email, setEmail] = useState(profile?.email || '');
  const [loading, setLoading] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    
    setLoading(true);
    setError(null);
    
    try {
      if (user) {
        // For authenticated users, update their profile
        await updateProfile({ newsletterSubscribed: true });
      } else {
        // For unauthenticated users, save to leads collection
        const { setDoc, doc } = await import('firebase/firestore');
        await setDoc(doc(db, 'leads', email.toLowerCase()), {
          email: email.toLowerCase(),
          createdAt: new Date().toISOString(),
          source: source
        });
      }
      setSubscribed(true);
      if (onSubscribed) onSubscribed();
    } catch (err) {
      console.error("Error subscribing:", err);
      setError("Ocorreu um erro ao se inscrever. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (subscribed) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-900/20 rounded-3xl p-8 text-center"
      >
        <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white mx-auto mb-4 shadow-lg">
          <CheckCircle size={24} />
        </div>
        <h4 className="font-display font-bold text-green-800 dark:text-green-400">Inscrição Confirmada!</h4>
        <p className="text-green-700/70 dark:text-green-400/70 text-sm mt-2">Obrigado por se juntar à nossa comunidade.</p>
      </motion.div>
    );
  }

  return (
    <div className="bg-gold-primary/10 dark:bg-gold-primary/5 border border-gold-primary/20 rounded-[2.5rem] p-8 md:p-10 transition-colors duration-300">
      <div className="flex flex-col md:flex-row items-center gap-8">
        <div className="flex-1 space-y-4 text-center md:text-left">
          <div className="w-14 h-14 bg-gold-primary rounded-2xl flex items-center justify-center text-white shadow-xl mx-auto md:mx-0">
            <Bell size={28} />
          </div>
          <div>
            <h4 className="text-2xl font-display font-black text-charcoal dark:text-dark-text italic">Receba Luz Diária</h4>
            <p className="text-charcoal/60 dark:text-dark-muted text-sm font-medium mt-1">
              Inscreva-se para receber devocionais, reflexões e novidades diretamente no seu e-mail.
            </p>
          </div>
        </div>
        
        <form onSubmit={handleSubscribe} className="w-full md:w-auto flex-1 space-y-4">
          <div className="relative">
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Seu melhor e-mail"
              required
              className="w-full bg-white dark:bg-dark-card border border-gold-light dark:border-dark-border rounded-2xl px-6 py-4 text-sm text-charcoal dark:text-dark-text focus:outline-none focus:border-gold-primary transition-all shadow-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full px-8 py-4 bg-gold-primary text-white rounded-2xl font-display font-bold text-xs tracking-widest uppercase hover:bg-gold-dark transition-all shadow-xl shadow-gold-primary/20 disabled:opacity-50 flex items-center justify-center gap-3"
          >
            {loading ? (
              <Loader2 size={20} className="animate-spin" />
            ) : (
              <>
                <MessageSquare size={20} />
                Quero Receber
              </>
            )}
          </button>
          {error && <p className="text-red-500 text-[10px] font-bold text-center uppercase tracking-widest">{error}</p>}
        </form>
      </div>
    </div>
  );
};

const LeadCapture = () => {
  const { profile } = useAuth();
  if (profile?.newsletterSubscribed) return null;
  return <NewsletterSignup source="home_banner" />;
};

const HomeView = ({ onStartDevotional, onStartBiblePlan }: { onStartDevotional: () => void, onStartBiblePlan: () => void }) => {
  const { user, profile } = useAuth();
  const today = format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR });
  const rewards = profile?.rewards || { points: 0, streak: 0, totalReadings: 0 };
  const progress = profile?.readingPlanProgress || {};
  const nextDay = BIBLE_PLAN.find(day => !progress[day.day]) || BIBLE_PLAN[0];

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="flex justify-between items-start">
        <div>
          <p className="text-gold-primary font-display font-bold tracking-widest text-xs mb-2 uppercase">{today}</p>
          <h2 className="text-4xl font-display font-black text-charcoal dark:text-dark-text italic">
            Olá, {user?.displayName?.split(' ')[0] || 'seja bem-vindo'}!
          </h2>
        </div>
        <div className="flex gap-3">
          <div className="bg-white dark:bg-dark-card border border-gold-light dark:border-dark-border p-3 rounded-2xl shadow-sm flex items-center gap-2 transition-colors duration-300">
            <Trophy size={20} className="text-gold-primary" />
            <div className="text-right">
              <p className="text-[10px] font-black text-charcoal/30 dark:text-dark-muted uppercase tracking-widest leading-none">Pontos</p>
              <p className="text-lg font-display font-bold text-charcoal dark:text-dark-text leading-none">{rewards.points}</p>
            </div>
          </div>
          <div className="bg-white dark:bg-dark-card border border-gold-light dark:border-dark-border p-3 rounded-2xl shadow-sm flex items-center gap-2 transition-colors duration-300">
            <Calendar size={20} className="text-gold-primary" />
            <div className="text-right">
              <p className="text-[10px] font-black text-charcoal/30 dark:text-dark-muted uppercase tracking-widest leading-none">Sequência</p>
              <p className="text-lg font-display font-bold text-charcoal dark:text-dark-text leading-none">{rewards.streak} d</p>
            </div>
          </div>
        </div>
      </header>

      <div className="bible-border bg-white dark:bg-dark-card rounded-[2.5rem] p-10 text-charcoal dark:text-dark-text shadow-xl relative overflow-hidden transition-colors duration-300">
        <div className="relative z-10 text-center max-w-xl mx-auto">
          <Logo size={60} showText={false} className="mb-8" />
          <span className="display-title text-xs text-gold-primary font-bold mb-6 block uppercase tracking-widest">
            Versículo do Dia
          </span>
          <p className="text-3xl font-serif italic mb-8 leading-relaxed text-charcoal dark:text-dark-text">
            "Lâmpada para os meus pés é tua palavra, e luz para o meu caminho."
          </p>
          <div className="flex items-center justify-center gap-4">
            <div className="h-px w-8 bg-gold-light dark:bg-dark-border"></div>
            <p className="font-display font-bold text-gold-primary tracking-widest text-sm">Salmos 119:105</p>
            <div className="h-px w-8 bg-gold-light dark:bg-dark-border"></div>
          </div>
        </div>
        <div className="absolute -right-20 -bottom-20 opacity-[0.03] dark:opacity-[0.05] text-charcoal dark:text-white">
          <Book size={400} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <button 
          onClick={onStartDevotional}
          className="bg-white dark:bg-dark-card p-8 rounded-[2rem] border border-gold-light dark:border-dark-border shadow-sm hover:shadow-md transition-all text-left flex items-center gap-8 group"
        >
          <div className="w-16 h-16 bg-gold-light/20 dark:bg-gold-primary/10 rounded-2xl flex items-center justify-center text-gold-primary group-hover:bg-gold-primary group-hover:text-white transition-all shadow-inner">
            <Heart size={32} />
          </div>
          <div>
            <h3 className="font-display font-bold text-charcoal dark:text-dark-text text-lg tracking-tight">Devocional de Hoje</h3>
            <p className="text-charcoal/50 dark:text-dark-muted text-sm font-medium">Um momento sagrado de reflexão.</p>
          </div>
          <ChevronRight className="ml-auto text-gold-light dark:text-dark-border group-hover:text-gold-primary transition-colors" />
        </button>

        <button 
          onClick={onStartBiblePlan}
          className="bg-white dark:bg-dark-card p-8 rounded-[2rem] border border-gold-light dark:border-dark-border shadow-sm hover:shadow-md transition-all text-left flex items-center gap-8 group"
        >
          <div className="w-16 h-16 bg-gold-light/20 dark:bg-gold-primary/10 rounded-2xl flex items-center justify-center text-gold-primary group-hover:bg-gold-primary group-hover:text-white transition-all shadow-inner">
            <Calendar size={32} />
          </div>
          <div>
            <h3 className="font-display font-bold text-charcoal dark:text-dark-text text-lg tracking-tight">Plano de Leitura</h3>
            <p className="text-charcoal/50 dark:text-dark-muted text-sm font-medium">Sua caminhada pelas escrituras.</p>
          </div>
          <ChevronRight className="ml-auto text-gold-light dark:text-dark-border group-hover:text-gold-primary transition-colors" />
        </button>
      </div>

      {nextDay && (
        <div className="bg-gold-light/10 dark:bg-dark-border/20 p-10 rounded-[3rem] border border-gold-light dark:border-dark-border transition-colors duration-300">
          <div className="flex flex-col md:flex-row items-center gap-10">
            <div className="w-24 h-24 bg-gold-primary text-white rounded-3xl flex items-center justify-center font-display font-black text-3xl shadow-xl shadow-gold-primary/20">
              {nextDay.day}
            </div>
            <div className="flex-1 text-center md:text-left space-y-4">
              <span className="display-title text-[10px] font-black text-gold-primary uppercase tracking-widest block">Próximo Passo no Plano</span>
              <h3 className="text-2xl font-serif italic text-charcoal dark:text-dark-text leading-tight">"{nextDay.liturgy}"</h3>
              <p className="text-charcoal/50 dark:text-dark-muted font-medium text-sm">{nextDay.verse}</p>
            </div>
            <button 
              onClick={onStartBiblePlan}
              className="px-10 py-5 bg-charcoal dark:bg-dark-text text-white dark:text-dark-bg rounded-2xl font-display font-bold text-xs tracking-widest uppercase hover:opacity-90 transition-all shadow-xl"
            >
              Continuar Plano
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const DevotionalView = () => {
  const { user, profile, updateProfile } = useAuth();
  const [devotional, setDevotional] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [sourceNode, setSourceNode] = useState<AudioBufferSourceNode | null>(null);
  const [note, setNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isRead, setIsRead] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showPointsAnim, setShowPointsAnim] = useState(false);

  const dateKey = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    const fetchDevotional = async () => {
      const docRef = doc(db, 'devotionals', dateKey);
      try {
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setDevotional(docSnap.data());
        } else {
          try {
            const data = await generateDailyDevotional(dateKey);
            try {
              await setDoc(docRef, { ...data, date: dateKey });
              setDevotional(data);
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, `devotionals/${dateKey}`);
            }
          } catch (error) {
            console.error("Error generating devotional:", error);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `devotionals/${dateKey}`);
      }
      setLoading(false);
    };

    const fetchNote = async () => {
      if (!user) return;
      const noteRef = doc(db, 'users', user.uid, 'notes', dateKey);
      try {
        const noteSnap = await getDoc(noteRef);
        if (noteSnap.exists()) {
          setNote(noteSnap.data().content);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}/notes/${dateKey}`);
      }
    };

    fetchDevotional();
    fetchNote();

    // Check if already read today
    if (profile?.rewards?.lastReadingDate === dateKey) {
      setIsRead(true);
    }

    return () => {
      if (audioContext) {
        audioContext.close();
      }
    };
  }, [user, profile]);

  const handleSaveNote = async () => {
    if (!user) return;
    setIsSavingNote(true);
    try {
      const noteRef = doc(db, 'users', user.uid, 'notes', dateKey);
      await setDoc(noteRef, {
        content: note,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/notes/${dateKey}`);
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleMarkAsRead = async () => {
    if (!user || isRead) return;
    
    const rewards = profile?.rewards || { points: 0, streak: 0, totalReadings: 0, lastReadingDate: '' };
    let newStreak = rewards.streak || 0;
    const lastDate = rewards.lastReadingDate;

    if (!lastDate) {
      newStreak = 1;
    } else {
      const lastDateObj = parseISO(lastDate);
      if (isYesterday(lastDateObj)) {
        newStreak += 1;
      } else if (!isToday(lastDateObj)) {
        newStreak = 1;
      }
    }

    const newRewards = {
      points: (rewards.points || 0) + 10,
      streak: newStreak,
      totalReadings: (rewards.totalReadings || 0) + 1,
      lastReadingDate: dateKey
    };

    try {
      await updateProfile({
        rewards: newRewards
      });
      setIsRead(true);
      setIsSuccess(true);
      setShowPointsAnim(true);
      setTimeout(() => {
        setShowPointsAnim(false);
        setIsSuccess(false);
      }, 3000);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handlePlayAudio = async () => {
    if (audioContext && sourceNode) {
      if (isPlaying) {
        await audioContext.suspend();
        setIsPlaying(false);
      } else {
        await audioContext.resume();
        setIsPlaying(true);
      }
      return;
    }

    if (!devotional) return;

    try {
      setIsPlaying(true);
      const textToSpeak = `${devotional.title}. ${devotional.verse}. ${devotional.content}. ${devotional.prayer}`;
      const base64 = await generateAudio(textToSpeak);
      
      if (base64) {
        const binaryString = window.atob(base64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        // PCM data is 16-bit Little Endian, 24kHz
        const pcmData = new Int16Array(bytes.buffer);
        const floatData = new Float32Array(pcmData.length);
        for (let i = 0; i < pcmData.length; i++) {
          floatData[i] = pcmData[i] / 32768.0;
        }

        const context = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const buffer = context.createBuffer(1, floatData.length, 24000);
        buffer.getChannelData(0).set(floatData);

        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => setIsPlaying(false);
        
        setAudioContext(context);
        setSourceNode(source);
        source.start();
        setIsPlaying(true);
      } else {
        setIsPlaying(false);
      }
    } catch (error) {
      console.error("Error playing audio:", error);
      setIsPlaying(false);
    }
  };

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isReadingModeOpen, setIsReadingModeOpen] = useState(false);

  const handleShare = async () => {
    if (!devotional) return;
    setIsShareModalOpen(true);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="animate-spin text-gold-primary mb-4" size={40} />
      <p className="text-charcoal/60 font-medium">Preparando sua mensagem sagrada...</p>
    </div>
  );

  if (!devotional) return <div className="text-center py-20 text-charcoal">Erro ao carregar devocional.</div>;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-3xl mx-auto space-y-10 pb-20"
    >
      <div className="relative h-80 rounded-[3rem] overflow-hidden shadow-2xl bible-border transition-colors duration-300">
        <img 
          src="https://picsum.photos/seed/sacred/1200/800" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          alt="Cabeçalho do Devocional"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 dark:from-black/80 via-charcoal/20 dark:via-black/20 to-transparent flex items-end p-10">
          <div className="text-white w-full flex items-end justify-between">
            <div>
              <h2 className="text-4xl font-display font-black mb-3 italic leading-tight">{devotional.title}</h2>
              <p className="text-gold-primary font-display font-bold tracking-widest text-sm">{devotional.reference}</p>
            </div>
            <div className="relative flex gap-2">
              <button 
                onClick={() => setIsReadingModeOpen(true)}
                className="w-12 h-12 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-all backdrop-blur-md border border-white/20"
                title="Modo Leitura"
              >
                <Maximize2 size={24} />
              </button>
              <button 
                onClick={handleShare}
                className="w-12 h-12 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-all backdrop-blur-md border border-white/20"
                title="Compartilhar"
              >
                <Share2 size={24} />
              </button>
              
              <AnimatePresence>
                {isShareModalOpen && (
                  <ShareModal
                    isOpen={isShareModalOpen}
                    onClose={() => setIsShareModalOpen(false)}
                    initialText={`*${devotional.title}*\n\n"${devotional.verse}" (${devotional.reference})\n\n${devotional.content}\n\n_Oração: ${devotional.prayer}_`}
                    shareUrl={window.location.href}
                    title={devotional.title}
                  />
                )}
              </AnimatePresence>

              <AnimatePresence>
                {isReadingModeOpen && (
                  <ReadingMode
                    isOpen={isReadingModeOpen}
                    onClose={() => setIsReadingModeOpen(false)}
                    title={devotional.title}
                    content={devotional.content}
                    verse={devotional.verse}
                    reference={devotional.reference}
                  />
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between bg-white dark:bg-dark-card p-8 rounded-[2rem] border border-gold-light dark:border-dark-border shadow-sm transition-colors duration-300">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 bg-gold-primary rounded-2xl flex items-center justify-center text-white shadow-lg">
            <Volume2 size={28} />
          </div>
          <div>
            <p className="font-display font-bold text-charcoal dark:text-dark-text tracking-tight">Ouvir Devocional</p>
            <p className="text-charcoal/50 dark:text-dark-muted text-sm font-medium">Meditação guiada em áudio</p>
          </div>
        </div>
        <button 
          onClick={handlePlayAudio}
          className="w-16 h-16 bg-gold-light/20 dark:bg-dark-border/30 rounded-full flex items-center justify-center text-gold-primary shadow-inner hover:shadow-md transition-all border border-gold-light dark:border-dark-border"
        >
          {isPlaying ? <Pause size={32} /> : <Play size={32} className="ml-1" />}
        </button>
      </div>

      <div className="bg-white dark:bg-dark-card p-10 rounded-[2.5rem] border border-gold-light dark:border-dark-border shadow-sm space-y-8 relative transition-colors duration-300">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-white dark:bg-dark-card border border-gold-light dark:border-dark-border rounded-full flex items-center justify-center text-gold-primary shadow-sm transition-colors duration-300">
          <Book size={20} />
        </div>

        <div className="text-center py-4">
          <div className="sacred-text text-2xl text-charcoal/80 dark:text-dark-text/80 leading-relaxed max-w-2xl mx-auto">
            "{devotional.verse}"
          </div>
        </div>
        
        <div className="prose prose-stone dark:prose-invert max-w-none text-charcoal/90 dark:text-dark-text/90 leading-loose text-lg font-medium">
          <ReactMarkdown>{devotional.content}</ReactMarkdown>
        </div>

        <div className="pt-10 border-t border-gold-light dark:border-dark-border text-center space-y-8">
          <div className="space-y-6">
            <h3 className="display-title text-gold-primary text-xs font-black uppercase tracking-widest">Oração do Dia</h3>
            <p className="sacred-text text-xl leading-relaxed text-charcoal/80 dark:text-dark-text/80 italic max-w-2xl mx-auto">
              {devotional.prayer}
            </p>
          </div>

          <div className="pt-10 border-t border-gold-light dark:border-dark-border space-y-6 text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-gold-primary">
                <MessageSquare size={20} />
                <h4 className="display-title text-xs font-black uppercase tracking-widest">Minhas Anotações</h4>
              </div>
              <button 
                onClick={handleSaveNote}
                disabled={isSavingNote}
                className="flex items-center gap-2 px-4 py-2 bg-gold-light/20 dark:bg-gold-primary/10 text-gold-primary rounded-xl text-xs font-bold hover:bg-gold-light/30 transition-all disabled:opacity-50"
              >
                {isSavingNote ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {isSavingNote ? 'Salvando...' : 'Salvar Nota'}
              </button>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="O que Deus falou ao seu coração hoje?"
              className="w-full h-40 p-6 bg-gold-light/5 dark:bg-dark-bg/50 border border-gold-light dark:border-dark-border rounded-[2rem] text-charcoal dark:text-dark-text placeholder:text-charcoal/30 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-gold-primary/20 transition-all resize-none font-medium"
            />
          </div>

          <div className="pt-10 relative">
            <AnimatePresence>
              {showPointsAnim && (
                <motion.div
                  initial={{ opacity: 0, y: 0 }}
                  animate={{ opacity: 1, y: -50 }}
                  exit={{ opacity: 0 }}
                  className="absolute left-1/2 -translate-x-1/2 top-0 text-gold-primary font-display font-black text-2xl z-50 pointer-events-none"
                >
                  +10 PONTOS! ✨
                </motion.div>
              )}
            </AnimatePresence>
            <motion.button
              onClick={handleMarkAsRead}
              disabled={isRead}
              whileHover={!isRead ? { scale: 1.01 } : {}}
              whileTap={!isRead ? { scale: 0.98 } : {}}
              initial={false}
              animate={isSuccess ? { 
                scale: [1, 1.05, 1],
                backgroundColor: profile?.theme?.mode === 'dark' ? '#065f46' : '#dcfce7',
                transition: { duration: 0.4 }
              } : isRead ? { scale: 1 } : {}}
              className={`w-full py-6 rounded-[2rem] font-display font-bold text-sm tracking-widest uppercase transition-all flex items-center justify-center gap-3 shadow-xl ${
                isRead 
                  ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800 cursor-default' 
                  : 'bg-gold-primary text-white hover:bg-gold-dark'
              }`}
            >
              <motion.div
                key={isRead ? 'read' : 'unread'}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                {isRead ? <CheckCircle size={24} /> : <Book size={24} />}
              </motion.div>
              <AnimatePresence mode="wait">
                <motion.span
                  key={isSuccess ? 'success' : isRead ? 'read' : 'unread'}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  {isSuccess ? 'Excelente! +10 Pontos' : isRead ? 'Leitura Concluída' : 'Marcar como Lido (+10 Pontos)'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const BiblePlanView = () => {
  const { user, profile, updateProfile } = useAuth();
  const [progress, setProgress] = useState<Record<string, boolean>>(profile?.readingPlanProgress || {});
  const [selectedDay, setSelectedDay] = useState<BibleDay | null>(null);
  const [showPointsAnim, setShowPointsAnim] = useState(false);

  const toggleDay = async (day: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    const isCompleting = !progress[day];
    const newProgress = { ...progress, [day]: isCompleting };
    setProgress(newProgress);
    
    const updates: any = { readingPlanProgress: newProgress };
    
    if (isCompleting) {
      const rewards = profile?.rewards || { points: 0, streak: 0, totalReadings: 0, lastReadingDate: '' };
      updates.rewards = {
        ...rewards,
        points: (rewards.points || 0) + 5, // 5 points for bible plan day
        totalReadings: (rewards.totalReadings || 0) + 1
      };
      setShowPointsAnim(true);
      setTimeout(() => setShowPointsAnim(false), 3000);
    }

    try {
      await updateProfile(updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isReadingModeOpen, setIsReadingModeOpen] = useState(false);

  const handleShare = async (day: BibleDay) => {
    setIsShareModalOpen(true);
  };

  return (
    <div className="space-y-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 relative">
        <AnimatePresence>
          {showPointsAnim && (
            <motion.div
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: 1, y: -40 }}
              exit={{ opacity: 0 }}
              className="absolute right-0 top-0 text-gold-primary font-display font-black text-xl z-50 pointer-events-none"
            >
              +5 PONTOS! ✨
            </motion.div>
          )}
        </AnimatePresence>
        <div>
          <h2 className="text-4xl font-display font-black text-charcoal dark:text-dark-text italic">Plano de 30 Dias</h2>
          <p className="text-charcoal/50 dark:text-dark-muted font-medium">Liturgia diária, reflexões e inspiração sagrada.</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="bg-gold-light/20 dark:bg-gold-primary/10 px-5 py-2.5 rounded-2xl text-gold-primary font-display font-bold text-xs flex items-center gap-2 border border-gold-light dark:border-dark-border transition-colors duration-300">
            <CheckCircle size={18} />
            {Object.values(progress).filter(Boolean).length} / 30 CONCLUÍDOS
          </div>
          <div className="w-48 h-2 bg-gold-light/20 dark:bg-dark-border/30 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${(Object.values(progress).filter(Boolean).length / 30) * 100}%` }}
              className="h-full bg-gold-primary"
            />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-20">
        {BIBLE_PLAN.map((item) => (
          <motion.div
            key={item.day}
            whileHover={{ y: -4 }}
            onClick={() => setSelectedDay(item)}
            className={`group relative p-10 rounded-[2.5rem] border transition-all cursor-pointer overflow-hidden ${
              progress[item.day] 
                ? 'bg-white dark:bg-dark-card border-green-200 dark:border-green-900/50 shadow-sm' 
                : 'bg-white dark:bg-dark-card border-gold-light dark:border-dark-border shadow-sm hover:shadow-md hover:border-gold-primary dark:hover:border-gold-primary'
            }`}
          >
            {/* Inspiration Word Background Decor */}
            <div className="absolute -right-6 -top-6 opacity-[0.04] dark:opacity-[0.08] font-display font-black text-7xl rotate-12 pointer-events-none group-hover:opacity-[0.06] dark:group-hover:opacity-[0.12] transition-opacity text-charcoal dark:text-white">
              {item.inspiration}
            </div>

            {/* Check Button - Top Right */}
            <button 
              onClick={(e) => toggleDay(item.day, e)}
              className={`absolute top-6 right-6 w-10 h-10 rounded-full flex items-center justify-center transition-all border z-20 ${
                progress[item.day] 
                  ? 'bg-green-500 border-green-500 text-white' 
                  : 'bg-white dark:bg-dark-card border-gold-light dark:border-dark-border text-gold-light dark:text-dark-muted hover:border-green-500 hover:text-green-500'
              }`}
            >
              <CheckCircle size={20} />
            </button>

            <div className="flex flex-col items-center text-center gap-6">
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-display font-bold text-2xl transition-all shadow-inner ${
                progress[item.day] ? 'bg-green-500 text-white' : 'bg-gold-light/20 dark:bg-gold-primary/10 text-gold-primary group-hover:bg-gold-primary group-hover:text-white'
              }`}>
                {item.day}
              </div>
              
              <div className="space-y-4">
                <span className="display-title text-[10px] font-black text-gold-primary uppercase tracking-widest block">
                  {item.verse}
                </span>

                <h3 className="text-2xl font-serif font-bold text-charcoal dark:text-dark-text leading-tight italic">
                  {item.liturgy}
                </h3>

                <div className="flex items-center justify-center gap-2">
                  <span className="px-4 py-1.5 bg-gold-light/20 dark:bg-dark-border/50 text-gold-primary dark:text-gold-primary text-[10px] font-display font-black rounded-lg uppercase tracking-widest border border-gold-light dark:border-dark-border">
                    {item.inspiration}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedDay && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-charcoal/40 dark:bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white dark:bg-dark-card w-full max-w-xl rounded-[3rem] overflow-hidden shadow-2xl bible-border transition-colors duration-300"
            >
              <div className="bg-charcoal dark:bg-black p-10 text-white relative">
                <button 
                  onClick={() => setSelectedDay(null)}
                  className="absolute top-8 right-8 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors border border-white/10"
                >
                  <X size={24} />
                </button>
                <p className="display-title text-gold-primary text-xs font-black mb-4">Dia {selectedDay.day} • {selectedDay.verse}</p>
                <h3 className="text-3xl font-serif italic leading-relaxed">"{selectedDay.liturgy}"</h3>
              </div>
              
              <div className="p-10 space-y-8">
                <div>
                  <h4 className="display-title text-gold-primary text-[10px] font-black mb-4 uppercase tracking-widest">Reflexão Sagrada</h4>
                  <p className="text-charcoal/80 dark:text-dark-text/80 text-xl leading-relaxed font-medium italic">{selectedDay.reflection}</p>
                </div>

                <div className="pt-8 border-t border-gold-light dark:border-dark-border flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <h4 className="display-title text-charcoal/30 dark:text-dark-muted text-[10px] font-black mb-2 uppercase tracking-widest">Palavra de Inspiração</h4>
                    <p className="text-3xl font-display font-black text-gold-primary tracking-tighter">{selectedDay.inspiration}</p>
                  </div>
                  <div className="flex gap-2 relative">
                    <button
                      onClick={() => setIsReadingModeOpen(true)}
                      className="w-14 h-14 bg-gold-light/20 dark:bg-dark-border/50 text-gold-primary rounded-2xl flex items-center justify-center hover:bg-gold-primary hover:text-white transition-all border border-gold-light dark:border-dark-border"
                      title="Modo Leitura"
                    >
                      <Maximize2 size={24} />
                    </button>

                    <button
                      onClick={() => setIsShareModalOpen(true)}
                      className="w-14 h-14 bg-gold-light/20 dark:bg-dark-border/50 text-gold-primary rounded-2xl flex items-center justify-center hover:bg-gold-primary hover:text-white transition-all border border-gold-light dark:border-dark-border"
                      title="Compartilhar"
                    >
                      <Share2 size={24} />
                    </button>

                    <AnimatePresence>
                      {isShareModalOpen && (
                        <ShareModal
                          isOpen={isShareModalOpen}
                          onClose={() => setIsShareModalOpen(false)}
                          initialText={`*Plano de Leitura Bíblica - Dia ${selectedDay.day}*\n\n"${selectedDay.liturgy}" (${selectedDay.verse})\n\n_${selectedDay.reflection}_\n\nInspiração: ${selectedDay.inspiration}`}
                          shareUrl={window.location.href}
                          title={`Dia ${selectedDay.day} - Plano Bíblico`}
                        />
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {isReadingModeOpen && (
                        <ReadingMode
                          isOpen={isReadingModeOpen}
                          onClose={() => setIsReadingModeOpen(false)}
                          title={`Dia ${selectedDay.day} - ${selectedDay.liturgy}`}
                          content={selectedDay.reflection}
                          verse={selectedDay.verse}
                          reference={`Plano Bíblico - Inspiração: ${selectedDay.inspiration}`}
                        />
                      )}
                    </AnimatePresence>

                    <button
                      onClick={(e) => { toggleDay(selectedDay.day, e as any); setSelectedDay(null); }}
                      className={`px-8 py-4 rounded-2xl font-display font-bold text-xs tracking-widest uppercase transition-all flex items-center gap-3 ${
                        progress[selectedDay.day]
                          ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800'
                          : 'bg-gold-primary text-white shadow-xl shadow-gold-primary/20 hover:bg-gold-dark'
                      }`}
                    >
                      <CheckCircle size={20} />
                      {progress[selectedDay.day] ? 'CONCLUÍDO' : 'MARCAR COMO LIDO'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const SearchView = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<{ type: 'bible' | 'plan' | 'devotional', title: string, content: string, reference?: string, explanation?: string }[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    const newResults: any[] = [];

    // 1. Search in Bible Plan (local)
    const planMatches = BIBLE_PLAN.filter(day => 
      day.liturgy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      day.reflection.toLowerCase().includes(searchQuery.toLowerCase()) ||
      day.inspiration.toLowerCase().includes(searchQuery.toLowerCase())
    );
    planMatches.forEach(day => {
      newResults.push({
        type: 'plan',
        title: `Plano Bíblico - Dia ${day.day}`,
        content: day.reflection,
        reference: day.verse
      });
    });

    // 2. Search in Bible (Gemini)
    try {
      const bibleResults = await searchBible(searchQuery);
      bibleResults.forEach((res: any) => {
        newResults.push({
          type: 'bible',
          title: res.reference,
          content: res.verse,
          explanation: res.explanation
        });
      });
    } catch (error) {
      console.error("Error searching Bible:", error);
    }

    setResults(newResults);
    setIsSearching(false);
  };

  return (
    <div className="space-y-10 max-w-4xl mx-auto pb-20">
      <header>
        <h2 className="text-4xl font-display font-black text-charcoal dark:text-dark-text italic">Buscar</h2>
        <p className="text-charcoal/50 dark:text-dark-muted font-medium">Encontre versículos, reflexões e palavras de luz.</p>
      </header>

      <form onSubmit={handleSearch} className="relative">
        <input 
          type="text" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Pesquisar por versículos, temas ou palavras-chave..."
          className="w-full bg-white dark:bg-dark-card border border-gold-light dark:border-dark-border rounded-[2rem] px-8 py-6 text-lg text-charcoal dark:text-dark-text focus:outline-none focus:border-gold-primary shadow-sm transition-all pr-20"
        />
        <button 
          type="submit"
          disabled={isSearching}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-gold-primary text-white rounded-2xl flex items-center justify-center hover:bg-gold-dark transition-all shadow-lg shadow-gold-primary/20 disabled:opacity-50"
        >
          {isSearching ? <Loader2 className="animate-spin" size={24} /> : <Search size={24} />}
        </button>
      </form>

      <div className="space-y-6">
        {results.length > 0 ? (
          results.map((result, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-white dark:bg-dark-card p-8 rounded-[2rem] border border-gold-light dark:border-dark-border shadow-sm hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-2 inline-block ${
                    result.type === 'bible' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                    result.type === 'plan' ? 'bg-gold-light/20 text-gold-primary' :
                    'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                  }`}>
                    {result.type === 'bible' ? 'Bíblia' : result.type === 'plan' ? 'Plano de Leitura' : 'Devocional'}
                  </span>
                  <h3 className="text-xl font-display font-bold text-charcoal dark:text-dark-text">{result.title}</h3>
                </div>
              </div>
              <p className="text-charcoal/70 dark:text-dark-text/70 leading-relaxed italic mb-4">
                "{result.content}"
              </p>
              {result.explanation && (
                <div className="pt-4 border-t border-gold-light dark:border-dark-border">
                  <p className="text-sm text-charcoal/50 dark:text-dark-muted font-medium">
                    <span className="text-gold-primary font-bold">Contexto:</span> {result.explanation}
                  </p>
                </div>
              )}
            </motion.div>
          ))
        ) : searchQuery && !isSearching ? (
          <div className="text-center py-20">
            <p className="text-charcoal/40 dark:text-dark-muted font-medium">Nenhum resultado encontrado para "{searchQuery}".</p>
          </div>
        ) : !searchQuery && (
          <div className="text-center py-20">
            <Search size={48} className="text-gold-light dark:text-dark-border mx-auto mb-4 opacity-20" />
            <p className="text-charcoal/40 dark:text-dark-muted font-medium">Digite algo para começar sua busca espiritual.</p>
          </div>
        )}
      </div>
    </div>
  );
};

const JournalView = () => {
  return (
    <div className="space-y-10 max-w-4xl mx-auto pb-20">
      <header>
        <h2 className="text-4xl font-display font-black text-charcoal dark:text-dark-text italic tracking-tight">Diário Espiritual</h2>
        <p className="text-charcoal/50 dark:text-dark-muted font-medium">Registre suas conversas com o Criador.</p>
      </header>

      <div className="bg-white dark:bg-dark-card p-12 rounded-[3rem] border border-gold-light dark:border-dark-border text-center space-y-6">
        <div className="w-20 h-20 bg-gold-light/20 dark:bg-dark-border/50 rounded-full flex items-center justify-center text-gold-primary mx-auto">
          <PenTool size={40} />
        </div>
        <div className="space-y-2">
          <h3 className="text-2xl font-display font-bold text-charcoal dark:text-dark-text">Seu Jardim de Oração</h3>
          <p className="text-charcoal/50 dark:text-dark-muted max-w-md mx-auto">Em breve, você poderá registrar suas reflexões, orações e momentos de gratidão aqui.</p>
        </div>
        <button className="px-8 py-4 bg-gold-primary text-white rounded-2xl font-display font-bold text-xs tracking-widest uppercase shadow-xl shadow-gold-primary/20 opacity-50 cursor-not-allowed">
          Novo Registro
        </button>
      </div>
    </div>
  );
};

const SettingsView = () => {
  const { user, profile, updateProfile, logOut } = useAuth();
  const [brightness, setBrightness] = useState(profile?.readingSettings?.brightness || 50);
  const [notifTime, setNotifTime] = useState(profile?.notifications?.time || '07:30');
  const [notifEnabled, setNotifEnabled] = useState(profile?.notifications?.enabled || false);

  const theme = profile?.theme || {
    backgroundColor: '#FDFBF7',
    fontSize: '16px',
    fontFamily: 'font-serif',
    spacing: 'relaxed',
    mode: 'light'
  };

  const readingSettings = profile?.readingSettings || {
    focusMode: false,
    autoScroll: false,
    brightness: 50
  };

  const updateTheme = async (newTheme: any) => {
    try {
      await updateProfile({ theme: { ...theme, ...newTheme } });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const updateReadingSettings = async (newSettings: any) => {
    try {
      await updateProfile({ readingSettings: { ...readingSettings, ...newSettings } });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleUpdateNotifications = async (enabled: boolean, time: string) => {
    setNotifEnabled(enabled);
    setNotifTime(time);
    try {
      await updateProfile({ 
        notifications: { enabled, time } 
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const [hour, minute] = notifTime.split(':');

  return (
    <div className="space-y-12 max-w-2xl mx-auto pb-32">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-gold-light shadow-sm">
            <img src={profile?.photoURL || "https://picsum.photos/seed/user/100/100"} alt="Perfil" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <div className="flex flex-col">
            <span className="text-[8px] font-display font-black uppercase tracking-[0.2em] text-charcoal/30 dark:text-dark-muted">{format(new Date(), 'MMMM do', { locale: ptBR })}</span>
            <span className="text-sm font-display font-black italic text-gold-primary">Selah Sanctuary</span>
          </div>
        </div>
        <button className="w-10 h-10 bg-gold-light/10 dark:bg-dark-border/30 rounded-full flex items-center justify-center text-charcoal/40 hover:text-gold-primary transition-colors">
          <Settings size={18} />
        </button>
      </div>

      <header className="space-y-6">
        <h2 className="text-6xl font-display font-black text-charcoal dark:text-dark-text tracking-tight leading-[1.1]">Configurações de Leitura</h2>
        <p className="text-charcoal/50 dark:text-dark-muted font-medium text-xl leading-relaxed max-w-md">
          Personalize seu ambiente de contemplação para uma leitura mais profunda e tranquila.
        </p>
      </header>

      <div className="space-y-16">
        {/* Aparência */}
        <section className="space-y-8">
          <h3 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Aparência</h3>
          <div className="grid grid-cols-1 gap-8">
            {[
              { id: 'light', name: 'CLARO', color: '#FFFFFF', bg: 'bg-white' },
              { id: 'sepia', name: 'SÉPIA', color: '#F4ECD8', bg: 'bg-[#F4ECD8]' },
              { id: 'dark', name: 'ESCURO', color: '#121212', bg: 'bg-[#121212]' }
            ].map((mode) => (
              <div key={mode.id} className="space-y-4 text-center">
                <button 
                  onClick={() => {
                    const newMode = mode.id === 'dark' ? 'dark' : 'light';
                    const newBg = mode.id === 'sepia' ? '#F4ECD8' : mode.id === 'light' ? '#FFFFFF' : '#121212';
                    updateTheme({ mode: newMode, backgroundColor: newBg });
                  }}
                  className={`w-full aspect-[16/9] rounded-[2rem] border-2 transition-all relative overflow-hidden flex items-center justify-center ${
                    (theme.mode === mode.id || (theme.mode === 'light' && theme.backgroundColor === mode.color)) 
                      ? 'border-gold-primary shadow-xl scale-[1.02]' 
                      : 'border-gold-light/20 dark:border-dark-border'
                  } ${mode.bg}`}
                >
                  <div className="w-1/3 h-1 bg-charcoal/10 dark:bg-white/10 rounded-full mx-1"></div>
                  <div className="w-1/4 h-1 bg-charcoal/10 dark:bg-white/10 rounded-full mx-1"></div>
                  {(theme.mode === mode.id || (theme.mode === 'light' && theme.backgroundColor === mode.color)) && (
                    <div className="absolute top-4 right-4 w-6 h-6 bg-gold-primary rounded-full flex items-center justify-center text-white">
                      <CheckCircle size={14} strokeWidth={3} />
                    </div>
                  )}
                </button>
                <span className="text-[10px] font-display font-black tracking-[0.2em] text-charcoal/40 dark:text-dark-muted">{mode.name}</span>
              </div>
            ))}
          </div>

          <div className="space-y-6 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/40">Brilho da Tela</span>
              <Sun size={14} className="text-charcoal/40" />
            </div>
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={brightness}
              onChange={(e) => {
                const val = parseInt(e.target.value);
                setBrightness(val);
                updateReadingSettings({ brightness: val });
              }}
              className="w-full h-1.5 bg-gold-light/20 dark:bg-dark-border rounded-full appearance-none cursor-pointer accent-gold-primary"
            />
          </div>
        </section>

        {/* Tipografia */}
        <section className="space-y-8">
          <h3 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Tipografia</h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              { id: 'font-serif', name: 'SERIF', sample: 'Aa' },
              { id: 'font-sans', name: 'SANS', sample: 'Aa' }
            ].map((font) => (
              <button
                key={font.id}
                onClick={() => updateTheme({ fontFamily: font.id })}
                className={`flex items-center justify-center gap-4 py-8 rounded-[1.5rem] border-2 transition-all ${
                  theme.fontFamily === font.id 
                    ? 'border-gold-primary bg-gold-light/10 dark:bg-gold-primary/5' 
                    : 'border-gold-light/20 dark:border-dark-border'
                }`}
              >
                <span className={`text-3xl ${font.id === 'font-serif' ? 'font-serif' : 'font-sans'}`}>{font.sample}</span>
                <span className="text-[10px] font-display font-black tracking-[0.2em] text-charcoal/40">{font.name}</span>
              </button>
            ))}
          </div>

          <div className="space-y-6 pt-4">
            <span className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/40">Tamanho</span>
            <div className="flex items-center justify-between px-2">
              <span className="text-lg font-display font-black">Tt</span>
              <div className="flex-1 flex justify-between items-center mx-8">
                {['14px', '16px', '18px', '20px', '24px'].map((size) => (
                  <button 
                    key={size}
                    onClick={() => updateTheme({ fontSize: size })}
                    className={`w-3 h-3 rounded-full transition-all ${theme.fontSize === size ? 'bg-gold-primary scale-150' : 'bg-gold-light/40'}`}
                  />
                ))}
              </div>
              <span className="text-3xl font-display font-black">Tt</span>
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <span className="text-[10px] font-display font-black uppercase tracking-[0.2em] text-charcoal/40">Espaçamento</span>
            <div className="grid grid-cols-3 gap-2 bg-gold-light/10 dark:bg-dark-border/30 p-1.5 rounded-2xl">
              {[
                { id: 'normal', name: 'NORMAL' },
                { id: 'relaxed', name: 'RELAXADO' },
                { id: 'spacious', name: 'ESPAÇOSO' }
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => updateTheme({ spacing: s.id })}
                  className={`py-3 rounded-xl text-[10px] font-display font-black tracking-[0.1em] transition-all ${
                    theme.spacing === s.id 
                      ? 'bg-gold-primary text-white shadow-lg' 
                      : 'text-charcoal/40 hover:text-charcoal'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Experiência de Leitura */}
        <section className="space-y-8">
          <h3 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Experiência de Leitura</h3>
          <div className="space-y-4">
            {[
              { id: 'focusMode', name: 'Modo Foco', desc: 'Oculta Interface durante a leitura' },
              { id: 'autoScroll', name: 'Rolagem Automática', desc: 'Velocidade ajustável de leitura' }
            ].map((item) => (
              <div key={item.id} className="flex items-center justify-between p-8 bg-gold-light/10 dark:bg-dark-border/30 rounded-[2.5rem]">
                <div className="space-y-1">
                  <p className="text-xl font-display font-bold text-charcoal dark:text-dark-text">{item.name}</p>
                  <p className="text-sm text-charcoal/40 dark:text-dark-muted font-medium">{item.desc}</p>
                </div>
                <button 
                  onClick={() => updateReadingSettings({ [item.id]: !readingSettings[item.id as keyof typeof readingSettings] })}
                  className={`w-14 h-8 rounded-full relative transition-all ${readingSettings[item.id as keyof typeof readingSettings] ? 'bg-gold-primary' : 'bg-charcoal/10 dark:bg-dark-border'}`}
                >
                  <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${readingSettings[item.id as keyof typeof readingSettings] ? 'left-7' : 'left-1'}`} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Notificações */}
        <section className="space-y-8">
          <h3 className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-charcoal/30 dark:text-dark-muted">Notificações</h3>
          <div className="p-8 bg-gold-light/10 dark:bg-dark-border/30 rounded-[2.5rem] space-y-10">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xl font-display font-bold text-charcoal dark:text-dark-text">Lembrete Diário</p>
                <p className="text-sm text-charcoal/40 dark:text-dark-muted font-medium">Escolha o melhor momento para sua pausa.</p>
              </div>
              <button 
                onClick={() => handleUpdateNotifications(!notifEnabled, notifTime)}
                className={`w-14 h-8 rounded-full relative transition-all ${notifEnabled ? 'bg-gold-primary' : 'bg-charcoal/10 dark:bg-dark-border'}`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${notifEnabled ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            <div className="flex items-center justify-center gap-4">
              <div className="flex flex-col items-center gap-2">
                <span className="text-[8px] font-display font-black uppercase tracking-widest text-charcoal/30">HORA</span>
                <div className="w-20 h-20 bg-white dark:bg-dark-card rounded-2xl flex items-center justify-center text-3xl font-display font-black text-charcoal dark:text-dark-text shadow-sm">
                  {hour}
                </div>
              </div>
              <span className="text-3xl font-display font-black text-gold-primary mt-6">:</span>
              <div className="flex flex-col items-center gap-2">
                <span className="text-[8px] font-display font-black uppercase tracking-widest text-charcoal/30">MIN</span>
                <div className="w-20 h-20 bg-white dark:bg-dark-card rounded-2xl flex items-center justify-center text-3xl font-display font-black text-charcoal dark:text-dark-text shadow-sm">
                  {minute}
                </div>
              </div>
              <div className="flex flex-col gap-2 mt-6 ml-2">
                <button className="px-3 py-1.5 rounded-lg bg-gold-primary text-white text-[10px] font-display font-black">AM</button>
                <button className="px-3 py-1.5 rounded-lg bg-charcoal/5 dark:bg-dark-border text-charcoal/40 text-[10px] font-display font-black">PM</button>
              </div>
            </div>
            <input 
              type="time" 
              value={notifTime}
              onChange={(e) => handleUpdateNotifications(notifEnabled, e.target.value)}
              className="hidden"
            />
          </div>
        </section>

        <footer className="text-center space-y-8 pt-16">
          <div className="w-14 h-14 bg-gold-light/20 dark:bg-dark-border/50 rounded-full flex items-center justify-center text-gold-primary mx-auto">
            <Leaf size={28} />
          </div>
          <p className="text-charcoal/30 dark:text-dark-muted font-display font-bold italic text-sm max-w-xs mx-auto leading-relaxed">
            "Que a sua leitura seja como um jardim em florescimento."
          </p>
          <div className="pt-8">
            <button 
              onClick={logOut}
              className="text-[10px] font-display font-black uppercase tracking-[0.3em] text-red-400 hover:text-red-500 transition-colors"
            >
              Encerrar Sessão
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

// --- Main App ---

function AppContent() {
  const { user, loading, profile } = useAuth();
  const [activeTab, setActiveTab] = useState('home');

  useEffect(() => {
    testConnection();
  }, []);

  const themeStyles = profile?.theme ? {
    backgroundColor: profile.theme.backgroundColor,
    fontSize: profile.theme.fontSize,
    fontFamily: profile.theme.fontFamily === 'font-serif' ? '"Lora", serif' : '"Inter", sans-serif',
    spacing: profile.theme.spacing || 'relaxed'
  } : {
    spacing: 'relaxed'
  };

  useEffect(() => {
    if (profile?.theme?.mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [profile?.theme?.mode]);

  if (loading) return <LoadingScreen />;

  if (!user) {
    return (
      <div className="min-h-screen bg-parchment dark:bg-dark-bg flex flex-col items-center justify-center p-6 text-center transition-colors duration-300">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md space-y-12"
        >
          <Logo size={120} />
          <div className="space-y-4">
            <p className="text-charcoal/70 dark:text-dark-text/70 text-lg leading-relaxed font-medium">
              Sua jornada espiritual começa aqui. Receba devocionais diários, 
              planos de leitura e momentos de paz.
            </p>
          </div>
          <button 
            onClick={signIn}
            className="w-full py-4 bg-gold-primary text-white rounded-2xl font-display font-bold text-sm tracking-widest uppercase shadow-xl hover:bg-gold-dark transition-all flex items-center justify-center gap-3"
          >
            <LogIn size={24} />
            Entrar com Google
          </button>
          <p className="text-charcoal/40 dark:text-dark-muted text-xs font-bold uppercase tracking-widest">
            Ao entrar, você concorda com nossos termos.
          </p>

          <div className="pt-12 border-t border-gold-light dark:border-dark-border">
            <NewsletterSignup source="login_page" />
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div 
      className="min-h-screen md:flex transition-colors duration-500 bg-parchment dark:bg-dark-bg" 
      style={profile?.theme?.mode !== 'dark' ? { backgroundColor: themeStyles.backgroundColor } : {}}
    >
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main 
        className={`flex-1 p-6 md:p-12 max-w-6xl mx-auto w-full overflow-y-auto pb-24 md:pb-12 transition-all duration-500 spacing-${themeStyles.spacing}`} 
        style={{ fontSize: themeStyles.fontSize, fontFamily: themeStyles.fontFamily }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'home' && (
              <HomeView 
                onStartDevotional={() => setActiveTab('reading')} 
                onStartBiblePlan={() => setActiveTab('plans')} 
              />
            )}
            {activeTab === 'reading' && <DevotionalView />}
            {activeTab === 'journal' && <JournalView />}
            {activeTab === 'plans' && <BiblePlanView />}
            {activeTab === 'settings' && <SettingsView />}
            
            <Footer />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
