import { useState, useEffect, useRef } from 'react';
import { FiSearch, FiSend, FiPaperclip, FiMoreVertical, FiPhone, FiVideo, FiTrash2, FiMessageSquare } from 'react-icons/fi';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import useAuthStore from '../../store/authStore';

const Messages = () => {
  const { user } = useAuthStore();
  const messagesEndRef = useRef(null);

  const defaultAiChats = [
    {
      id: 'ai-assistant',
      isAi: true,
      name: 'SkillConnect AI Assistant',
      role: 'Virtual Advisor',
      lastMessage: 'Ask me anything about job matching, rates, or safety in Kerala',
      time: 'Now',
      unread: 0,
      avatar: 'AI',
      online: true
    },
    {
      id: 'ai-kerala-market',
      isAi: true,
      name: 'Kerala Labour Insights (AI)',
      role: 'Market Advisor',
      lastMessage: 'Get wage benchmarks and market trends across Kerala districts',
      time: 'Now',
      unread: 0,
      avatar: 'KL',
      online: true
    }
  ];

  const [conversations, setConversations] = useState(defaultAiChats);
  const [selectedChat, setSelectedChat] = useState(defaultAiChats[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load real chats from backend
  useEffect(() => {
    const fetchUserChats = async () => {
      try {
        setLoadingChats(true);
        const res = await api.get('/chat');
        const dbChats = res.data?.data || [];

        const formattedDbChats = dbChats.map(c => {
          const otherParticipant = c.participants?.find(p => (p._id || p) !== user?._id) || c.participants?.[0] || {};
          const senderName = otherParticipant.name || 'Chat Contact';
          return {
            id: c._id,
            isAi: false,
            name: senderName,
            role: otherParticipant.role ? (otherParticipant.role.charAt(0).toUpperCase() + otherParticipant.role.slice(1)) : 'Member',
            lastMessage: c.lastMessage?.text || 'Conversation started',
            time: c.lastMessage?.timestamp ? new Date(c.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
            unread: c.unreadCount?.[user?._id] || 0,
            avatar: senderName.charAt(0).toUpperCase(),
            online: true
          };
        });

        const merged = [...formattedDbChats, ...defaultAiChats];
        setConversations(merged);
        if (merged.length > 0 && !selectedChat) {
          setSelectedChat(merged[0]);
        }
      } catch (error) {
        console.error('Failed to load user chats, defaulting to AI channels:', error);
      } finally {
        setLoadingChats(false);
      }
    };

    fetchUserChats();
  }, [user?._id]);

  // Load messages when selectedChat changes
  useEffect(() => {
    if (!selectedChat) return;

    if (!selectedChat.isAi) {
      // Fetch messages for real chat
      const fetchChatMessages = async () => {
        try {
          setIsLoading(true);
          const res = await api.get(`/chat/${selectedChat.id}/messages`);
          const msgList = res.data?.data || [];
          const formatted = msgList.map(m => ({
            id: m._id || Date.now() + Math.random(),
            sender: (m.sender?._id || m.sender) === user?._id ? 'me' : 'other',
            text: m.text,
            time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : formatTime()
          }));
          setMessages(formatted);
        } catch (error) {
          console.error('Error loading chat messages:', error);
          setMessages([]);
        } finally {
          setIsLoading(false);
        }
      };
      fetchChatMessages();
    } else {
      // Clear AI chat window or keep fresh
      setMessages([]);
    }
  }, [selectedChat?.id, user?._id]);

  const formatTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim() || isLoading) return;

    const currentText = messageText.trim();
    const userMessage = {
      id: Date.now(),
      sender: 'me',
      text: currentText,
      time: formatTime()
    };

    setMessages(prev => [...prev, userMessage]);
    setMessageText('');
    setIsLoading(true);

    try {
      if (selectedChat.isAi) {
        const response = await api.post('/chat/ai/message', {
          message: currentText,
          conversationId: `chat-${selectedChat.id}-${user?._id || 'guest'}`,
          role: user?.role || 'worker'
        });

        const aiMessage = {
          id: Date.now() + 1,
          sender: 'other',
          text: response.data?.data?.message || 'Thank you for reaching out!',
          time: formatTime()
        };

        setMessages(prev => [...prev, aiMessage]);
      } else {
        // Real chat message
        const response = await api.post(`/chat/${selectedChat.id}/messages`, {
          text: currentText
        });

        // Update last message in conversation list
        setConversations(prev => prev.map(c => c.id === selectedChat.id ? { ...c, lastMessage: currentText, time: 'Just now' } : c));
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message. Please try again.');
      setMessages(prev => prev.filter(msg => msg.id !== userMessage.id));
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearConversation = async () => {
    if (!window.confirm('Clear this conversation?')) return;

    try {
      if (selectedChat.isAi) {
        await api.delete(`/chat/ai/conversation/chat-${selectedChat.id}-${user?._id || 'guest'}`);
        setMessages([]);
        toast.success('Conversation cleared');
      } else {
        setMessages([]);
        toast.success('Chat display cleared');
      }
    } catch (error) {
      console.error('Error clearing conversation:', error);
      toast.error('Failed to clear conversation');
    }
  };

  const filteredConversations = conversations.filter(conv =>
    conv.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    conv.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-8rem)]">
      <div className="grid lg:grid-cols-3 gap-6 h-full">
        {/* Chat List */}
        <div className="lg:col-span-1 card flex flex-col h-full">
          <div className="mb-4">
            <h2 className="text-xl font-semibold text-slate-900 mb-4">Messages</h2>
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2">
            {filteredConversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setSelectedChat(conv)}
                className={`w-full p-4 rounded-lg text-left transition ${
                  selectedChat?.id === conv.id
                    ? 'bg-primary-50 border-2 border-primary-200'
                    : 'bg-white hover:bg-slate-50 border border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold text-lg">
                      {conv.avatar}
                    </div>
                    {conv.online && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-semibold text-slate-900 truncate">{conv.name}</h3>
                      <span className="text-xs text-slate-500">{conv.time}</span>
                    </div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-slate-600">{conv.role}</span>
                      {conv.isAi && (
                        <span className="badge badge-primary text-[10px] py-0 px-1.5">AI</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 truncate">{conv.lastMessage}</p>
                  </div>
                  {conv.unread > 0 && (
                    <div className="w-6 h-6 bg-primary-600 text-white rounded-full flex items-center justify-center text-xs font-medium">
                      {conv.unread}
                    </div>
                  )}
                </div>
              </button>
            ))}
            {filteredConversations.length === 0 && (
              <p className="text-center text-slate-400 py-6 text-sm">No conversations found</p>
            )}
          </div>
        </div>

        {/* Chat Window */}
        <div className="lg:col-span-2 card flex flex-col h-full">
          {/* Chat Header */}
          <div className="flex items-center justify-between pb-4 border-b">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold text-lg">
                  {selectedChat?.avatar || 'C'}
                </div>
                {selectedChat?.online && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></div>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{selectedChat?.name}</h3>
                  {selectedChat?.isAi && (
                    <span className="badge badge-primary text-xs">AI Powered</span>
                  )}
                </div>
                <p className="text-sm text-slate-600">
                  {selectedChat?.isAi ? 'Always available • Groq AI' : 'Active conversation'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toast.success(`Calling ${selectedChat?.name}...`)}
                className="p-2 hover:bg-slate-100 rounded-lg transition text-slate-600"
                title="Call"
              >
                <FiPhone className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => toast.success(`Starting video call with ${selectedChat?.name}...`)}
                className="p-2 hover:bg-slate-100 rounded-lg transition text-slate-600"
                title="Video Call"
              >
                <FiVideo className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleClearConversation}
                className="p-2 hover:bg-rose-100 rounded-lg transition text-rose-600"
                title="Clear Chat"
              >
                <FiTrash2 className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-slate-500 py-12">
                <FiMessageSquare className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <p className="text-lg font-medium text-slate-800 mb-1">Start a conversation with {selectedChat?.name}</p>
                <p className="text-sm text-slate-500">
                  {selectedChat?.isAi
                    ? 'Ask questions about skills, fair wages in Kerala, or platform guidelines.'
                    : 'Send a message to coordinate job details and schedule work.'}
                </p>
              </div>
            )}
            {messages.map((msg, index) => (
              <motion.div
                key={msg.id || index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.02 }}
                className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] ${
                    msg.sender === 'me'
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-100 text-slate-900'
                  } rounded-2xl px-4 py-2.5 shadow-sm`}
                >
                  <p className="text-sm whitespace-pre-line leading-relaxed">{msg.text}</p>
                  <p
                    className={`text-[11px] mt-1 text-right ${
                      msg.sender === 'me' ? 'text-primary-100' : 'text-slate-400'
                    }`}
                  >
                    {msg.time}
                  </p>
                </div>
              </motion.div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-slate-100 rounded-2xl px-4 py-3">
                  <div className="flex gap-2">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-4 border-t">
            <button
              type="button"
              onClick={() => toast('Attachment feature is available for verified projects.', { icon: '📎' })}
              className="p-2 hover:bg-slate-100 rounded-lg transition"
              title="Attach File"
            >
              <FiPaperclip className="w-5 h-5 text-slate-600" />
            </button>
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder={`Message ${selectedChat?.name || ''}...`}
              className="input flex-1"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading || !messageText.trim()}
            >
              <FiSend />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Messages;
