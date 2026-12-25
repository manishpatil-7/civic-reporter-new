import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Bot, User, Sparkles, Loader2, Trash2, Mic, MicOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CIVIC_EASE, TIMINGS, modalDialogMotion } from '../utils/motion';

const AIChatbot = () => {
  const { isAdmin } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: "Hi! I'm your Civic Reporter AI assistant. I can help you with:\n\n• Reporting civic issues\n• Tracking existing complaints\n• Understanding authority routing\n• Multi-language letter translation\n\nWhat can I help you with today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript);
        if (event.results[event.results.length - 1].isFinal) {
          setIsListening(false);
        }
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
    };
  }, []);

  const toggleVoice = () => {
    if (!recognitionRef.current) {
      alert('Voice recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setInput('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleSend = () => {
    if (!input.trim() || isTyping) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      text: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const query = input.toLowerCase();
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      let responseText = '';
      if (query.includes('report') || query.includes('submit') || query.includes('complaint')) {
        responseText =
          "To report an issue:\n\n1. Open the Report Issue page\n2. Upload or capture a clear photo\n3. AI verifies & classifies the defect with authority routing\n4. Review the formal petition and submit.";
      } else if (query.includes('track') || query.includes('status') || query.includes('my complaint')) {
        responseText =
          "To track your complaints:\n\n1. Visit My Complaints from the menu\n2. Search by Complaint ID or issue type\n3. Open any card to inspect the timeline (Pending → In Progress → Resolved).";
      } else if (query.includes('pdf') || query.includes('download') || query.includes('letter')) {
        responseText =
          "You can download a signed PDF version of the auto-generated formal grievance petition right from the review screen or any complaint's Details page.";
      } else if (query.includes('location') || query.includes('gps') || query.includes('where')) {
        responseText =
          'Civic Reporter automatically extracts EXIF GPS coordinates from photos (or falls back to browser GPS) and lets you refine the exact pin on the map.';
      } else if (query.includes('admin') || query.includes('authority')) {
        responseText =
          'Jurisdictions are detected automatically from GPS:\n\n• Village → Gram Panchayat (Sarpanch)\n• Town → Municipal Council (Chief Officer)\n• City → Municipal Corporation (Commissioner)';
      } else if (query.includes('urgent') || query.includes('emergency') || query.includes('high priority')) {
        responseText =
          'For urgent issues, verify Severity is set to High before submitting. For life-threatening emergencies, please contact local emergency services (100 / 112).';
      } else if (query.includes('spam') || query.includes('fake') || query.includes('reputation')) {
        responseText =
          'Multi-layer anti-spam protection checks photo validity via AI, limits daily submissions to 5/day, verifies GPS proximity, and awards citizen reputation points for valid reports.';
      } else if (query.includes('translate') || query.includes('language') || query.includes('hindi') || query.includes('marathi')) {
        responseText =
          'Civic Reporter supports 13 Indian languages for both interface labels and formal petition translation—including Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati, and Urdu.';
      } else if (query.includes('hello') || query.includes('hi') || query.includes('hey')) {
        responseText =
          "Hello! I'm your Civic Reporter AI assistant. Ask me about reporting issues, tracking status, authority routing, or multi-language letters.";
      } else {
        responseText =
          "I can help you with:\n\n• Reporting issues with photo + EXIF GPS\n• Tracking complaint status & audit logs\n• Authority detection & PDF downloads\n• Anti-spam & duplicate detection\n• 13-language petition translation";
      }

      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, type: 'bot', text: responseText, timestamp: new Date() },
      ]);
      setIsTyping(false);
    }, 450);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: Date.now(),
        type: 'bot',
        text: 'Conversation cleared. How can I help you today?',
        timestamp: new Date(),
      },
    ]);
  };

  if (isAdmin) return null;

  return (
    <>
      {/* Floating Toggle Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: TIMINGS.entrance, ease: CIVIC_EASE }}
            onClick={() => setIsOpen(true)}
            whileHover={{ y: -2, transition: { duration: TIMINGS.button, ease: CIVIC_EASE } }}
            whileTap={{ scale: 0.96 }}
            aria-label="Open Civic AI assistant"
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white border-2 border-emerald-700 hover:border-emerald-800 shadow-lg flex items-center justify-center cursor-pointer transition-colors"
          >
            <Bot className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-700" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Responsive Chat Drawer Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            variants={modalDialogMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-[376px] h-[min(520px,calc(100vh-5.5rem))] z-50"
          >
            <div className="w-full h-full rounded-2xl border border-gray-200 shadow-2xl overflow-hidden flex flex-col bg-white">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 bg-emerald-50 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs border border-emerald-100">
                    <Bot className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-sm text-gray-900 leading-tight">Civic AI</h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="w-2 h-2 bg-emerald-600 rounded-full" />
                      <span className="text-[11px] text-gray-600 font-medium">Online · Voice Enabled</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={clearChat}
                    className="p-2 rounded-lg transition-colors duration-150 hover:bg-emerald-100/60 text-gray-500 hover:text-gray-900 cursor-pointer"
                    title="Clear chat"
                    aria-label="Clear chat history"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-2 rounded-lg transition-colors duration-150 hover:bg-emerald-100/60 text-gray-500 hover:text-gray-900 cursor-pointer"
                    aria-label="Close chat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar bg-[#FAFBF9]">
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: TIMINGS.entrance, ease: CIVIC_EASE }}
                    className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex gap-2 max-w-[88%] ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          msg.type === 'user' ? 'bg-emerald-100 text-emerald-800' : 'bg-white border border-emerald-200 text-emerald-700'
                        }`}
                      >
                        {msg.type === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                      </div>

                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap ${
                          msg.type === 'user'
                            ? 'bg-emerald-700 text-white rounded-br-sm shadow-xs'
                            : 'bg-white text-gray-800 rounded-bl-sm border border-gray-200 shadow-xs'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  </motion.div>
                ))}

                {isTyping && (
                  <div className="flex justify-start">
                    <div className="flex gap-2 items-center">
                      <div className="w-7 h-7 rounded-full bg-white border border-emerald-200 flex items-center justify-center">
                        <Bot className="w-3.5 h-3.5 text-emerald-700" />
                      </div>
                      <div className="px-3.5 py-2.5 rounded-2xl border bg-white border-gray-200 shadow-xs flex gap-1">
                        {[0, 1, 2].map((i) => (
                          <motion.span
                            key={i}
                            className="w-1.5 h-1.5 bg-emerald-600 rounded-full"
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input & Voice Footer */}
              <div className="p-3.5 border-t border-gray-200 bg-white">
                <AnimatePresence>
                  {isListening && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: TIMINGS.dropdown, ease: CIVIC_EASE }}
                      className="mb-2.5 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-red-50 border border-red-200 overflow-hidden"
                    >
                      <span className="w-2.5 h-2.5 bg-red-600 rounded-full animate-pulse" />
                      <span className="text-xs text-red-700 font-medium">Listening… speak now</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`civic-btn px-2.5 py-2.5 rounded-xl flex items-center justify-center border cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-red-50 text-red-700 border-red-300'
                        : 'bg-white border-gray-200 text-gray-600 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}
                    title={isListening ? 'Stop listening' : 'Voice input'}
                    aria-label={isListening ? 'Stop listening' : 'Voice input'}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <div className="flex-1 relative min-w-0">
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={isListening ? 'Listening…' : 'Ask a question…'}
                      className="civic-input w-full pl-3.5 pr-9 py-2.5 text-sm"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600/60 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={!input.trim() || isTyping}
                    className={`civic-btn px-3.5 py-2.5 rounded-xl flex items-center justify-center shrink-0 ${
                      input.trim() && !isTyping
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs cursor-pointer'
                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                    aria-label="Send message"
                  >
                    {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>

                {/* Quick prompts */}
                <div className="flex gap-1.5 mt-2.5 overflow-x-auto no-scrollbar pb-0.5">
                  {['How to report?', 'Track complaint', 'Anti-spam', 'Translate letter'].map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setInput(suggestion)}
                      className="shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-medium whitespace-nowrap bg-gray-50 border-gray-200 text-gray-600 hover:text-emerald-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors duration-150 cursor-pointer"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIChatbot;
