import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Camera,
  MonitorUp,
  MonitorOff,
  ImagePlus,
  Trash2,
  Sparkles,
  Aperture,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import PixelCat from './PixelCat';
import { generateTutorReply } from '../utils/tutorResponder';
import { formatEntryTimestamp } from '../utils/timeTheme';

const INITIAL_MESSAGES = [
  {
    id: 'msg-welcome',
    sender: 'bot',
    text: 'Hi! I am Mint Cat, your study buddy. Snap a photo of your notebook, upload an image, or share your screen to ask any doubt!',
    attachments: [],
    timestamp: new Date().toISOString(),
  },
];

const QUICK_PROMPTS = [
  'Explain this step-by-step',
  'Check my math solution',
  'Debug this code error',
];

export default function ChatBotPanel({ isOpen, onClose }) {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [statusNotice, setStatusNotice] = useState(null);
  const [isReplying, setIsReplying] = useState(false);

  // Camera state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  // Screen share state
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenVideoRef = useRef(null);
  const screenStreamRef = useRef(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Scroll to newest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Attach camera stream once video element mounts
  useEffect(() => {
    if (isCameraOpen && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [isCameraOpen]);

  // Attach screen stream once video element mounts
  useEffect(() => {
    if (isScreenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [isScreenSharing]);

  // Cleanup media streams on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      stopScreenStream();
    };
  }, []);

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const stopScreenStream = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);
  };

  const handleOpenCamera = async () => {
    setStatusNotice(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatusNotice({
        type: 'info',
        text: 'Live camera API is unavailable here — use Upload Photo instead.',
      });
      fileInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
    } catch {
      setStatusNotice({
        type: 'info',
        text: 'Camera access was unavailable or declined. You can still attach a photo using Upload.',
      });
    }
  };

  const handleCaptureCameraPhoto = () => {
    const video = cameraVideoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/png');
    setPendingAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        source: 'camera',
        label: 'Camera Photo',
        dataUrl,
      },
    ]);
    stopCameraStream();
    setStatusNotice({
      type: 'success',
      text: 'Photo captured! Type your doubt and press Send.',
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setPendingAttachments((prev) => [
        ...prev,
        {
          id: `att-${Date.now()}`,
          source: 'upload',
          label: file.name || 'Uploaded Photo',
          dataUrl: String(reader.result),
        },
      ]);
      setStatusNotice({
        type: 'success',
        text: `Attached "${file.name}". Ask your doubt below!`,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToggleScreenShare = async () => {
    setStatusNotice(null);
    if (isScreenSharing) {
      stopScreenStream();
      setStatusNotice({ type: 'info', text: 'Screen sharing stopped.' });
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setStatusNotice({
        type: 'info',
        text: 'Screen share is not supported in this browser context.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          screenStreamRef.current = null;
          setIsScreenSharing(false);
        };
      }
      screenStreamRef.current = stream;
      setIsScreenSharing(true);
      setStatusNotice({
        type: 'success',
        text: 'Screen share active! Click "Snap Screen" to attach a frame to your doubt.',
      });
    } catch {
      setStatusNotice({
        type: 'info',
        text: 'Screen share was cancelled or blocked by browser permissions.',
      });
    }
  };

  const handleSnapScreen = () => {
    const video = screenVideoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/png');
    setPendingAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        source: 'screen',
        label: 'Screen Snapshot',
        dataUrl,
      },
    ]);
    setStatusNotice({
      type: 'success',
      text: 'Screen snapshot attached! Ask your question below.',
    });
  };

  const handleRemoveAttachment = (id) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    const userMsg = {
      id: `msg-${Date.now()}-u`,
      sender: 'user',
      text: trimmed || 'Please check this attached image.',
      attachments: pendingAttachments,
      timestamp: new Date().toISOString(),
    };

    const replyText = generateTutorReply({
      text: trimmed,
      attachments: pendingAttachments,
    });

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setPendingAttachments([]);
    setStatusNotice(null);
    setIsReplying(true);

    setTimeout(() => {
      const botMsg = {
        id: `msg-${Date.now()}-b`,
        sender: 'bot',
        text: replyText,
        attachments: [],
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsReplying(false);
    }, 320);
  };

  const handleClearChat = () => {
    setMessages(INITIAL_MESSAGES);
    setPendingAttachments([]);
    setStatusNotice(null);
  };

  if (!isOpen) return null;

  return (
    <aside
      className="chatbot-panel"
      role="dialog"
      aria-label="Mint Cat Doubt Chatbot"
    >
      {/* Panel Header */}
      <div className="chatbot-header">
        <div className="chatbot-header-left">
          <div className="chatbot-avatar-box">
            <PixelCat
              size={34}
              tight
              autoIdle
              variant={isReplying ? 'happy' : 'classic'}
              title="Mint Cat Study Buddy"
            />
          </div>
          <div>
            <h2 className="chatbot-title">Mint Cat Doubt Bot</h2>
            <p className="chatbot-subtitle">
              <span className="mint-dot" />
              Photo & Screen Share Ready
            </p>
          </div>
        </div>

        <div className="chatbot-header-actions">
          <button
            type="button"
            className="chatbot-icon-btn"
            onClick={handleClearChat}
            title="Clear chat history"
            aria-label="Clear chat history"
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            className="chatbot-icon-btn"
            onClick={onClose}
            title="Close chatbot panel"
            aria-label="Close chatbot panel"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Live Camera Viewfinder */}
      {isCameraOpen && (
        <div className="media-stage-card">
          <div className="media-stage-head">
            <span className="accent-badge">
              <Camera size={12} />
              Camera Viewfinder
            </span>
            <button
              type="button"
              className="text-link-btn"
              onClick={stopCameraStream}
            >
              Cancel
            </button>
          </div>
          <video
            ref={cameraVideoRef}
            autoPlay
            playsInline
            muted
            className="media-preview-video"
          />
          <button
            type="button"
            className="btn btn-accent"
            style={{ width: '100%' }}
            onClick={handleCaptureCameraPhoto}
          >
            <Aperture size={16} />
            Capture Photo
          </button>
        </div>
      )}

      {/* Live Screen Share Monitor */}
      {isScreenSharing && (
        <div className="media-stage-card">
          <div className="media-stage-head">
            <span className="accent-badge">
              <MonitorUp size={12} />
              Sharing Screen Live
            </span>
            <button
              type="button"
              className="text-link-btn"
              onClick={stopScreenStream}
            >
              Stop
            </button>
          </div>
          <video
            ref={screenVideoRef}
            autoPlay
            playsInline
            muted
            className="media-preview-video"
          />
          <div className="media-stage-actions">
            <button
              type="button"
              className="btn btn-accent"
              style={{ flex: 1 }}
              onClick={handleSnapScreen}
            >
              <Aperture size={15} />
              Snap Screen
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={stopScreenStream}
            >
              <MonitorOff size={15} />
              End
            </button>
          </div>
        </div>
      )}

      {/* Status Notice */}
      {statusNotice && (
        <div
          className={`chatbot-notice ${
            statusNotice.type === 'success' ? 'success' : 'info'
          }`}
          role="status"
        >
          {statusNotice.type === 'success' ? (
            <CheckCircle2 size={15} />
          ) : (
            <AlertCircle size={15} />
          )}
          <span>{statusNotice.text}</span>
        </div>
      )}

      {/* Messages Feed */}
      <div className="chatbot-messages">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`chat-bubble-row ${
              msg.sender === 'user' ? 'user' : 'bot'
            }`}
          >
            <div className={`chat-bubble ${msg.sender}`}>
              {msg.attachments && msg.attachments.length > 0 && (
                <div className="chat-attachments-grid">
                  {msg.attachments.map((att) => (
                    <figure key={att.id} className="chat-attachment-card">
                      <img
                        src={att.dataUrl}
                        alt={att.label}
                        className="chat-attachment-img"
                      />
                      <figcaption className="chat-attachment-label">
                        {att.label}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
              <p className="chat-bubble-text">{msg.text}</p>
              <span className="chat-bubble-time">
                {formatEntryTimestamp(msg.timestamp)}
              </span>
            </div>
          </div>
        ))}

        {isReplying && (
          <div className="chat-bubble-row bot">
            <div className="chat-bubble bot typing">
              <Sparkles size={13} className="accent-text" />
              <span>Mint Cat is thinking...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Study Prompts */}
      <div className="chatbot-prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="prompt-chip"
            onClick={() => setInputText(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Pending Attachments Strip */}
      {pendingAttachments.length > 0 && (
        <div className="pending-attachments-bar">
          {pendingAttachments.map((att) => (
            <div key={att.id} className="pending-thumb-wrap">
              <img
                src={att.dataUrl}
                alt={att.label}
                className="pending-thumb-img"
              />
              <button
                type="button"
                className="pending-thumb-remove"
                onClick={() => handleRemoveAttachment(att.id)}
                aria-label={`Remove ${att.label}`}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Composer Toolbar & Input */}
      <form className="chatbot-composer" onSubmit={handleSendMessage}>
        <div className="chatbot-media-toolbar">
          <button
            type="button"
            className={`media-tool-btn ${isCameraOpen ? 'active' : ''}`}
            onClick={isCameraOpen ? stopCameraStream : handleOpenCamera}
          >
            <Camera size={15} />
            <span>Take Photo</span>
          </button>

          <button
            type="button"
            className="media-tool-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={15} />
            <span>Upload</span>
          </button>

          <button
            type="button"
            className={`media-tool-btn ${isScreenSharing ? 'active' : ''}`}
            onClick={handleToggleScreenShare}
          >
            {isScreenSharing ? (
              <MonitorOff size={15} />
            ) : (
              <MonitorUp size={15} />
            )}
            <span>{isScreenSharing ? 'Stop Share' : 'Screen Share'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileUpload}
            hidden
          />
        </div>

        <div className="chatbot-input-row">
          <input
            type="text"
            className="chatbot-text-input"
            placeholder="Ask your doubt or describe the photo..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-accent chatbot-send-btn"
            aria-label="Send doubt"
            disabled={!inputText.trim() && pendingAttachments.length === 0}
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </aside>
  );
}
