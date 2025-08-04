import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Phone, PhoneOff, Volume2, User, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SpeechTranscript } from '../types';
import { useState, useRef, useEffect } from 'react';

export default function SpeechToSpeech() {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);
  const { state, dispatch } = useApp();

  // Timer effect for call duration
  useEffect(() => {
    if (isConnected) {
      callTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
      setCallDuration(0);
    }

    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [isConnected]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const analyzeEmotion = (text: string): string => {
    if (text.toLowerCase().includes('overwhelmed') || text.toLowerCase().includes('anxious')) return 'stressed';
    if (text.toLowerCase().includes('good') || text.toLowerCase().includes('productive')) return 'positive';
    if (text.toLowerCase().includes('struggling') || text.toLowerCase().includes('worried')) return 'concerned';
    return 'neutral';
  };

  const handleSendAudio = async () => {
    setLoading(true);
    setCurrentTranscript('');
    setAiReply('');
    setAudioUrl(null);
    const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorderRef.current?.mimeType || 'audio/webm' });
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    formData.append('userId', state.user?.id || 'anonymous');
    try {
      const res = await fetch('/api/speech-to-speech', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Speech-to-speech failed');
      const transcript = res.headers.get('Transcript') || '';
      const aiReplyText = res.headers.get('AI-Reply') || '';
      setCurrentTranscript(transcript);
      setAiReply(aiReplyText);
      // Save transcript in context
      const transcriptObj: SpeechTranscript = {
        id: Date.now().toString(),
        name: `Call ${new Date().toLocaleDateString()}`,
        content: transcript,
        timestamp: new Date().toISOString(),
        emotion: analyzeEmotion(transcript),
      };
      dispatch({ type: 'ADD_SPEECH_TRANSCRIPT', payload: transcriptObj });
      setLoading(false);
      // Play the returned audio
      const audioBuffer = await res.arrayBuffer();
      const url = URL.createObjectURL(new Blob([audioBuffer], { type: 'audio/mpeg' }));
      setAudioUrl(url);
      try {
        const audio = new Audio(url);
        await audio.play();
      } catch (e) {
        // Show play button if autoplay fails
      }
    } catch (err) {
      setLoading(false);
      setCurrentTranscript('');
      setAiReply('');
      setAudioUrl(null);
      alert('Speech-to-speech failed. Please try again.');
    }
  };

  const handleStartRecording = async () => {
    if (!isConnected) {
      setIsConnected(true);
    }
    
    setIsRecording(true);
    setCurrentTranscript('');
    setAiReply('');
    setAudioUrl(null);
    setLoading(false);
    
    if (navigator.mediaDevices && window.MediaRecorder) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      let mimeType = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      }
      const mediaRecorder = new window.MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = handleSendAudio;
      mediaRecorder.start();
    } else {
      alert('Audio recording not supported in this browser.');
    }
  };

  const handleStopRecording = () => {
    if (!isRecording) return;
    setIsRecording(false);
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
    }
    // Release the mic
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const handleEndCall = () => {
    setIsConnected(false);
    setIsRecording(false);
    setCallDuration(0);
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const handleDeleteTranscript = (id: string) => {
    dispatch({ type: 'DELETE_TRANSCRIPT', payload: id });
  };

  const handleRenameTranscript = (id: string, newName: string) => {
    dispatch({ type: 'RENAME_TRANSCRIPT', payload: { id, name: newName } });
    setEditingId(null);
    setEditName('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-slate-800 to-gray-900 text-white flex items-center justify-center">
      <div className="w-full max-w-4xl mx-auto p-6">
        {/* Header */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Voice Companion Call
          </h1>
          <p className="text-gray-300 text-lg">
            Connect with your AI companion through natural voice conversation
          </p>
        </motion.div>

        <div className="flex gap-8">
          {/* Main Call Interface */}
          <div className="flex-1">
            <motion.div
              className="bg-slate-800/50 backdrop-blur-md rounded-3xl p-8 border border-slate-700/50 shadow-2xl"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              {/* AI Companion Avatar and Status */}
              <div className="text-center mb-8">
                <motion.div
                  className="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg"
                  animate={isRecording ? { scale: [1, 1.05, 1] } : {}}
                  transition={{ repeat: isRecording ? Infinity : 0, duration: 1.5 }}
                >
                  <User className="w-12 h-12 text-white" />
                </motion.div>
                
                <h2 className="text-2xl font-bold text-white mb-2">AI Companion</h2>
                
                <div className="flex items-center justify-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-400' : 'bg-gray-400'}`} />
                  <span className="text-gray-300">
                    {isConnected ? 'Connected' : 'Disconnected'}
                  </span>
                  {isConnected && (
                    <>
                      <span className="text-gray-400">•</span>
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4 text-blue-400" />
                        <span className="text-blue-400 font-mono">
                          {formatTime(callDuration)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Call Controls */}
              <div className="flex items-center justify-center space-x-6 mb-8">
                {/* Volume/Speaker Button */}
                <motion.button
                  className="w-14 h-14 bg-slate-700/50 hover:bg-slate-600/50 rounded-full flex items-center justify-center transition-all duration-300"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  title="Speaker"
                >
                  <Volume2 className="w-6 h-6 text-gray-300" />
                </motion.button>

                {/* Microphone Button */}
                <motion.button
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${
                    isRecording 
                      ? 'bg-gradient-to-br from-blue-500 to-purple-600 shadow-blue-500/30' 
                      : 'bg-gradient-to-br from-blue-600 to-purple-700 hover:from-blue-500 hover:to-purple-600 shadow-blue-500/20'
                  }`}
                  onClick={isRecording ? handleStopRecording : handleStartRecording}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  title={isRecording ? 'Stop Recording' : 'Start Recording'}
                >
                  {isRecording ? (
                    <motion.div
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ repeat: Infinity, duration: 1 }}
                    >
                      <Mic className="w-8 h-8 text-white" />
                    </motion.div>
                  ) : (
                    <Mic className="w-8 h-8 text-white" />
                  )}
                </motion.button>

                {/* End Call Button */}
                <motion.button
                  className="w-14 h-14 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg shadow-red-500/20"
                  onClick={handleEndCall}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  title="End Call"
                >
                  <PhoneOff className="w-6 h-6 text-white" />
                </motion.button>
              </div>

              {/* Live Transcript Display */}
              {(currentTranscript || isRecording || loading) && (
                <motion.div
                  className="bg-slate-700/30 rounded-xl p-6 border border-slate-600/30"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h3 className="text-lg font-semibold mb-4 text-blue-300">Live Transcript</h3>
                  <div className="min-h-[80px] text-gray-200 leading-relaxed">
                    {isRecording && (
                      <span className="text-blue-400">🎤 Listening...</span>
                    )}
                    {loading && (
                      <span className="text-purple-400">🤖 AI is thinking...</span>
                    )}
                    {currentTranscript && (
                      <p>{currentTranscript}</p>
                    )}
                  </div>
                </motion.div>
              )}

              {/* AI Reply */}
              {aiReply && (
                <motion.div
                  className="mt-4 bg-slate-700/30 rounded-xl p-6 border border-slate-600/30"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h3 className="text-lg font-semibold mb-4 text-green-300">AI Response</h3>
                  <p className="text-gray-200 leading-relaxed">{aiReply}</p>
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* Call History Sidebar */}
          <motion.div 
            className="w-80 bg-slate-800/50 backdrop-blur-md rounded-2xl p-6 border border-slate-700/50"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-blue-400" />
                <h2 className="text-xl font-bold">Call History</h2>
              </div>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="text-blue-400 hover:text-blue-300 text-sm"
                title={showHistory ? 'Hide History' : 'Show History'}
              >
                Show ({state.speechTranscripts.length})
              </button>
            </div>

            <AnimatePresence>
              {showHistory && (
                <motion.div
                  className="space-y-4 max-h-96 overflow-y-auto"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  {state.speechTranscripts.length === 0 ? (
                    <p className="text-gray-400 text-center py-8">
                      No call history yet. Start your first conversation!
                    </p>
                  ) : (
                    state.speechTranscripts.map((transcript) => (
                      <motion.div
                        key={transcript.id}
                        className="bg-slate-700/30 rounded-lg p-4 border border-slate-600/20"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold text-sm text-white">{transcript.name}</h3>
                          <button
                            onClick={() => handleDeleteTranscript(transcript.id)}
                            className="text-red-400 hover:text-red-300 text-xs"
                            title="Delete Call"
                          >
                            Delete
                          </button>
                        </div>
                        
                        <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                          <span>{new Date(transcript.timestamp).toLocaleDateString()}</span>
                          <span className="text-blue-400 capitalize">
                            {transcript.emotion || 'neutral'}
                          </span>
                        </div>
                        
                        <p className="text-gray-300 text-sm leading-relaxed line-clamp-3">
                          {transcript.content}
                        </p>
                      </motion.div>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
}