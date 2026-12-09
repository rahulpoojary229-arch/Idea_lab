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
import { formatEntryTimestamp } from '../utils/timeTheme';
import {
  dataUrlToInlineImage,
  sendChatMessage,
  serializeAttachment,
} from '../utils/chatApi';

const MAX_MESSAGE_CHARS = 4000;
const MAX_ATTACHMENTS = 4;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2048;
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_CHARS = 24_000;

const QUICK_PROMPTS = [
  'Explain this step-by-step',
  'Check my math solution',
  'Debug this code error',
];

function createInitialMessages() {
  return [
    {
      id: 'msg-welcome',
      sender: 'bot',
      text: 'Hi! I am Mint Cat, your study buddy. Snap photos, upload PNG/JPEG images, or share screen snapshots. Chat stays in memory.',
      attachments: [],
      timestamp: new Date().toISOString(),
    },
  ];
}

function newId(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

function trimConversation(messages) {
  return messages.slice(-MAX_HISTORY_MESSAGES);
}

function decodedBase64Length(data) {
  const normalized = data.replace(/=+$/, '');
  return Math.floor((normalized.length * 3) / 4);
}

function dataUrlByteLength(dataUrl) {
  try {
    return decodedBase64Length(dataUrlToInlineImage(dataUrl).data);
  } catch {
    return 0;
  }
}

function attachmentByteLength(attachment) {
  try {
    return decodedBase64Length(dataUrlToInlineImage(attachment.dataUrl).data);
  } catch {
    return 0;
  }
}

function currentImageBytes(attachments) {
  return attachments.reduce((sum, attachment) => sum + attachmentByteLength(attachment), 0);
}

function renderScaledCanvas(source, sourceWidth, sourceHeight, mimeType = 'image/png') {
  if (!sourceWidth || !sourceHeight) throw new Error('Image frame is not ready.');

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(sourceWidth, sourceHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image canvas is unavailable.');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  let outputMimeType = mimeType;
  let dataUrl = canvas.toDataURL(
    outputMimeType,
    outputMimeType === 'image/jpeg' ? 0.92 : undefined
  );

  if (outputMimeType === 'image/png' && dataUrlByteLength(dataUrl) > MAX_IMAGE_BYTES) {
    outputMimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL(outputMimeType, 0.88);
  }

  if (dataUrlByteLength(dataUrl) > MAX_IMAGE_BYTES) throw new Error('Image is too large.');
  return dataUrl;
}

async function imageBlobToDataUrl(blob, mimeType) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await createImageBitmap(blob);
  }

  try {
    return renderScaledCanvas(bitmap, bitmap.width, bitmap.height, mimeType);
  } finally {
    bitmap.close();
  }
}

function serializeAttachments(attachments = []) {
  return attachments.map(serializeAttachment);
}

function buildProviderHistory(messages) {
  let totalChars = 0;
  const selected = [];
  const maxPrevious = Math.max(0, MAX_HISTORY_MESSAGES - 1);

  for (let index = messages.length - 1; index >= 0 && selected.length < maxPrevious; index--) {
    const message = messages[index];
    if (message.error || message.id === 'msg-welcome') continue;
    const text = message.text || '';
    if (totalChars + text.length > MAX_HISTORY_CHARS) continue;
    totalChars += text.length;
    selected.unshift({
      sender: message.sender,
      text,
      attachments: serializeAttachments(message.attachments || []),
    });
  }

  return selected;
}

function hasImageCapacity(attachments, incomingCount = 1, incomingBytes = 0) {
  if (attachments.length + incomingCount > MAX_ATTACHMENTS) return false;
  if (currentImageBytes(attachments) + incomingBytes > MAX_TOTAL_IMAGE_BYTES) return false;
  return true;
}

function addAttachment(setPendingAttachments, attachment, pendingAttachments, setStatusNotice) {
  if (!hasImageCapacity(pendingAttachments, 1, dataUrlByteLength(attachment.dataUrl))) {
    setStatusNotice({ type: 'error', text: 'Image attachment limit reached or total image size is too large.' });
    return false;
  }
  setPendingAttachments((prev) => [...prev, attachment]);
  return true;
}

export default function ChatBotPanel({ isOpen, onClose }) {
  const [messages, setMessages] = useState(createInitialMessages);
  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [statusNotice, setStatusNotice] = useState(null);
  const [isReplying, setIsReplying] = useState(false);
  const [canRetry, setCanRetry] = useState(false);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenVideoRef = useRef(null);
  const screenStreamRef = useRef(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const replyAbortRef = useRef(null);
  const replyGenerationRef = useRef(0);
  const failedAttemptRef = useRef(null);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (isCameraOpen && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [isCameraOpen]);

  useEffect(() => {
    if (isScreenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [isScreenSharing]);

  useEffect(() => {
    return () => {
      cancelPendingReply();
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

  const cancelPendingReply = () => {
    replyGenerationRef.current += 1;
    replyAbortRef.current?.abort();
    replyAbortRef.current = null;
    setIsReplying(false);
  };

  useEffect(() => {
    if (!isOpen) {
      cancelPendingReply();
      stopCameraStream();
      stopScreenStream();
    }
  }, [isOpen]);

  const handleOpenCamera = async () => {
    setStatusNotice(null);
    if (pendingAttachments.length >= MAX_ATTACHMENTS) {
      setStatusNotice({ type: 'error', text: `Maximum ${MAX_ATTACHMENTS} images per message.` });
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatusNotice({ type: 'info', text: 'Live camera API is unavailable here — use Upload instead.' });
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
      setStatusNotice({ type: 'info', text: 'Camera access was unavailable or declined. Use Upload instead.' });
    }
  };

  const handleCaptureCameraPhoto = () => {
    const video = cameraVideoRef.current;
    if (!video || video.videoWidth === 0) {
      setStatusNotice({ type: 'error', text: 'Camera image is not ready. Try again.' });
      return;
    }

    try {
      const dataUrl = renderScaledCanvas(video, video.videoWidth, video.videoHeight);
      const added = addAttachment(
        setPendingAttachments,
        { id: newId('att'), source: 'camera', label: 'Camera Photo', dataUrl },
        pendingAttachments,
        setStatusNotice
      );
      if (!added) return;
      stopCameraStream();
      setStatusNotice({ type: 'success', text: 'Photo captured! Type your doubt and press Send.' });
    } catch (error) {
      setStatusNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not capture photo.' });
    }
  };

  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0 || isReplying) return;

    const remaining = MAX_ATTACHMENTS - pendingAttachments.length;
    if (remaining <= 0) {
      setStatusNotice({ type: 'error', text: `Maximum ${MAX_ATTACHMENTS} images per message.` });
      return;
    }
    if (files.length > remaining) {
      setStatusNotice({ type: 'error', text: `Choose no more than ${remaining} additional image(s).` });
      return;
    }

    try {
      const processed = [];
      for (const file of files) {
        if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('Only PNG + JPEG images are supported.');
        if (file.size > MAX_IMAGE_BYTES) throw new Error(`Each image must be no more than ${MAX_IMAGE_BYTES} bytes.`);
        const dataUrl = await imageBlobToDataUrl(file, file.type);
        processed.push({
          id: newId('att'),
          source: 'upload',
          label: file.name || 'Uploaded Photo',
          dataUrl,
        });
      }

      const incomingBytes = processed.reduce((sum, attachment) => sum + dataUrlByteLength(attachment.dataUrl), 0);
      if (!hasImageCapacity(pendingAttachments, processed.length, incomingBytes)) {
        setStatusNotice({ type: 'error', text: 'Image attachment count or total image size limit reached.' });
        return;
      }

      setPendingAttachments((prev) => [...prev, ...processed]);
      setStatusNotice({ type: 'success', text: `Attached ${processed.length} image(s). Ask your doubt below!` });
    } catch (error) {
      setStatusNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not read image.' });
    }
  };

  const handleToggleScreenShare = async () => {
    setStatusNotice(null);
    if (isScreenSharing) {
      stopScreenStream();
      setStatusNotice({ type: 'info', text: 'Screen sharing stopped.' });
      return;
    }
    if (pendingAttachments.length >= MAX_ATTACHMENTS) {
      setStatusNotice({ type: 'error', text: `Maximum ${MAX_ATTACHMENTS} images per message.` });
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setStatusNotice({ type: 'info', text: 'Screen share is not supported in this browser context.' });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) videoTrack.onended = () => stopScreenStream();
      screenStreamRef.current = stream;
      setIsScreenSharing(true);
      setStatusNotice({ type: 'success', text: 'Screen share active! Click "Snap Screen" to attach a frame.' });
    } catch {
      setStatusNotice({ type: 'info', text: 'Screen share was cancelled or blocked by browser permissions.' });
    }
  };

  const handleSnapScreen = () => {
    const video = screenVideoRef.current;
    if (!video || video.videoWidth === 0) {
      setStatusNotice({ type: 'error', text: 'Screen image is not ready. Try again.' });
      return;
    }

    try {
      const dataUrl = renderScaledCanvas(video, video.videoWidth, video.videoHeight);
      const added = addAttachment(
        setPendingAttachments,
        { id: newId('att'), source: 'screen', label: 'Screen Snapshot', dataUrl },
        pendingAttachments,
        setStatusNotice
      );
      if (!added) return;
      setStatusNotice({ type: 'success', text: 'Screen snapshot attached! Ask your question below.' });
    } catch (error) {
      setStatusNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not capture screen.' });
    }
  };

  const handleRemoveAttachment = (id) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const submitMessage = async (attempt, { appendUser = true, restoreAttachmentsOnFailure = true } = {}) => {
    if (isReplying || replyAbortRef.current) return false;

    const controller = new AbortController();
    const requestId = ++replyGenerationRef.current;
    replyAbortRef.current = controller;
    setIsReplying(true);
    setStatusNotice(null);
    setCanRetry(false);

    if (appendUser) {
      const userMsg = {
        id: newId('msg-user'),
        sender: 'user',
        text: attempt.message || 'Please check this attached image.',
        attachments: attempt.attachments,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => trimConversation([...prev, userMsg]));
    }
    setPendingAttachments([]);

    try {
      const result = await sendChatMessage(
        {
          message: attempt.message,
          attachments: serializeAttachments(attempt.attachments),
          history: attempt.history,
        },
        { signal: controller.signal }
      );
      if (requestId !== replyGenerationRef.current) return false;

      const botMsg = {
        id: newId('msg-bot'),
        sender: 'bot',
        text: result.reply,
        attachments: [],
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => trimConversation([...prev, botMsg]));
      failedAttemptRef.current = null;
      setStatusNotice({ type: 'success', text: `Reply generated by ${result.provider || 'Gemini'}.` });
      return true;
    } catch (error) {
      if (requestId !== replyGenerationRef.current) return false;
      const text = error instanceof Error ? error.message : 'Chatbot request failed.';
      const cancelled = error?.name === 'AbortError';

      if (!cancelled) {
        failedAttemptRef.current = attempt;
        setCanRetry(true);
        if (appendUser && restoreAttachmentsOnFailure) setPendingAttachments(attempt.attachments);
        setMessages((prev) => trimConversation([...prev, {
          id: newId('msg-error'),
          sender: 'bot',
          text: `Sorry, I couldn't process that. ${text}`,
          attachments: [],
          timestamp: new Date().toISOString(),
          error: true,
        }]));
        setStatusNotice({ type: 'error', text });
      }
      return false;
    } finally {
      if (requestId === replyGenerationRef.current) {
        replyAbortRef.current = null;
        setIsReplying(false);
      }
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (isReplying || replyAbortRef.current) return;

    const message = inputText.trim();
    const attachments = [...pendingAttachments];
    if (!message && attachments.length === 0) return;
    if (message.length > MAX_MESSAGE_CHARS) {
      setStatusNotice({ type: 'error', text: `Message must be ${MAX_MESSAGE_CHARS} characters or fewer.` });
      return;
    }

    try {
      const attempt = { message, attachments, history: buildProviderHistory(messages) };
      setInputText('');
      await submitMessage(attempt);
    } catch (error) {
      setStatusNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not prepare message.' });
    }
  };

  const retryFailed = async () => {
    const attempt = failedAttemptRef.current;
    if (!attempt || isReplying) return;
    failedAttemptRef.current = null;
    setCanRetry(false);
    await submitMessage(attempt, { appendUser: false, restoreAttachmentsOnFailure: false });
  };

  const handleClearChat = () => {
    cancelPendingReply();
    stopCameraStream();
    stopScreenStream();
    setMessages(createInitialMessages());
    setPendingAttachments([]);
    setInputText('');
    setStatusNotice(null);
    setCanRetry(false);
    failedAttemptRef.current = null;
  };

  const handleClosePanel = () => {
    cancelPendingReply();
    stopCameraStream();
    stopScreenStream();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <aside
      className="chatbot-panel"
      role="dialog"
      aria-modal="true"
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
            onClick={handleClosePanel}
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
          role={statusNotice.type === 'error' ? 'alert' : 'status'}
        >
          {statusNotice.type === 'success' ? (
            <CheckCircle2 size={15} />
          ) : (
            <AlertCircle size={15} />
          )}
          <span>{statusNotice.text}</span>
          {canRetry && (
            <button type="button" className="text-link-btn" onClick={retryFailed}>
              Retry
            </button>
          )}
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
            disabled={isReplying}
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

      <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', margin: '8px 0' }}>
        PNG/JPEG images are sent to Gemini only when you press Send. Do not share
        sensitive, confidential, personal, private, or copyrighted content.
        Free-tier content + responses may improve Google products; human review
        may be possible. Chat stays in browser memory. Clear Chat clears local
        history but cannot erase content already sent to Gemini.
      </p>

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
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            multiple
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
            maxLength={MAX_MESSAGE_CHARS}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-accent chatbot-send-btn"
            aria-label="Send doubt"
            disabled={isReplying || (!inputText.trim() && pendingAttachments.length === 0)}
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </aside>
  );
}
