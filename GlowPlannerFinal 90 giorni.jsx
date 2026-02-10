import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from 'recharts';

// ========================================
// 🔗 MODIFICA QUI IL LINK DI PAGAMENTO
// ========================================
const PAYMENT_LINK = '#INSERISCI-LINK-PAGAMENTO';
// Esempio: const PAYMENT_LINK = 'https://gumroad.com/l/tuoprodotto';
// ========================================

const SkincareRoutinePlanner90 = () => {
  const TOTAL_DAYS = 90;
  const TOTAL_WEEKS = Math.ceil(TOTAL_DAYS / 7);
  const STORAGE_KEY = 'skincareData90_v2';

  const [completedDays, setCompletedDays] = useState({});
  const [dailyNotes, setDailyNotes] = useState({});
  const [dailyConditions, setDailyConditions] = useState({});
  const [photos, setPhotos] = useState({});
  const [products, setProducts] = useState([]);
  const [currentWeek, setCurrentWeek] = useState(1);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [showProducts, setShowProducts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductType, setNewProductType] = useState('Detergente');
  const [expandedDay, setExpandedDay] = useState(null);
  const [lockedWeeks, setLockedWeeks] = useState({});
  
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [pendingWeekToLock, setPendingWeekToLock] = useState(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // === Promemoria States ===
  const [showReminders, setShowReminders] = useState(false);
  const [reminderSettings, setReminderSettings] = useState({
    morningEnabled: false,
    morningTime: '07:00',
    eveningEnabled: false,
    eveningTime: '22:00',
    notificationsGranted: false
  });
  const [todayCompleted, setTodayCompleted] = useState(false);
  const [showReminderBanner, setShowReminderBanner] = useState(false);
  const [startDate, setStartDate] = useState(null);
  
  // === Modal Pagamento ===
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        setCompletedDays(data.completedDays || {});
        setDailyNotes(data.dailyNotes || {});
        setDailyConditions(data.dailyConditions || {});
        setPhotos(data.photos || {});
        setProducts(data.products || []);
        setLockedWeeks(data.lockedWeeks || {});
        setReminderSettings(data.reminderSettings || {
          morningEnabled: false,
          morningTime: '07:00',
          eveningEnabled: false,
          eveningTime: '22:00',
          notificationsGranted: false
        });
        setStartDate(data.startDate || null);
        
        const lastLocked = Object.keys(data.lockedWeeks || {}).sort((a,b)=>b-a)[0];
        if(lastLocked) {
             const nextWeek = parseInt(lastLocked) + 1;
             if(nextWeek <= TOTAL_WEEKS) setCurrentWeek(nextWeek);
        }
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      completedDays, dailyNotes, dailyConditions, photos, products, lockedWeeks, reminderSettings, startDate
    }));
  }, [completedDays, dailyNotes, dailyConditions, photos, products, lockedWeeks, reminderSettings, startDate]);

  useEffect(() => {
    if (feedbackMessage) {
      const timer = setTimeout(() => setFeedbackMessage(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [feedbackMessage]);

  // === Calcola il giorno corrente del programma ===
  const getCurrentProgramDay = () => {
    if (!startDate) return 1;
    const start = new Date(startDate);
    const today = new Date();
    const diffTime = today.getTime() - start.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return Math.min(Math.max(diffDays, 1), TOTAL_DAYS);
  };

  // === Controlla se oggi è stato completato ===
  useEffect(() => {
    const currentDay = getCurrentProgramDay();
    setTodayCompleted(!!completedDays[currentDay]);
    
    const now = new Date();
    const hour = now.getHours();
    if (!completedDays[currentDay] && hour >= 10 && startDate) {
      setShowReminderBanner(true);
    } else {
      setShowReminderBanner(false);
    }
  }, [completedDays, startDate]);

  // === Sistema notifiche browser ===
  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setFeedbackMessage('❌ Il tuo browser non supporta le notifiche');
      return false;
    }
    
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setReminderSettings(prev => ({ ...prev, notificationsGranted: true }));
      setFeedbackMessage('✅ Notifiche attivate!');
      return true;
    } else {
      setFeedbackMessage('❌ Permesso notifiche negato');
      return false;
    }
  };

  // === Schedula notifiche ===
  useEffect(() => {
    if (!reminderSettings.notificationsGranted) return;
    
    const checkAndNotify = () => {
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const currentDay = getCurrentProgramDay();
      
      if (reminderSettings.morningEnabled && currentTime === reminderSettings.morningTime && !completedDays[currentDay]) {
        new Notification('🌅 Buongiorno! Skincare Time', {
          body: `Giorno ${currentDay} del tuo Glow Journey ti aspetta!`,
          icon: '✨',
          tag: 'skincare-morning'
        });
      }
      
      if (reminderSettings.eveningEnabled && currentTime === reminderSettings.eveningTime && !completedDays[currentDay]) {
        new Notification('🌙 Routine Serale!', {
          body: `Non dimenticare la skincare del Giorno ${currentDay}!`,
          icon: '🧴',
          tag: 'skincare-evening'
        });
      }
    };
    
    const interval = setInterval(checkAndNotify, 60000);
    return () => clearInterval(interval);
  }, [reminderSettings, completedDays, startDate]);

  // === Export Google Calendar ===
  const exportToCalendar = () => {
    const start = startDate ? new Date(startDate) : new Date();
    let icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Glow Planner//Skincare Routine//IT
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:Glow Planner - 90 Giorni
X-WR-TIMEZONE:Europe/Rome
`;

    for (let day = 1; day <= TOTAL_DAYS; day++) {
      const eventDate = new Date(start);
      eventDate.setDate(eventDate.getDate() + day - 1);
      const dateStr = eventDate.toISOString().split('T')[0].replace(/-/g, '');
      
      if (reminderSettings.morningEnabled) {
        const [mHour, mMin] = reminderSettings.morningTime.split(':');
        icsContent += `BEGIN:VEVENT
DTSTART:${dateStr}T${mHour}${mMin}00
DTEND:${dateStr}T${mHour}${mMin}00
SUMMARY:🌅 Skincare Mattina - Giorno ${day}
DESCRIPTION:${detailedTips[(day - 1) % detailedTips.length]}
BEGIN:VALARM
TRIGGER:-PT0M
ACTION:DISPLAY
DESCRIPTION:Skincare Time!
END:VALARM
END:VEVENT
`;
      }
      
      if (reminderSettings.eveningEnabled) {
        const [eHour, eMin] = reminderSettings.eveningTime.split(':');
        icsContent += `BEGIN:VEVENT
DTSTART:${dateStr}T${eHour}${eMin}00
DTEND:${dateStr}T${eHour}${eMin}00
SUMMARY:🌙 Skincare Sera - Giorno ${day}
DESCRIPTION:Ricorda la routine serale! ${detailedTips[(day - 1) % detailedTips.length]}
BEGIN:VALARM
TRIGGER:-PT0M
ACTION:DISPLAY
DESCRIPTION:Skincare Time!
END:VALARM
END:VEVENT
`;
      }
    }
    
    icsContent += 'END:VCALENDAR';
    
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'glow-planner-90giorni.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    setFeedbackMessage('📅 Calendario esportato! Importalo in Google Calendar');
  };

  // === Imposta data inizio ===
  const setStartDateToToday = () => {
    const today = new Date().toISOString().split('T')[0];
    setStartDate(today);
    setFeedbackMessage('🚀 Programma iniziato! Buon viaggio skincare!');
  };

  const detailedTips = [
    "Massaggia il detergente sul viso per 60 secondi con movimenti circolari delicati.",
    "Applica i prodotti su pelle leggermente umida per un assorbimento migliore.",
    "Non dimenticare collo e décolleté: invecchiano prima!",
    "Usa acqua tiepida, mai troppo calda. Proteggi la barriera cutanea.",
    "Tampona delicatamente, non strofinare. Evita micro-lesioni.",
    "Crema solare ogni giorno, anche in inverno!",
    "Cambia la federa due volte a settimana.",
    "Esfolia 1-2 volte a settimana per uniformare il colorito.",
    "Bevi 2 litri d'acqua al giorno.",
    "Dormi 7-8 ore. La pelle si rigenera durante il sonno.",
    "Siero prima della crema: penetra più in profondità.",
    "Contorno occhi con movimenti delicati.",
    "Antiossidanti al mattino contro i radicali liberi."
  ];

  const generateRoutine = () => Array.from({length:TOTAL_DAYS}, (_,i) => ({
    day: i+1, week: Math.ceil((i+1)/7), tip: detailedTips[i % detailedTips.length]
  }));

  const routineDays = generateRoutine();

  const isWeekLocked = (w) => !!lockedWeeks[w];
  const isWeekAccessible = (w) => w === 1 || !!lockedWeeks[w - 1];
  const isDayLocked = (d) => isWeekLocked(Math.ceil(d / 7));

  const toggleDay = (d) => { if(!isDayLocked(d)) setCompletedDays(p => ({...p, [d]: !p[d]})); };
  const handleDailyNote = (d, v) => { if(!isDayLocked(d)) setDailyNotes(p => ({...p, [d]: v})); };
  const handleDailyCondition = (d, c, v) => { if(!isDayLocked(d)) setDailyConditions(p => ({...p, [d]: {...(p[d]||{}), [c]: v}})); };

  const handlePhotoUpload = (w, e) => {
    if(isWeekLocked(w)) return;
    const f = e.target.files[0];
    if(f) { 
      const r = new FileReader(); 
      r.onloadend = () => setPhotos(p => ({...p, [w]: {url: r.result, date: new Date().toLocaleDateString('it-IT')}})); 
      r.readAsDataURL(f); 
    }
  };

  const removePhoto = (w) => { if(!isWeekLocked(w)) setPhotos(p => {const n={...p}; delete n[w]; return n;}); };

  const addProduct = () => { 
    if(newProductName.trim()) { 
      setProducts(p => [...p, {id: Date.now(), name: newProductName, type: newProductType, addedDate: new Date().toLocaleDateString('it-IT')}]); 
      setNewProductName(''); 
    }
  };
  const removeProduct = (id) => setProducts(p => p.filter(pr => pr.id !== id));

  const getWeekStats = (w) => {
    const wd = routineDays.filter(d => d.week === w);
    const c = wd.filter(d => completedDays[d.day]).length;
    return { completed: c, total: wd.length, percentage: wd.length > 0 ? Math.round((c/wd.length)*100) : 0 };
  };

  const requestLockWeek = (w) => {
    const stats = getWeekStats(w);
    if (stats.percentage < 100) {
      setFeedbackMessage('⚠️ Completa tutti i giorni prima di salvare!');
      return;
    }
    setPendingWeekToLock(w);
    setConfirmMessage(`💾 Salvare la Settimana ${w}?\n\n⚠️ Una volta salvata, non potrai più modificarla.`);
    setShowConfirmModal(true);
  };

  const confirmLockWeek = () => {
    const w = pendingWeekToLock;
    if (w === null) return;
    
    const newLockedWeeks = {...lockedWeeks, [w]: {lockedDate: new Date().toLocaleDateString('it-IT')}};
    setLockedWeeks(newLockedWeeks);
    setShowConfirmModal(false);
    setPendingWeekToLock(null);
    
    const message = w < TOTAL_WEEKS 
      ? `✅ Settimana ${w} salvata! Avanti con la ${w + 1}!`
      : `🎉 Hai completato i ${TOTAL_DAYS} giorni!`;
    setFeedbackMessage(message);
    
    if(w < TOTAL_WEEKS) {
      setTimeout(() => {
        setCurrentWeek(w + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 300);
    }
  };

  const cancelLockWeek = () => {
    setShowConfirmModal(false);
    setPendingWeekToLock(null);
  };

  const getProgressData = () => Array.from({length:TOTAL_WEEKS}, (_,i) => ({
    settimana: `S${i+1}`, 
    completamento: getWeekStats(i+1).percentage
  }));

  const getWeekConditionAverages = (w) => {
    const wd = routineDays.filter(d => d.week === w).map(d => d.day);
    const conds = wd.map(d => dailyConditions[d]).filter(Boolean);
    if(conds.length === 0) return {hydration:0, brightness:0, texture:0, tone:0, pores:0};
    const avg = (a) => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
    return {
      hydration: Math.round(avg(conds.map(c=>c.hydration||0))),
      brightness: Math.round(avg(conds.map(c=>c.brightness||0))),
      texture: Math.round(avg(conds.map(c=>c.texture||0))),
      tone: Math.round(avg(conds.map(c=>c.tone||0))),
      pores: Math.round(avg(conds.map(c=>c.pores||0)))
    };
  };

  const getSkinConditionData = (w) => {
    const avgs = getWeekConditionAverages(w);
    return [
      {condition:'Idratazione', value: avgs.hydration},
      {condition:'Luminosità', value: avgs.brightness},
      {condition:'Texture', value: avgs.texture},
      {condition:'Tono', value: avgs.tone},
      {condition:'Pori', value: avgs.pores}
    ];
  };

  const currentWeekDays = routineDays.filter(d => d.week === currentWeek);
  const weekStats = getWeekStats(currentWeek);
  const totalCompleted = Object.values(completedDays).filter(Boolean).length;

  // === Render ===
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-fuchsia-50 p-3 sm:p-6 pb-32">
      <div className="max-w-2xl mx-auto space-y-4">
        
        {/* Feedback Toast */}
        {feedbackMessage && (
          <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 animate-bounce">
            <div className="bg-gray-900 text-white px-6 py-3 rounded-xl shadow-2xl text-sm font-medium whitespace-pre-line text-center">
              {feedbackMessage}
            </div>
          </div>
        )}

        {/* Banner Promemoria */}
        {showReminderBanner && !todayCompleted && startDate && (
          <div className="bg-gradient-to-r from-amber-400 to-orange-500 text-white p-4 rounded-2xl shadow-lg animate-pulse">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-3xl">⏰</span>
                <div>
                  <p className="font-bold">Non dimenticare!</p>
                  <p className="text-sm opacity-90">Giorno {getCurrentProgramDay()} ti aspetta</p>
                </div>
              </div>
              <button 
                onClick={() => setShowReminderBanner(false)}
                className="text-white/80 hover:text-white text-xl p-2"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-purple-600 to-fuchsia-500 bg-clip-text text-transparent">
                ✨ Glow Planner
              </h1>
              <p className="text-gray-500 text-sm mt-1">90 Giorni per una pelle luminosa</p>
              {startDate && (
                <p className="text-xs text-purple-600 mt-1">
                  📅 Giorno {getCurrentProgramDay()} del programma
                </p>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <button 
                onClick={() => setShowReminders(true)} 
                className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-xl transition-colors min-h-[44px] flex items-center gap-2"
              >
                🔔 Promemoria
              </button>
              <button 
                onClick={() => setShowPhotoGallery(true)} 
                className="px-4 py-2 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-xl transition-colors min-h-[44px]"
              >
                🖼️ Galleria
              </button>
              <button 
                onClick={() => setShowProducts(true)} 
                className="px-4 py-2 bg-pink-100 hover:bg-pink-200 text-pink-700 rounded-xl transition-colors min-h-[44px]"
              >
                🧴 Prodotti
              </button>
              <button 
                onClick={() => setShowSettings(true)} 
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors min-h-[44px]"
              >
                ⚙️
              </button>
            </div>
          </div>

          {/* Inizio Programma */}
          {!startDate && (
            <div className="mt-4 p-4 bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-xl border-2 border-dashed border-purple-300">
              <p className="text-center text-gray-600 mb-3">
                🚀 Pronto a iniziare il tuo viaggio skincare?
              </p>
              <button
                onClick={setStartDateToToday}
                className="w-full py-3 bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-bold rounded-xl hover:opacity-90 transition-opacity"
              >
                Inizia Oggi!
              </button>
            </div>
          )}

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Progresso Totale</span>
              <span className="font-bold text-purple-600">{totalCompleted}/{TOTAL_DAYS}</span>
            </div>
            <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-500 transition-all duration-500" 
                style={{width: `${(totalCompleted/TOTAL_DAYS)*100}%`}}
              />
            </div>
          </div>
        </div>

        {/* Week Navigation */}
        <div className="bg-white rounded-2xl shadow-xl p-4">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {Array.from({length: TOTAL_WEEKS}, (_, i) => i + 1).map(w => {
              const accessible = isWeekAccessible(w);
              const locked = isWeekLocked(w);
              const stats = getWeekStats(w);
              return (
                <button
                  key={w}
                  onClick={() => accessible && setCurrentWeek(w)}
                  disabled={!accessible}
                  className={`flex-shrink-0 px-4 py-3 rounded-xl font-medium transition-all min-w-[80px] min-h-[60px] flex flex-col items-center justify-center ${
                    !accessible ? 'bg-gray-100 text-gray-400 cursor-not-allowed' :
                    currentWeek === w ? 'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-lg' :
                    locked ? 'bg-green-100 text-green-700 border-2 border-green-300' :
                    'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
                >
                  <span className="text-sm">S{w}</span>
                  {locked && <span className="text-xs">✓</span>}
                  {!locked && accessible && <span className="text-xs">{stats.percentage}%</span>}
                  {!accessible && <span className="text-xs">🔒</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Week Overview */}
        <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-5">
          <h2 className="font-bold text-xl mb-4 flex items-center gap-2">
            📊 Settimana {currentWeek}
            {isWeekLocked(currentWeek) && <span className="text-sm bg-yellow-100 text-yellow-700 px-3 py-1 rounded-full">🔒 Salvata</span>}
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Photo */}
            <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-4">
              {photos[currentWeek] ? (
                <div className="text-center">
                  <img src={photos[currentWeek].url} alt={`Settimana ${currentWeek}`} className="w-full h-48 object-cover rounded-xl mb-3"/>
                  <p className="text-xs text-gray-500 mb-3">📅 {photos[currentWeek].date}</p>
                  {!isWeekLocked(currentWeek) && (
                    <div className="flex gap-2 justify-center flex-wrap">
                      <label className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-xl cursor-pointer transition-colors min-h-[44px] flex items-center">
                        <input type="file" accept="image/*" onChange={(e)=>handlePhotoUpload(currentWeek,e)} className="hidden"/>
                        📷 Cambia
                      </label>
                      <button onClick={()=>removePhoto(currentWeek)} className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm rounded-xl transition-colors min-h-[44px]">🗑️ Rimuovi</button>
                    </div>
                  )}
                </div>
              ) : !isWeekLocked(currentWeek) ? (
                <label className="cursor-pointer text-center w-full">
                  <input type="file" accept="image/*" onChange={(e)=>handlePhotoUpload(currentWeek,e)} className="hidden"/>
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="text-5xl mb-3">📷</div>
                    <p className="text-sm font-semibold text-purple-700">Tocca per caricare un selfie</p>
                    <p className="text-xs text-gray-400 mt-1">Documenta i tuoi progressi!</p>
                  </div>
                </label>
              ) : (
                <div className="text-center py-8 text-gray-400">
                  <div className="text-4xl mb-2">📷</div>
                  <p>Nessuna foto caricata</p>
                </div>
              )}
            </div>

            {/* Stats */}
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-2">
                <ResponsiveContainer width="100%" height={160}>
                  <RadarChart data={getSkinConditionData(currentWeek)}>
                    <PolarGrid/>
                    <PolarAngleAxis dataKey="condition" tick={{fontSize:10}}/>
                    <PolarRadiusAxis domain={[0,10]} tick={{fontSize:8}}/>
                    <Radar dataKey="value" stroke="#9333ea" fill="#9333ea" fillOpacity={0.6}/>
                    <Tooltip/>
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-purple-50 rounded-xl text-center">
                  <p className="text-xs text-purple-600 mb-1">Completati</p>
                  <p className="text-xl font-bold text-purple-700">{weekStats.completed}/{weekStats.total}</p>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl text-center">
                  <p className="text-xs text-blue-600 mb-1">Percentuale</p>
                  <p className="text-xl font-bold text-blue-700">{weekStats.percentage}%</p>
                </div>
              </div>

              {!isWeekLocked(currentWeek) ? (
                weekStats.percentage === 100 ? (
                  <button 
                    onClick={() => requestLockWeek(currentWeek)} 
                    className="w-full p-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 active:from-green-700 active:to-emerald-800 text-white font-bold rounded-xl shadow-lg transition-all active:scale-[0.98]"
                  >
                    💾 SALVA SETTIMANA {currentWeek}
                  </button>
                ) : (
                  <div className="w-full p-4 bg-gray-100 border-2 border-gray-200 text-gray-500 font-semibold rounded-xl text-center">
                    Completa tutti i giorni per salvare
                  </div>
                )
              ) : (
                <div className="p-4 bg-yellow-50 border-2 border-yellow-200 rounded-xl text-center">
                  <p className="text-yellow-700 font-bold">🔒 Settimana Salvata</p>
                  <p className="text-xs text-yellow-600 mt-1">{lockedWeeks[currentWeek]?.lockedDate}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Days List */}
        <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-5">
          <h2 className="font-bold text-lg mb-4">
            📋 Giorni {currentWeekDays[0]?.day} - {currentWeekDays[currentWeekDays.length-1]?.day}
          </h2>
          <div className="space-y-3">
            {currentWeekDays.map(r=>(
              <div key={r.day} className={`border-2 rounded-xl p-3 sm:p-4 transition-all ${
                completedDays[r.day] ? 'border-green-400 bg-green-50' : 
                isDayLocked(r.day) ? 'border-gray-200 bg-gray-50 opacity-70' : 
                'border-purple-200 bg-white'
              } ${r.day === getCurrentProgramDay() && startDate ? 'ring-2 ring-amber-400 ring-offset-2' : ''}`}>
                <div className="flex gap-3">
                  <button 
                    onClick={()=>toggleDay(r.day)} 
                    disabled={isDayLocked(r.day)} 
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all flex-shrink-0 text-lg ${
                      isDayLocked(r.day) ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 
                      completedDays[r.day] ? 'bg-green-500 text-white shadow-lg' : 
                      'bg-gray-200 hover:bg-gray-300 active:bg-gray-400'
                    }`}
                  >
                    {completedDays[r.day] ? '✓' : isDayLocked(r.day) ? '🔒' : '○'}
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="font-semibold">Giorno {r.day}</h3>
                      {r.day === getCurrentProgramDay() && startDate && (
                        <span className="text-xs bg-amber-400 text-white px-2 py-1 rounded-full animate-pulse">OGGI</span>
                      )}
                      {completedDays[r.day] && <span className="text-xs bg-green-500 text-white px-2 py-1 rounded-full">Fatto!</span>}
                      {isDayLocked(r.day) && <span className="text-xs bg-gray-400 text-white px-2 py-1 rounded-full">🔒</span>}
                    </div>
                    
                    <div className="bg-purple-100 border-l-4 border-purple-600 p-2 sm:p-3 rounded-r-lg mb-3">
                      <p className="text-xs sm:text-sm text-purple-900">💡 {r.tip}</p>
                    </div>

                    {!isDayLocked(r.day) && (
                      <button 
                        onClick={()=>setExpandedDay(expandedDay===r.day?null:r.day)} 
                        className="text-purple-600 text-sm font-medium mb-2 p-2 -ml-2 hover:bg-purple-50 rounded-lg min-h-[44px] flex items-center"
                      >
                        {expandedDay===r.day ? '▲ Nascondi valutazione' : '▼ Valuta la tua pelle'}
                      </button>
                    )}

                    {expandedDay===r.day && !isDayLocked(r.day) && (
                      <div className="bg-white border-2 border-purple-100 rounded-xl p-3 mb-3 space-y-3">
                        {['hydration','brightness','texture','tone','pores'].map((c,i)=>{
                          const labels=['💧 Idratazione','✨ Luminosità','🎯 Texture','🎨 Tono','⭕ Pori'];
                          const val = dailyConditions[r.day]?.[c] || 5;
                          return (
                            <div key={c}>
                              <div className="flex justify-between mb-1">
                                <label className="text-xs sm:text-sm">{labels[i]}</label>
                                <span className="text-sm font-bold text-purple-600">{val}/10</span>
                              </div>
                              <input 
                                type="range" 
                                min="0" 
                                max="10" 
                                value={val} 
                                onChange={(e)=>handleDailyCondition(r.day,c,parseInt(e.target.value))} 
                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                    
                    <textarea 
                      value={dailyNotes[r.day]||''} 
                      onChange={(e)=>handleDailyNote(r.day,e.target.value)} 
                      placeholder="Scrivi le tue note..." 
                      disabled={isDayLocked(r.day)} 
                      className={`w-full text-sm p-3 border-2 rounded-xl resize-none min-h-[60px] ${
                        isDayLocked(r.day) ? 'bg-gray-100 cursor-not-allowed border-gray-200' : 'border-gray-200 focus:border-purple-400 focus:outline-none'
                      }`} 
                      rows="2"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Promemoria */}
        {showReminders && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowReminders(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-5">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-gray-800">🔔 Promemoria</h2>
                  <button onClick={() => setShowReminders(false)} className="text-gray-400 hover:text-gray-600 text-2xl p-2">✕</button>
                </div>

                {/* Notifiche Browser */}
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-700 mb-3">📱 Notifiche Browser</h3>
                  
                  {!reminderSettings.notificationsGranted ? (
                    <button
                      onClick={requestNotificationPermission}
                      className="w-full py-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
                    >
                      🔔 Attiva Notifiche
                    </button>
                  ) : (
                    <div className="space-y-4">
                      <div className="p-3 bg-green-50 rounded-xl text-green-700 text-sm text-center">
                        ✅ Notifiche attivate
                      </div>
                      
                      {/* Mattina */}
                      <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">🌅</span>
                          <div>
                            <p className="font-medium">Mattina</p>
                            <input
                              type="time"
                              value={reminderSettings.morningTime}
                              onChange={(e) => setReminderSettings(prev => ({...prev, morningTime: e.target.value}))}
                              className="text-sm text-gray-600 bg-transparent"
                            />
                          </div>
                        </div>
                        <button
                          onClick={() => setReminderSettings(prev => ({...prev, morningEnabled: !prev.morningEnabled}))}
                          className={`w-14 h-8 rounded-full transition-colors ${reminderSettings.morningEnabled ? 'bg-purple-500' : 'bg-gray-300'}`}
                        >
                          <div className={`w-6 h-6 bg-white rounded-full shadow transition-transform ${reminderSettings.morningEnabled ? 'translate-x-7' : 'translate-x-1'}`}/>
                        </button>
                      </div>

                      {/* Sera */}
                      <div className="flex items-center justify-between p-3 bg-purple-50 rounded-xl">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">🌙</span>
                          <div>
                            <p className="font-medium">Sera</p>
                            <input
                              type="time"
                              value={reminderSettings.eveningTime}
                              onChange={(e) => setReminderSettings(prev => ({...prev, eveningTime: e.target.value}))}
                              className="text-sm text-gray-600 bg-transparent"
                            />
                          </div>
                        </div>
                        <button
                          onClick={() => setReminderSettings(prev => ({...prev, eveningEnabled: !prev.eveningEnabled}))}
                          className={`w-14 h-8 rounded-full transition-colors ${reminderSettings.eveningEnabled ? 'bg-purple-500' : 'bg-gray-300'}`}
                        >
                          <div className={`w-6 h-6 bg-white rounded-full shadow transition-transform ${reminderSettings.eveningEnabled ? 'translate-x-7' : 'translate-x-1'}`}/>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Export Calendario */}
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-700 mb-3">📅 Google Calendar</h3>
                  <p className="text-sm text-gray-500 mb-3">
                    Esporta i promemoria per tutti i 90 giorni sul tuo calendario
                  </p>
                  <button
                    onClick={exportToCalendar}
                    disabled={!reminderSettings.morningEnabled && !reminderSettings.eveningEnabled}
                    className={`w-full py-3 rounded-xl font-semibold transition-all ${
                      reminderSettings.morningEnabled || reminderSettings.eveningEnabled
                        ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:opacity-90'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    📥 Esporta Calendario (.ics)
                  </button>
                  {(!reminderSettings.morningEnabled && !reminderSettings.eveningEnabled) && (
                    <p className="text-xs text-gray-400 mt-2 text-center">
                      Attiva almeno un orario per esportare
                    </p>
                  )}
                </div>

                {/* Come funziona */}
                <div className="bg-gray-50 rounded-xl p-4">
                  <h4 className="font-medium text-gray-700 mb-2">💡 Come funziona</h4>
                  <ul className="text-sm text-gray-600 space-y-2">
                    <li>• <strong>Notifiche browser:</strong> Ricevi alert anche se l'app è chiusa (devi avere il browser aperto)</li>
                    <li>• <strong>Banner visivo:</strong> Appare automaticamente se non completi la routine entro le 10:00</li>
                    <li>• <strong>Google Calendar:</strong> Scarica il file .ics e importalo nel tuo calendario</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Modal */}
        {showConfirmModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
              <p className="text-center text-gray-800 whitespace-pre-line mb-6">{confirmMessage}</p>
              <div className="flex gap-3">
                <button 
                  onClick={cancelLockWeek} 
                  className="flex-1 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-colors"
                >
                  Annulla
                </button>
                <button 
                  onClick={confirmLockWeek} 
                  className="flex-1 py-3 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-xl transition-colors"
                >
                  Conferma
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Pagamento - Ricomincia */}
        {showPaymentModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowPaymentModal(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
              <div className="text-center">
                <div className="text-6xl mb-4">✨</div>
                <h2 className="text-xl font-bold text-gray-800 mb-3">Il tuo percorso è terminato!</h2>
                <p className="text-gray-600 mb-6">
                  Per ricominciare un nuovo Glow Journey di 90 giorni, acquista qui
                </p>
                <a
                  href={PAYMENT_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-4 bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-bold rounded-xl hover:opacity-90 transition-opacity mb-3"
                >
                  🛒 Acquista nuovo percorso
                </a>
                <button
                  onClick={() => setShowPaymentModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-sm"
                >
                  Chiudi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Photo Gallery Modal */}
        {showPhotoGallery && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowPhotoGallery(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-5">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold">🖼️ Galleria Progressi</h2>
                  <button onClick={() => setShowPhotoGallery(false)} className="text-gray-400 hover:text-gray-600 text-2xl p-2">✕</button>
                </div>
                {Object.keys(photos).length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(photos).sort(([a],[b]) => Number(a) - Number(b)).map(([week, data]) => (
                      <div key={week} className="relative">
                        <img src={data.url} alt={`Settimana ${week}`} className="w-full h-32 object-cover rounded-xl"/>
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-2 rounded-b-xl">
                          S{week} • {data.date}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-400 py-8">Nessuna foto ancora. Inizia a documentare i tuoi progressi!</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Products Modal */}
        {showProducts && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowProducts(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-5">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold">🧴 I Miei Prodotti</h2>
                  <button onClick={() => setShowProducts(false)} className="text-gray-400 hover:text-gray-600 text-2xl p-2">✕</button>
                </div>
                
                <div className="flex gap-2 mb-4 flex-wrap">
                  <input 
                    value={newProductName} 
                    onChange={(e) => setNewProductName(e.target.value)} 
                    placeholder="Nome prodotto" 
                    className="flex-1 min-w-[150px] p-3 border-2 border-gray-200 rounded-xl focus:border-purple-400 focus:outline-none"
                  />
                  <select 
                    value={newProductType} 
                    onChange={(e) => setNewProductType(e.target.value)} 
                    className="p-3 border-2 border-gray-200 rounded-xl focus:border-purple-400 focus:outline-none"
                  >
                    <option>Detergente</option>
                    <option>Tonico</option>
                    <option>Siero</option>
                    <option>Crema</option>
                    <option>SPF</option>
                    <option>Maschera</option>
                    <option>Altro</option>
                  </select>
                  <button 
                    onClick={addProduct} 
                    className="px-4 py-3 bg-purple-500 hover:bg-purple-600 text-white rounded-xl font-semibold min-h-[44px]"
                  >
                    + Aggiungi
                  </button>
                </div>
                
                {products.length > 0 ? (
                  <div className="space-y-2">
                    {products.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-gray-500">{p.type} • {p.addedDate}</p>
                        </div>
                        <button onClick={() => removeProduct(p.id)} className="text-red-500 hover:text-red-700 p-2 min-h-[44px]">🗑️</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-400 py-8">Nessun prodotto. Aggiungi i prodotti della tua routine!</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings Modal */}
        {showSettings && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowSettings(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-5">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold">⚙️ Impostazioni</h2>
                  <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600 text-2xl p-2">✕</button>
                </div>
                
                <div className="space-y-4">
                  {/* Progress Chart */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h3 className="font-semibold mb-3">📈 Grafico Progressi</h3>
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={getProgressData()}>
                        <CartesianGrid strokeDasharray="3 3"/>
                        <XAxis dataKey="settimana" tick={{fontSize:12}}/>
                        <YAxis domain={[0,100]} tick={{fontSize:12}}/>
                        <Tooltip/>
                        <Line type="monotone" dataKey="completamento" stroke="#9333ea" strokeWidth={3} dot={{fill:'#9333ea'}}/>
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Data di inizio */}
                  {startDate && (
                    <div className="bg-purple-50 rounded-xl p-4">
                      <h3 className="font-semibold text-purple-700 mb-2">📅 Data Inizio Programma</h3>
                      <p className="text-purple-600">{new Date(startDate).toLocaleDateString('it-IT', {weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'})}</p>
                    </div>
                  )}

                  {/* Ricomincia da zero - porta al pagamento */}
                  <div className="bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-xl p-4">
                    <h3 className="font-semibold text-gray-700 mb-2">🔄 Ricomincia da zero</h3>
                    <p className="text-sm text-gray-600 mb-3">Vuoi iniziare un nuovo percorso di 90 giorni?</p>
                    <button 
                      onClick={() => {
                        setShowSettings(false);
                        setShowPaymentModal(true);
                      }}
                      className="w-full py-3 bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
                    >
                      🔄 Ricomincia da zero
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default SkincareRoutinePlanner90;
